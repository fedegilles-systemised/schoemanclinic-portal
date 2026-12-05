"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { getBloodResultLines, getDraftingInput, getLetter, getLetterDefaults, getSupplementLines } from "@/lib/data/letters";
import { pendingClient } from "@/lib/supabase/pending";
import { allowAuthAttempt } from "@/lib/auth/throttle";
import { redactNote } from "@/lib/letters/redact";
import { getMyStaffId } from "@/lib/data/patient-record";
import { todayInLondon } from "@/lib/calendar/time";
import { isLetterDraftingOn } from "@/lib/env";
import { DRAFT_MODEL, draftLetter, type DraftedSections } from "@/lib/letters/ai-draft";
import { libraryForAi } from "@/lib/ai/library";
import { CONTENT_KEYS, DEFAULT_OPENING, readContent, SECTION_MAX, type LetterContent } from "@/lib/letters/sections";
import { createClient } from "@/lib/supabase/server";

export type LetterFormState = { error?: string; saved?: string };

const GENERIC_FAILURE = "We could not save that. Please try again.";
/** Only doctors write and sign letters (knowledge base, question 24). */
async function requireDoctor() {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.includes("doctor")) redirect("/clinic");
  const staffId = await getMyStaffId(user.id);
  if (!staffId) redirect("/clinic");
  return { staffId, fullName: user.fullName, email: user.email };
}

/** The database's own messages for a refused change are written for people. Others are not shown. */
function friendly(error: { code?: string; message: string }): string {
  return ["42501", "22023", "23505"].includes(error.code ?? "") ? error.message : GENERIC_FAILURE;
}

function read(formData: FormData, name: string): string {
  const value = formData.get(name);
  // Browsers send textarea line breaks as CR LF.
  return typeof value === "string" ? value.replace(/\r\n/g, "\n") : "";
}

const titleField = z.string().trim().min(1, "Give the letter a title.").max(200, "Use 200 characters or fewer for the title.");
const dateField = z.iso.date("Choose the date of the letter.");

const ids = z.object({ patientId: z.uuid(), letterId: z.uuid() });

function readFields(formData: FormData): { error: string } | { title: string; letter_date: string; content: LetterContent } {
  const title = titleField.safeParse(read(formData, "title"));
  if (!title.success) return { error: title.error.issues[0]?.message ?? GENERIC_FAILURE };
  const date = dateField.safeParse(read(formData, "letterDate"));
  if (!date.success) return { error: "Choose the date of the letter." };
  const content = readContent(Object.fromEntries(CONTENT_KEYS.map((key) => [key, read(formData, key).trim()])));
  if (CONTENT_KEYS.some((key) => content[key].length > SECTION_MAX)) return { error: "One part of the letter is too long." };
  if (JSON.stringify(content).length > 90000) return { error: "The letter is too long." };
  return { title: title.data, letter_date: date.data, content };
}

/** Starts a draft, optionally from a note and a lab report, and opens it. */
export async function createLetter(_state: LetterFormState, formData: FormData): Promise<LetterFormState> {
  const { staffId } = await requireDoctor();
  const patientId = z.uuid().safeParse(read(formData, "patientId"));
  if (!patientId.success) return { error: GENERIC_FAILURE };
  const title = titleField.safeParse(read(formData, "title"));
  if (!title.success) return { error: title.error.issues[0]?.message ?? GENERIC_FAILURE };
  const noteId = z.uuid().safeParse(read(formData, "noteId"));
  const reportId = z.uuid().safeParse(read(formData, "reportId"));
  const appointmentId = z.uuid().safeParse(read(formData, "appointmentId"));

  const defaults = await getLetterDefaults(patientId.data, staffId);
  if (!defaults.firstName) return { error: GENERIC_FAILURE };
  let bloods = "";
  if (reportId.success) {
    const lines = await getBloodResultLines(patientId.data, reportId.data);
    if (lines === null) return { error: "That lab report could not be read." };
    bloods = lines.slice(0, SECTION_MAX);
  }
  const content = readContent({
    greeting: `Dear ${defaults.firstName},`,
    summary: DEFAULT_OPENING,
    blood_results: bloods,
    // The supplements the patient is taking now, from their record, for the doctor to check.
    supplements: await getSupplementLines(patientId.data),
    qualifications: defaults.qualifications,
  });

  const supabase = await pendingClient();
  const { data, error } = await supabase
    .from("letters")
    .insert({
      patient_id: patientId.data,
      author_id: staffId,
      note_id: noteId.success ? noteId.data : null,
      appointment_id: appointmentId.success ? appointmentId.data : null,
      title: title.data,
      letter_date: todayInLondon(),
      content,
    })
    .select("id")
    .single();
  if (error) return { error: friendly(error) };
  revalidatePath(`/clinic/patients/${patientId.data}/letters`);
  redirect(`/clinic/patients/${patientId.data}/letters/${data.id}`);
}

