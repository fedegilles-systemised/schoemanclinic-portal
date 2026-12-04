import "server-only";

import { formatDate, formatRange } from "@/lib/format";
import { readContent, type LetterContent } from "@/lib/letters/sections";
import { pendingClient } from "@/lib/supabase/pending";
import { createClient } from "@/lib/supabase/server";

export type LetterRow = {
  id: string;
  title: string;
  letterDate: string;
  status: "draft" | "signed";
  authorName: string;
  updatedAt: string;
};

export type Letter = LetterRow & {
  authorId: string;
  content: LetterContent;
  signedAt: string | null;
  recipientName: string | null;
  recipientAddress: string | null;
  signerName: string | null;
  signerJobTitle: string | null;
  signerGmcNumber: string | null;
  note: { title: string; body: string } | null;
};

async function staffNames(): Promise<Map<string, string>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_staff_directory");
  if (error) throw new Error("Could not load the team.");
  return new Map(data.map((person) => [person.staff_id, person.full_name]));
}

/** One patient's letters, newest first. Row-level security decides who may see them. */
export async function listLetters(patientId: string): Promise<LetterRow[]> {
  const supabase = await createClient();
  const [letters, names] = await Promise.all([
    supabase
      .from("letters")
      .select("id, title, letter_date, status, author_id, updated_at")
      .eq("patient_id", patientId)
      .is("archived_at", null)
      .order("created_at", { ascending: false }),
    staffNames(),
  ]);
  if (letters.error) throw new Error("Could not load the letters.");
  return letters.data.map((row) => ({
    id: row.id,
    title: row.title,
    letterDate: row.letter_date,
    status: row.status,
    authorName: names.get(row.author_id) ?? "A former team member",
    updatedAt: row.updated_at,
  }));
}

export async function getLetter(patientId: string, letterId: string): Promise<Letter | null> {
  const supabase = await createClient();
  const [{ data, error }, names] = await Promise.all([
    supabase
      .from("letters")
      .select(
        "id, title, letter_date, status, author_id, updated_at, content, signed_at, recipient_name, recipient_address, signer_name, signer_job_title, signer_gmc_number, note:clinical_notes(title, body)",
      )
      .eq("id", letterId)
      .eq("patient_id", patientId)
      .is("archived_at", null)
      .maybeSingle(),
    staffNames(),
  ]);
  if (error) throw new Error("Could not load the letter.");
  if (!data) return null;
  return {
    id: data.id,
    title: data.title,
    letterDate: data.letter_date,
    status: data.status,
    authorId: data.author_id,
    authorName: names.get(data.author_id) ?? "A former team member",
    updatedAt: data.updated_at,
    content: readContent(data.content),
    signedAt: data.signed_at,
    recipientName: data.recipient_name,
    recipientAddress: data.recipient_address,
    signerName: data.signer_name,
    signerJobTitle: data.signer_job_title,
    signerGmcNumber: data.signer_gmc_number,
    note: data.note,
  };
}

/** The notes a new letter can be written from. */
export async function listNoteChoices(patientId: string): Promise<{ id: string; label: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinical_notes")
    .select("id, title, created_at")
    .eq("patient_id", patientId)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error("Could not load the notes.");
  return data.map((n) => ({ id: n.id, label: `${formatDate(n.created_at)} · ${n.title}` }));
}

/** One line per result of a report, to start the letter's blood results list. Null when it is not this patient's. */
export async function getBloodResultLines(patientId: string, reportId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lab_reports")
    .select("results(value_numeric, value_text, unit, ref_low, ref_high, flag, marker:markers(name, category))")
    .eq("id", reportId)
    .eq("patient_id", patientId)
    .maybeSingle();
  if (error || !data) return null;
  return [...data.results]
    .sort((a, b) => (a.marker?.category ?? "").localeCompare(b.marker?.category ?? "") || (a.marker?.name ?? "").localeCompare(b.marker?.name ?? ""))
    .map((r) => {
      const value = `${r.value_numeric ?? r.value_text ?? ""}${r.unit ? ` ${r.unit}` : ""}`;
      const range = r.ref_low === null && r.ref_high === null ? "" : ` (reference ${formatRange(r.ref_low, r.ref_high)})`;
      const flag = r.flag === "low" || r.flag === "high" || r.flag === "critical" ? `, ${r.flag}` : "";
      return `${r.marker?.name ?? "Result"}: ${value}${range}${flag}`;
    })
    .join("\n");
}

