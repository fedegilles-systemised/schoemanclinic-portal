"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { allowAuthAttempt } from "@/lib/auth/throttle";
import { patientMessageEmail } from "@/lib/email/templates/app";
import { getSiteUrl, isGhlConfigured } from "@/lib/env";
import { sendEmail, sendWhatsApp } from "@/lib/ghl/client";
import { contactForPatient, SharedContactError, storeMessages, syncContact, whatsappAllowed } from "@/lib/patient-messages/sync";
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
  // The message is already stored; fetching the conversation again happens after the answer is sent,
  // so the Send button is free at once. The open conversation picks it up on its next refresh.
  after(() => syncContact(contactId, { force: true }).catch(() => null));
  return { sentAt: Date.now() };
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
