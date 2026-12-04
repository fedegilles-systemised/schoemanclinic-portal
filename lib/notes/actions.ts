"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { getMyStaffId } from "@/lib/data/patient-record";
import { createClient } from "@/lib/supabase/server";

export type NoteFormState = { error?: string; saved?: string };

const GENERIC_FAILURE = "We could not save that. Please try again.";
const WRITERS = ["doctor", "nurse", "health_coach"] as const;

async function requireWriter() {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.some((role) => (WRITERS as readonly string[]).includes(role))) redirect("/clinic");
  const staffId = await getMyStaffId(user.id);
  if (!staffId) redirect("/clinic");
  return { user, staffId };
}

/** The database's own messages for a refused change are written for people. Others are not shown. */
function friendly(error: { code?: string; message: string }): string {
  return ["42501", "22023", "23505"].includes(error.code ?? "") ? error.message : GENERIC_FAILURE;
}

const noteFields = z.object({
  title: z.string().trim().min(1, "Give the note a title.").max(200, "Use 200 characters or fewer for the title."),
  body: z.string().trim().min(1, "Write the note.").max(50000, "The note is too long."),
});

function read(formData: FormData, name: string): string | undefined {
  const value = formData.get(name);
  return typeof value === "string" ? value : undefined;
}

/** The treatment-option confirmations from the form, as columns. Null when the text is too long. */
function readOptions(formData: FormData) {
  const offered = (read(formData, "optionsOffered") ?? "").trim();
  if (offered.length > 5000) return null;
  return {
    all_options_discussed: formData.get("allOptionsDiscussed") === "on",
    customised_options_discussed: formData.get("customisedOptionsDiscussed") === "on",
    nice_options_discussed: formData.get("niceOptionsDiscussed") === "on",
    side_effects_discussed: formData.get("sideEffectsDiscussed") === "on",
    options_offered: offered || null,
  };
}
const OPTIONS_TOO_LONG = "Use 5,000 characters or fewer for the options offered.";

/** A new draft. Signed notes are final, so nothing here corrects one. */
export async function createNote(_state: NoteFormState, formData: FormData): Promise<NoteFormState> {
  const { staffId } = await requireWriter();
  const patientId = z.uuid().safeParse(read(formData, "patientId"));
  if (!patientId.success) return { error: GENERIC_FAILURE };
  const fields = noteFields.safeParse({ title: read(formData, "title"), body: read(formData, "body") });
  if (!fields.success) return { error: fields.error.issues[0]?.message ?? GENERIC_FAILURE };
  const options = readOptions(formData);
  if (!options) return { error: OPTIONS_TOO_LONG };

  const supabase = await createClient();
  const { error } = await supabase.from("clinical_notes").insert({
    patient_id: patientId.data,
    author_id: staffId,
    title: fields.data.title,
    body: fields.data.body,
    ...options,
  });
  if (error) return { error: friendly(error) };
  revalidatePath(`/clinic/patients/${patientId.data}`);
  return { saved: "Draft saved. Sign it when it is final." };
}

export async function updateNote(_state: NoteFormState, formData: FormData): Promise<NoteFormState> {
  await requireWriter();
  const noteId = z.uuid().safeParse(read(formData, "noteId"));
  const patientId = z.uuid().safeParse(read(formData, "patientId"));
  if (!noteId.success || !patientId.success) return { error: GENERIC_FAILURE };
  const fields = noteFields.safeParse({ title: read(formData, "title"), body: read(formData, "body") });
  if (!fields.success) return { error: fields.error.issues[0]?.message ?? GENERIC_FAILURE };
  const options = readOptions(formData);
  if (!options) return { error: OPTIONS_TOO_LONG };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinical_notes")
    .update({ title: fields.data.title, body: fields.data.body, ...options })
    .eq("id", noteId.data)
    .select("id");
  if (error) return { error: friendly(error) };
  if (!data?.length) return { error: "Only the author can change a draft, and a signed note cannot be changed." };
  revalidatePath(`/clinic/patients/${patientId.data}`);
  return { saved: "Draft saved." };
}