/** The first name to greet, and the qualifications the author put under their last signed letter. */
export async function getLetterDefaults(patientId: string, staffId: string): Promise<{ firstName: string | null; qualifications: string }> {
  const supabase = await createClient();
  const [patient, last] = await Promise.all([
    supabase.from("patient_profiles").select("first_name").eq("id", patientId).is("archived_at", null).maybeSingle(),
    supabase.from("letters").select("content").eq("author_id", staffId).eq("status", "signed").order("signed_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (patient.error || last.error) throw new Error("Could not start the letter.");
  return { firstName: patient.data?.first_name ?? null, qualifications: readContent(last.data?.content).qualifications };
}

/** When the letter's PDF was filed among the patient's documents, and whether they can see it. */
export async function getLetterFiling(letterId: string): Promise<{ shared: boolean; sharedAt: string | null } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("documents").select("shared_with_patient, shared_at").eq("letter_id", letterId).is("archived_at", null).maybeSingle();
  if (error) throw new Error("Could not load the letter.");
  return data ? { shared: data.shared_with_patient, sharedAt: data.shared_at } : null;
}

/** Whether any report of this patient still waits for a doctor to release it. */
export async function hasUnreleasedReport(patientId: string): Promise<boolean> {
  const supabase = await createClient();
  const { count, error } = await supabase.from("lab_reports").select("id", { count: "exact", head: true }).eq("patient_id", patientId).neq("status", "released");
  if (error) throw new Error("Could not check the patient's results.");
  return (count ?? 0) > 0;
}

export type ClinicLetterRow = LetterRow & { patientId: string; patientName: string; clinicRef: string; mine: boolean };

/**
 * Letters across every record the person may open, newest change first: drafts to finish and signed
 * letters to share. Read through the person's session, so the database decides which records count.
 */
export async function listClinicLetters(
  myStaffId: string | null,
  filter: { status: "draft" | "signed" | null; onlyMine: boolean },
  limit = 300,
): Promise<ClinicLetterRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("letters")
    .select("id, title, letter_date, status, author_id, updated_at, patient_id, patient:patient_profiles(first_name, last_name, clinic_ref)")
    .is("archived_at", null);
  // Filtered in the database, so an older draft is never pushed out of the list by newer letters.
  if (filter.status) query = query.eq("status", filter.status);
  if (filter.onlyMine && myStaffId) query = query.eq("author_id", myStaffId);
  const [letters, names] = await Promise.all([query.order("updated_at", { ascending: false }).limit(limit), staffNames()]);
  if (letters.error) throw new Error("Could not load the letters.");
  return letters.data.map((row) => ({
    id: row.id,
    title: row.title,
    letterDate: row.letter_date,
    status: row.status,
    authorName: names.get(row.author_id) ?? "A former team member",
    updatedAt: row.updated_at,
    patientId: row.patient_id,
    patientName: row.patient ? `${row.patient.first_name} ${row.patient.last_name}` : "Patient",
    clinicRef: row.patient?.clinic_ref ?? "",
    mine: row.author_id === myStaffId,
  }));
}

export type DraftingInput = {
  note: { title: string; body: string };
  patient: {
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    clinicRef: string;
    email: string | null;
    phone: string | null;
    addressLine1: string | null;
    addressLine2: string | null;
    city: string | null;
    postcode: string | null;
  };
};

/**
 * What a letter is drafted from: the note it was started from (only while that note is not archived)
 * and the patient's own details, which are taken out of the note before it is sent.
 */
export async function getDraftingInput(patientId: string, letterId: string): Promise<DraftingInput | null> {
  const supabase = await createClient();
  const letter = await supabase.from("letters").select("note_id").eq("id", letterId).eq("patient_id", patientId).maybeSingle();
  if (letter.error || !letter.data?.note_id) return null;
  const [note, patient] = await Promise.all([
    supabase.from("clinical_notes").select("title, body").eq("id", letter.data.note_id).eq("patient_id", patientId).is("archived_at", null).maybeSingle(),
    supabase
      .from("patient_profiles")
      .select("first_name, last_name, date_of_birth, clinic_ref, contact_email, contact_phone, address_line1, address_line2, city, postcode")
      .eq("id", patientId)
      .is("archived_at", null)
      .maybeSingle(),
  ]);
  if (note.error || patient.error || !note.data || !patient.data) return null;
  const p = patient.data;
  return {
    note: note.data,
    patient: {
      firstName: p.first_name,
      lastName: p.last_name,
      dateOfBirth: p.date_of_birth,
      clinicRef: p.clinic_ref,
      email: p.contact_email,
      phone: p.contact_phone,
      addressLine1: p.address_line1,
      addressLine2: p.address_line2,
      city: p.city,
      postcode: p.postcode,
    },
  };
}

/** The supplements a patient is taking now, one per line, for a new letter: name, dose and how to take it. */
export async function getSupplementLines(patientId: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("medications")
    .select("name, dose, instructions")
    .eq("patient_id", patientId)
    .eq("kind", "supplement")
    .eq("status", "active")
    .is("archived_at", null)
    .order("name");
  if (error || !data) return "";
  return data
    .map((m) => `- ${[m.name, m.dose].filter(Boolean).join(", ")}${m.instructions ? `: ${m.instructions}` : ""}`)
    .join("\n")
    .slice(0, 20000);
}

export type GpSending = { at: string; to: string; email: string; outcome: "sent" | "failed" | "sending" };

/** Where a letter may go to the GP (null if it may not) and every time it was sent there. */
export async function getGpSending(patientId: string, letterId: string): Promise<{ gp: string | null; gpEmail: string | null; sendings: GpSending[] }> {
  const supabase = await pendingClient();
  const [patient, deliveries] = await Promise.all([
    supabase.from("patient_profiles").select("gp_practice, gp_email, gp_letters_consent").eq("id", patientId).maybeSingle(),
    supabase.from("letter_deliveries").select("recipient_name, recipient_email, created_at, sent_at, failed_at").eq("letter_id", letterId).order("created_at", { ascending: false }),
  ]);
  const p = patient.data;
  return {
    gp: p?.gp_letters_consent && p.gp_email ? [p.gp_practice, p.gp_email].filter(Boolean).join(", ") : null,
    gpEmail: p?.gp_letters_consent ? p.gp_email : null,
    sendings: (deliveries.data ?? []).map((d) => ({
      at: d.sent_at ?? d.failed_at ?? d.created_at,
      to: [d.recipient_name, d.recipient_email].filter(Boolean).join(", "),
      email: d.recipient_email,
      // A sending that never finished counts as failed after five minutes, as the database does.
      outcome: d.sent_at ? "sent" : d.failed_at || Date.parse(d.created_at) < Date.now() - 5 * 60_000 ? "failed" : "sending",
    })),
  };
}
