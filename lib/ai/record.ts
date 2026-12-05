import "server-only";

import { redactNote } from "@/lib/letters/redact";
import { readContent, SECTIONS } from "@/lib/letters/sections";
import { WEARABLE_METRICS, type WearableMetric } from "@/lib/wearables/metrics";
import { pendingClient } from "@/lib/supabase/pending";

export type RecordSource = { id: string; label: string; href: string };

const ageFrom = (dob: string) => {
  const d = new Date(`${dob}T00:00:00Z`);
  const now = new Date();
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  if (now.getUTCMonth() < d.getUTCMonth() || (now.getUTCMonth() === d.getUTCMonth() && now.getUTCDate() < d.getUTCDate())) age -= 1;
  return age;
};

/**
 * One patient's record as text for the assistant, read through the person's own session (row-level
 * security applies), with every part tagged by an id the answer can cite. The patient is named by
 * first name, age and sex only; their surname, date of birth, address, phone, email and clinic
 * reference are taken out of free text.
 */
export async function recordForAi(patientId: string): Promise<{ text: string; sources: Map<string, RecordSource> } | null> {
  const supabase = await pendingClient();
  const base = `/clinic/patients/${patientId}`;
  const patient = await supabase
    .from("patient_profiles")
    .select("first_name, last_name, date_of_birth, sex, clinic_ref, contact_email, contact_phone, address_line1, address_line2, city, postcode")
    .eq("id", patientId)
    .maybeSingle();
  if (!patient.data) return null;
  const p = patient.data;
  const clean = (text: string) =>
    redactNote(text, {
      lastName: p.last_name,
      dateOfBirth: p.date_of_birth,
      clinicRef: p.clinic_ref,
      email: p.contact_email,
      phone: p.contact_phone,
      addressLine1: p.address_line1,
      addressLine2: p.address_line2,
      city: p.city,
      postcode: p.postcode,
    });

  const since = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10);
  const [allergies, diagnoses, medicines, results, notes, letters, readings, environment] = await Promise.all([
    supabase.from("patient_allergies").select("substance, reaction, severity").eq("patient_id", patientId).is("archived_at", null),
    supabase.from("diagnoses").select("label, status, diagnosed_on, notes").eq("patient_id", patientId).is("archived_at", null),
    supabase.from("medications").select("name, dose, instructions, kind, status, start_date").eq("patient_id", patientId).is("archived_at", null).order("start_date", { ascending: false }),
    supabase
      .from("results")
      .select("value_numeric, value_text, unit, flag, ref_low, ref_high, lab_report_id, marker:markers(name, unit), report:lab_reports(sample_date, received_at, status)")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false })
      .limit(400),
    // Signed notes only: an unchecked transcript is not sent.
    supabase.from("clinical_notes").select("id, title, body, status, created_at").eq("patient_id", patientId).eq("status", "signed").is("archived_at", null).order("created_at", { ascending: false }).limit(12),
    supabase.from("letters").select("id, title, letter_date, content").eq("patient_id", patientId).eq("status", "signed").order("signed_at", { ascending: false }).limit(5),
    supabase.from("wearable_readings").select("metric, value, measured_on").eq("patient_id", patientId).is("archived_at", null).gte("measured_on", since),
    supabase.rpc("patient_environment", { _patient: patientId, _days: 14 }),
  ]);

  const sources = new Map<string, RecordSource>();
  const parts: string[] = [];
  const sex = (p.sex ?? "").trim().charAt(0).toUpperCase();
  parts.push(`Patient: ${p.first_name}, aged ${ageFrom(p.date_of_birth)}, ${sex === "F" ? "female" : sex === "M" ? "male" : "sex not recorded"}. Today is ${new Date().toISOString().slice(0, 10)}.`);

  sources.set("A", { id: "A", label: "Allergies, diagnoses and medicines", href: base });
  parts.push(
    `[A] Allergies: ${clean((allergies.data ?? []).map((a) => [a.substance, a.reaction, a.severity].filter(Boolean).join(", ")).join("; ")) || "none recorded"}.\n` +
      `Diagnoses: ${(diagnoses.data ?? []).map((d) => `${d.label} (${d.status}${d.diagnosed_on ? `, ${d.diagnosed_on}` : ""})`).join("; ") || "none recorded"}.\n` +
      `Medicines and supplements: ${clean((medicines.data ?? []).map((m) => `${m.name}${m.dose ? ` ${m.dose}` : ""} (${m.kind}, ${m.status}, from ${m.start_date})${m.instructions ? `: ${m.instructions}` : ""}`).join("; ")) || "none recorded"}.`,
  );

  // Results grouped by report, newest first.
  const byReport = new Map<string, { day: string; status: string; lines: string[] }>();
  for (const r of results.data ?? []) {
    const report = r.report as { sample_date: string | null; received_at: string; status: string } | null;
    const marker = r.marker as { name: string; unit: string | null } | null;
    if (!report || !marker) continue;
    const entry = byReport.get(r.lab_report_id) ?? { day: report.sample_date ?? report.received_at.slice(0, 10), status: report.status, lines: [] };
    const value = r.value_numeric ?? r.value_text ?? "";
    const range = r.ref_low !== null || r.ref_high !== null ? ` (range ${r.ref_low ?? ""}–${r.ref_high ?? ""})` : "";
    entry.lines.push(`${marker.name} ${value} ${r.unit ?? marker.unit ?? ""}${range}${r.flag && r.flag !== "normal" ? `, ${r.flag}` : ""}`.trim());
    byReport.set(r.lab_report_id, entry);
  }
  [...byReport.values()]
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 12)
    .forEach((report, i) => {
      const id = `R${i + 1}`;
      sources.set(id, { id, label: `Results from ${report.day}`, href: `${base}#lab-results` });
      parts.push(`[${id}] Blood results sampled ${report.day} (${report.status === "released" ? "released to the patient" : "not yet released"}): ${report.lines.join("; ")}.`);
    });

  (notes.data ?? []).forEach((n, i) => {
    const id = `N${i + 1}`;
    sources.set(id, { id, label: `Note: ${n.title} (${n.created_at.slice(0, 10)})`, href: `${base}#notes` });
    parts.push(`[${id}] Signed clinical note "${clean(n.title)}", ${n.created_at.slice(0, 10)}:\n${clean(n.body).slice(0, 6000)}`);
  });

  (letters.data ?? []).forEach((l, i) => {
    const id = `L${i + 1}`;
    const content = readContent(l.content);
    const text = SECTIONS.map((s) => (content[s.key] ? `${s.heading ?? "Opening"}: ${content[s.key]}` : "")).filter(Boolean).join("\n");
    sources.set(id, { id, label: `Letter: ${l.title} (${l.letter_date})`, href: `${base}/letters/${l.id}` });
    parts.push(`[${id}] Signed letter "${clean(l.title)}", ${l.letter_date}:\n${clean(text).slice(0, 6000)}`);
  });

  const metrics = new Map<string, number[]>();
  for (const r of readings.data ?? []) metrics.set(r.metric, [...(metrics.get(r.metric) ?? []), Number(r.value)]);
  if (metrics.size > 0) {
    sources.set("W", { id: "W", label: "Wearable readings, last 60 days", href: `${base}#wearables` });
    parts.push(
      `[W] Wearables, last 60 days (average, lowest, highest): ${[...metrics]
        .map(([metric, values]) => {
          const info = WEARABLE_METRICS[metric as WearableMetric];
          const avg = values.reduce((a, b) => a + b, 0) / values.length;
          return `${info?.label ?? metric} ${avg.toFixed(1)}, ${Math.min(...values)}, ${Math.max(...values)} ${info?.unit ?? ""}`.trim();
        })
        .join("; ")}.`,
    );
  }

  if ((environment.data ?? []).length > 0) {
    sources.set("E", { id: "E", label: "Environment where they live, last 14 days", href: `${base}#environment` });
    parts.push(
      `[E] Environment in their postcode area, last 14 days (day: PM2.5, NO2, ozone µg/m³; grass and birch pollen grains/m³; UV; max/min °C):\n${(environment.data ?? [])
        .map((e) => `${e.day}: ${e.pm2_5 ?? "?"}, ${e.no2 ?? "?"}, ${e.ozone ?? "?"}; ${e.grass_pollen ?? "?"}, ${e.birch_pollen ?? "?"}; ${e.uv_max ?? "?"}; ${e.temp_max ?? "?"}/${e.temp_min ?? "?"}`)
        .join("\n")}`,
    );
  }

  return { text: parts.join("\n\n"), sources };
}
