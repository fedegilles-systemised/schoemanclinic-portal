"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { allowAuthAttempt } from "@/lib/auth/throttle";
import { getPatientMessages, type PatientMessage } from "@/lib/data/patient-messages";
import { patientMessageEmail } from "@/lib/email/templates/app";
import { getSiteUrl, isGhlConfigured } from "@/lib/env";
import { sendEmail, sendWhatsApp } from "@/lib/ghl/client";
import { contactForPatient, importStep, mirrorRecent, SharedContactError, storeMessages, syncContact, whatsappAllowed } from "@/lib/patient-messages/sync";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type PatientMessageState = { error?: string; sentAt?: number };

const GENERIC = "That did not go through. Please try again.";
const NOT_CONNECTED = "GoHighLevel is not connected yet, so messages cannot be sent from here.";

async function requireStaff() {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.isStaff) redirect("/clinic");
  return user;
}

const sendSchema = z.discriminatedUnion("channel", [
  z.object({
    channel: z.literal("email"),
    patientId: z.uuid(),
    subject: z.string().trim().min(1, "Add a subject.").max(200, "Use 200 characters or fewer for the subject."),
    body: z.string().trim().min(1, "Write a message.").max(10000, "Use 10,000 characters or fewer."),
  }),
  z.object({
    channel: z.literal("whatsapp"),
    patientId: z.uuid(),
    body: z.string().trim().min(1, "Write a message.").max(1500, "Use 1,500 characters or fewer for a WhatsApp."),
  }),
]);

/**
 * Sends an email or WhatsApp to a patient through GoHighLevel, as the clinic. The message is stored
 * at once, with who sent it, and the conversation is then fetched again from GoHighLevel.
 */