/** Saves the text on screen, then signs it, so what is signed is exactly what the author sees. */
export async function signNote(_state: NoteFormState, formData: FormData): Promise<NoteFormState> {
  await requireWriter();
  const noteId = z.uuid().safeParse(read(formData, "noteId"));
  const patientId = z.uuid().safeParse(read(formData, "patientId"));
  if (!noteId.success || !patientId.success) return { error: GENERIC_FAILURE };
  const fields = noteFields.safeParse({ title: read(formData, "title"), body: read(formData, "body") });
  if (!fields.success) return { error: fields.error.issues[0]?.message ?? GENERIC_FAILURE };
  const options = readOptions(formData);
  if (!options) return { error: OPTIONS_TOO_LONG };
  const supabase = await createClient();
  const saved = await supabase
    .from("clinical_notes")
    .update({ title: fields.data.title, body: fields.data.body, ...options })
    .eq("id", noteId.data)
    .select("id");
  if (saved.error) return { error: friendly(saved.error) };
  if (!saved.data?.length) return { error: "Only the author can sign a draft." };
  const { error } = await supabase.rpc("sign_clinical_note", { _note: noteId.data });
  if (error) return { error: friendly(error) };
  revalidatePath(`/clinic/patients/${patientId.data}`);
  return { saved: "Signed. The note is now final." };
}

export async function archiveDraft(_state: NoteFormState, formData: FormData): Promise<NoteFormState> {
  await requireWriter();
  const noteId = z.uuid().safeParse(read(formData, "noteId"));
  const patientId = z.uuid().safeParse(read(formData, "patientId"));
  if (!noteId.success || !patientId.success) return { error: GENERIC_FAILURE };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinical_notes")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", noteId.data)
    .select("id");
  if (error) return { error: friendly(error) };
  if (!data?.length) return { error: GENERIC_FAILURE };
  revalidatePath(`/clinic/patients/${patientId.data}`);
  return { saved: "Draft discarded." };
}

const CHANNEL_WORDS: Record<string, string> = {
  email: "email",
  whatsapp: "WhatsApp",
  facebook: "Facebook message",
  instagram: "Instagram message",
  google: "Google message",
  live_chat: "website chat",
};

/**
 * A patient's message, filed as a draft note on their record (a clinical enquiry). The author checks
 * and signs it like any other note. Calls and the clinic's own messages are not filed.
 */
export async function addMessageToNotes(patientId: string, messageId: string): Promise<{ error?: string; saved?: string }> {
  const { staffId } = await requireWriter();
  const ids = z.object({ patientId: z.uuid(), messageId: z.uuid() }).safeParse({ patientId, messageId });
  if (!ids.success) return { error: GENERIC_FAILURE };
  const supabase = await createClient();
  // Read through the person's session: only a message on a record they can open.
  const { data: message } = await supabase
    .from("patient_messages")
    .select("channel, direction, subject, body, sent_at")
    .eq("id", ids.data.messageId)
    .eq("patient_id", ids.data.patientId)
    .maybeSingle();
  if (!message || message.direction !== "inbound" || message.channel === "call" || !message.body.trim()) {
    return { error: "Only a written message from the patient can be added to their notes." };
  }
  const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/London" }).format(new Date(message.sent_at));
  const kind = CHANNEL_WORDS[message.channel] ?? "message";
  const body = [`The patient wrote by ${kind} on ${when}:`, "", message.subject ? `Subject: ${message.subject}` : null, message.body.trim()]
    .filter((line): line is string => line !== null)
    .join("\n")
    .slice(0, 50000);
  const { error } = await supabase.from("clinical_notes").insert({
    patient_id: ids.data.patientId,
    author_id: staffId,
    title: `Message from the patient, ${when}`.slice(0, 200),
    body,
  });
  if (error) return { error: friendly(error) };
  revalidatePath(`/clinic/patients/${ids.data.patientId}`);
  return { saved: "Added to their notes as a draft. Sign it there when you have checked it." };
}