async function save(formData: FormData): Promise<LetterFormState & { ids?: z.infer<typeof ids> }> {
  const parsed = ids.safeParse({ patientId: read(formData, "patientId"), letterId: read(formData, "letterId") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  const fields = readFields(formData);
  if ("error" in fields) return fields;
  const supabase = await createClient();
  const { data, error } = await supabase.from("letters").update(fields).eq("id", parsed.data.letterId).eq("patient_id", parsed.data.patientId).select("id");
  if (error) return { error: friendly(error) };
  if (!data?.length) return { error: "Only the author can change a draft, and a signed letter cannot be changed." };
  return { ids: parsed.data };
}

function refresh({ patientId, letterId }: z.infer<typeof ids>) {
  revalidatePath(`/clinic/patients/${patientId}/letters`);
  revalidatePath(`/clinic/patients/${patientId}/letters/${letterId}`);
}

export async function updateLetter(_state: LetterFormState, formData: FormData): Promise<LetterFormState> {
  await requireDoctor();
  const result = await save(formData);
  if (!result.ids) return { error: result.error };
  refresh(result.ids);
  return { saved: "Draft saved." };
}

/** Saves the text on screen, then signs it, so what is signed is exactly what the author sees. */
export async function signLetter(_state: LetterFormState, formData: FormData): Promise<LetterFormState> {
  await requireDoctor();
  const result = await save(formData);
  if (!result.ids) return { error: result.error };
  const supabase = await createClient();
  const { error } = await supabase.rpc("sign_letter", { _letter: result.ids.letterId });
  // The text was saved either way, so the page is refreshed before a refusal is reported.
  refresh(result.ids);
  if (error) return { error: friendly(error) };
  return { saved: "Signed. The letter is now final." };
}

export async function archiveLetter(_state: LetterFormState, formData: FormData): Promise<LetterFormState> {
  await requireDoctor();
  const parsed = ids.safeParse({ patientId: read(formData, "patientId"), letterId: read(formData, "letterId") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("letters")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", parsed.data.letterId)
    .eq("patient_id", parsed.data.patientId)
    .select("id");
  if (error) return { error: friendly(error) };
  if (!data?.length) return { error: GENERIC_FAILURE };
  refresh(parsed.data);
  redirect(`/clinic/patients/${parsed.data.patientId}/letters`);
}

/**
 * A first draft of the letter's parts from the note it was written from, for the author to check on
 * screen. Nothing is saved here: the doctor saves or signs what they accept.
 */
export async function draftLetterFromNote(patientId: string, letterId: string): Promise<{ sections?: DraftedSections; error?: string }> {
  const { staffId, fullName, email } = await requireDoctor();
  if (!isLetterDraftingOn()) return { error: "Letter drafts are not switched on." };
  const parsed = ids.safeParse({ patientId, letterId });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  // Read through the doctor's own session: only a letter they can open, and only their own draft.
  const letter = await getLetter(parsed.data.patientId, parsed.data.letterId);
  if (!letter || letter.status !== "draft" || letter.authorId !== staffId) return { error: "Only the author can draft into their own letter." };
  const input = await getDraftingInput(parsed.data.patientId, parsed.data.letterId);
  if (!input?.note.body.trim()) return { error: "This letter was not started from a note that is still on the record, so there is nothing to draft from." };
  if (!(await allowAuthAttempt("letter-draft", email))) return { error: "Too many drafts in the last hour. Please try again later." };
  // Logged before anything is sent: which patient's note goes to Anthropic, by whom. Never the text.
  const supabase = await pendingClient();
  const logged = await supabase.rpc("log_letter_draft", { _letter: parsed.data.letterId, _model: DRAFT_MODEL });
  if (logged.error) return { error: logged.error.code === "42501" ? "Only the author can draft into their own letter." : "Drafting is not ready yet. Please try again later." };
  return draftLetter({
    firstName: input.patient.firstName,
    doctorName: fullName,
    noteTitle: redactNote(input.note.title, input.patient),
    noteBody: redactNote(input.note.body, input.patient),
    bloodResults: letter.content.blood_results,
    library: await libraryForAi(["example_letter", "protocol", "guide"], 150_000),
  });
}