export async function sendPatientMessage(_state: PatientMessageState, formData: FormData): Promise<PatientMessageState> {
  const user = await requireStaff();
  const parsed = sendSchema.safeParse({
    channel: formData.get("channel"),
    patientId: formData.get("patientId"),
    subject: formData.get("subject") ?? undefined,
    body: formData.get("body"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC };
  if (!isGhlConfigured()) return { error: NOT_CONNECTED };
  if (!(await allowAuthAttempt("patient-message", user.email))) return { error: "Too many messages at once. Please wait a while and try again." };

  // Read through the person's own session: only someone who can open the record may message them.
  const supabase = await createClient();
  const { data: patient } = await supabase.from("patient_profiles").select("id, archived_at").eq("id", parsed.data.patientId).maybeSingle();
  if (!patient || patient.archived_at) return { error: "This patient cannot be messaged." };
  // A suspended account is not written to.
  const admin = createAdminClient();
  const { data: account } = await admin.from("patient_profiles").select("user_id").eq("id", patient.id).maybeSingle();
  if (account?.user_id) {
    const { data: profile } = await admin.from("profiles").select("status").eq("id", account.user_id).maybeSingle();
    if (profile?.status === "suspended") return { error: "This patient's account is suspended, so they cannot be messaged." };
  }

  if (parsed.data.channel === "whatsapp" && !(await whatsappAllowed(patient.id))) {
    return { error: "This patient has not agreed to WhatsApp messages. Send an email instead." };
  }

  let contactId: string;
  try {
    contactId = await contactForPatient(patient.id);
  } catch (error) {
    if (error instanceof SharedContactError) return { error: "This patient shares an email or phone with another patient in GoHighLevel. Message them from GoHighLevel." };
    return { error: "GoHighLevel could not be reached. Please try again." };
  }

  const input = parsed.data;
  try {
    const result =
      input.channel === "email"
        ? await sendEmail(contactId, input.subject, patientMessageEmail({ siteUrl: getSiteUrl(), subject: input.subject, body: input.body }).html)
        : await sendWhatsApp(contactId, input.body);
    if (result.messageId) {
      await storeMessages(contactId, [
        {
          id: result.messageId,
          conversation: result.conversationId,
          channel: input.channel,
          direction: "outbound",
          subject: input.channel === "email" ? input.subject : null,
          body: input.body,
          sent_at: new Date().toISOString(),
          sent_by: user.id,
        },
      ]).catch(() => undefined);
    }
  } catch {
    return { error: "GoHighLevel did not send the message. Please try again." };
  }
  await syncContact(contactId, { force: true });
  revalidatePath(`/clinic/patient-messages/${patient.id}`);
  revalidatePath("/clinic/patient-messages");
  return { sentAt: Date.now() };
}

/**
 * The open conversation as it is now: fetched from GoHighLevel if it has not been in the last few
 * seconds, then read back through the person's session, and marked read.
 */
export async function refreshPatientConversation(patientId: string): Promise<PatientMessage[] | null> {
  await requireStaff();
  if (!z.uuid().safeParse(patientId).success) return null;
  const supabase = await createClient();
  const { data: patient } = await supabase.from("patient_profiles").select("id, ghl_contact_id").eq("id", patientId).maybeSingle();
  if (!patient) return null;
  if (patient.ghl_contact_id) await syncContact(patient.ghl_contact_id);
  await supabase.rpc("mark_patient_messages_read", { _patient: patientId });
  try {
    return await getPatientMessages(patientId);
  } catch {
    return null;
  }
}

/**
 * Keeps Clinic Hub in step with GoHighLevel while the team is using it: every contact whose
 * conversation changed in GoHighLevel is fetched, so messages sent from GoHighLevel itself, and on
 * every channel, appear too. Returns how many messages were new.
 */
export async function mirrorFromGhl(): Promise<number> {
  const user = await requireStaff();
  if (!isGhlConfigured()) return 0;
  if (!(await allowAuthAttempt("ghl-inbox", user.email))) return 0;
  try {
    const added = await mirrorRecent();
    if (added > 0) revalidatePath("/clinic/patient-messages", "layout");
    return added;
  } catch {
    return 0;
  }
}

export type ImportStep = { next: number | null; contacts: number; added: number; error?: string };

/**
 * One step of copying everything GoHighLevel holds, for an admin: run again with `next` until it
 * comes back null. Contacts already fetched are skipped, so it can be stopped and started again.
 */
export async function importFromGhl(before: number | null): Promise<ImportStep> {
  const user = await requireStaff();
  if (!user.isAdmin) return { next: null, contacts: 0, added: 0, error: "Only an admin can run the import." };
  if (!isGhlConfigured()) return { next: null, contacts: 0, added: 0, error: "GoHighLevel is not connected." };
  try {
    const step = await importStep(typeof before === "number" && Number.isFinite(before) ? before : null);
    if (step.added > 0) revalidatePath("/clinic/patient-messages", "layout");
    return step;
  } catch {
    return { next: before, contacts: 0, added: 0, error: "GoHighLevel could not be reached. Try again in a minute; it carries on where it stopped." };
  }
}

export type LinkState = { error?: string };

export async function linkUnmatchedSender(_state: LinkState, formData: FormData): Promise<LinkState> {
  await requireStaff();
  const contact = String(formData.get("contact") ?? "");
  const patient = z.uuid().safeParse(formData.get("patient"));
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(contact) || !patient.success) return { error: "Choose a patient." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("link_unmatched_contact", { _contact: contact, _patient: patient.data });
  if (error) return { error: /^[A-Z][^\n]{3,160}\.$/.test(error.message) && !/violates|constraint/i.test(error.message) ? error.message : GENERIC };
  revalidatePath("/clinic/patient-messages", "layout");
  redirect(`/clinic/patient-messages/${patient.data}`);
}

/** A PA or admin undoes a wrong GoHighLevel link; the contact's messages go back to Other contacts. */
export async function unlinkPatientContact(formData: FormData): Promise<void> {
  await requireStaff();
  const patient = z.uuid().safeParse(formData.get("patient"));
  if (!patient.success) return;
  const supabase = await createClient();
  await supabase.rpc("unlink_patient_contact", { _patient: patient.data });
  revalidatePath("/clinic/patient-messages", "layout");
  redirect("/clinic/patient-messages/unmatched");
}

export async function dismissUnmatchedSender(formData: FormData): Promise<void> {
  await requireStaff();
  const contact = String(formData.get("contact") ?? "");
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(contact)) return;
  const supabase = await createClient();
  await supabase.rpc("dismiss_unmatched_contact", { _contact: contact });
  revalidatePath("/clinic/patient-messages", "layout");
}

/** A PA or admin brings back a contact dismissed by mistake, with all their messages. */
export async function restoreDismissedSender(formData: FormData): Promise<void> {
  await requireStaff();
  const contact = String(formData.get("contact") ?? "");
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(contact)) return;
  const supabase = await createClient();
  await supabase.rpc("restore_dismissed_contact", { _contact: contact });
  revalidatePath("/clinic/patient-messages", "layout");
}
