import "server-only";

import { CHANNEL_LABELS } from "@/lib/patient-messages/channels";
import { pendingClient } from "@/lib/supabase/pending";

export type TimelineEntry = { at: string; kind: "message" | "document" | "result" | "gp" | "opened"; label: string; detail: string | null };

/**
 * What the clinic has sent a patient, newest first: messages from the team on every channel (which
 * include the clinic's automatic emails and WhatsApps once GoHighLevel carries them), documents and
 * letters shared, results released, letters emailed to their GP, and when the patient first opened a
 * document or a result. Read through the person's session, so it shows only what they may see.
 */
export async function getPatientTimeline(patientId: string, limit = 60): Promise<TimelineEntry[]> {
  const supabase = await pendingClient();
  const [messages, documents, reports, deliveries, opens] = await Promise.all([
    supabase
      .from("patient_messages")
      .select("channel, subject, body, sent_at")
      .eq("patient_id", patientId)
      .eq("direction", "outbound")
      .order("sent_at", { ascending: false })
      .limit(limit),
    supabase.from("documents").select("id, title, shared_at").eq("patient_id", patientId).eq("shared_with_patient", true).is("archived_at", null).not("shared_at", "is", null).limit(limit),
    supabase.from("lab_reports").select("id, released_at, external_lab_name").eq("patient_id", patientId).not("released_at", "is", null).limit(limit),
    supabase.from("letter_deliveries").select("recipient_name, recipient_email, sent_at, failed_at, created_at").eq("patient_id", patientId).limit(limit),
    supabase.from("patient_opens").select("entity, entity_id, first_opened_at").eq("patient_id", patientId).limit(limit * 2),
  ]);

  const entries: TimelineEntry[] = [];
  for (const m of messages.data ?? []) {
    const text = (m.subject || m.body || "").replace(/\s+/g, " ").trim();
    entries.push({ at: m.sent_at, kind: "message", label: `${CHANNEL_LABELS[m.channel as keyof typeof CHANNEL_LABELS] ?? "Message"} sent`, detail: text ? text.slice(0, 120) : null });
  }
  const titles = new Map<string, string>();
  for (const d of documents.data ?? []) {
    titles.set(d.id, d.title);
    if (d.shared_at) entries.push({ at: d.shared_at, kind: "document", label: "Document shared", detail: d.title });
  }
  for (const r of reports.data ?? []) {
    titles.set(r.id, r.external_lab_name ? `Results from ${r.external_lab_name}` : "Lab results");
    if (r.released_at) entries.push({ at: r.released_at, kind: "result", label: "Results released", detail: r.external_lab_name });
  }
  for (const d of deliveries.data ?? []) {
    entries.push({
      at: d.sent_at ?? d.failed_at ?? d.created_at,
      kind: "gp",
      label: d.sent_at ? "Letter emailed to the GP" : d.failed_at ? "Letter to the GP not sent" : "Letter to the GP being sent",
      detail: [d.recipient_name, d.recipient_email].filter(Boolean).join(", "),
    });
  }
  for (const o of opens.data ?? []) {
    entries.push({ at: o.first_opened_at, kind: "opened", label: o.entity === "lab_reports" ? "Patient opened their results" : "Patient opened a document", detail: titles.get(o.entity_id) ?? null });
  }
  return entries.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
