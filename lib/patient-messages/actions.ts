"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { allowAuthAttempt } from "@/lib/auth/throttle";
import { patientMessageEmail } from "@/lib/email/templates/app";
import { getSiteUrl, isGhlConfigured } from "@/lib/env";
import { getContact, sendEmail, sendWhatsApp } from "@/lib/ghl/client";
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

const messageSchema = z.discriminatedUnion("channel", [
  z.object({
    channel: z.literal("email"),
    subject: z.string().trim().min(1, "Add a subject.").max(200, "Use 200 characters or fewer for the subject."),
    body: z.string().trim().min(1, "Write a message.").max(10000, "Use 10,000 characters or fewer."),
  }),
  z.object({
    channel: z.literal("whatsapp"),
    body: z.string().trim().min(1, "Write a message.").max(1500, "Use 1,500 characters or fewer for a WhatsApp."),
  }),
]);
const sendSchema = z.object({ patientId: z.uuid() }).and(messageSchema);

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

const CONTACT_ID = /^[A-Za-z0-9_-]{1,100}$/;

/** An email as an `ilike` pattern matching itself: `%` and `_` stand for any one character, never anything longer. */
function emailPattern(email: string): string {
  return email.trim().replace(/[,()\\"]/g, "").replace(/%/g, "_");
}

/** The last nine digits of a phone, as an `ilike` pattern, so 07… and +44 7… match each other. */
function phonePattern(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 9 ? `%${digits.slice(-9)}` : null;
}

async function mayBePatient(contactId: string, email: string | null, phone: string | null): Promise<boolean> {
  const admin = createAdminClient();
  const mail = email ? emailPattern(email) : null;
  const tel = phone ? phonePattern(phone) : null;
  const onRecord = [`ghl_contact_id.eq.${contactId}`, mail ? `contact_email.ilike.${mail}` : null, tel ? `contact_phone.ilike.${tel}` : null].filter(Boolean);
  const { data: records } = await admin.from("patient_profiles").select("id").or(onRecord.join(",")).limit(1);
  if (records?.length) return true;
  const onAccount = [mail ? `email.ilike.${mail}` : null, tel ? `phone.ilike.${tel}` : null].filter(Boolean);
  if (onAccount.length === 0) return false;
  const { data: accounts } = await admin.from("profiles").select("id").or(onAccount.join(",")).limit(20);
  if (!accounts?.length) return false;
  // A patient's own account, or a guardian's.
  const ids = accounts.map((a) => a.id);
  const [{ data: own }, { data: guardian }] = await Promise.all([
    admin.from("patient_profiles").select("id").in("user_id", ids).limit(1),
    admin.from("patient_guardians").select("id").in("guardian_user_id", ids).limit(1),
  ]);
  return Boolean(own?.length || guardian?.length);
}

/**
 * Sends an email or WhatsApp through GoHighLevel to a contact who is not linked to a patient (a
 * lead, say), for PAs and admins, who are the ones who see those conversations.
 */
export async function sendContactMessage(_state: PatientMessageState, formData: FormData): Promise<PatientMessageState> {
  const user = await requireStaff();
  if (!user.roles.some((r) => r === "pa" || r === "admin")) return { error: "Only PAs and admins can message contacts who are not patients." };
  const contact = String(formData.get("contact") ?? "");
  const parsed = messageSchema.safeParse({
    channel: formData.get("channel"),
    subject: formData.get("subject") ?? undefined,
    body: formData.get("body"),
  });
  if (!CONTACT_ID.test(contact)) return { error: GENERIC };
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC };
  if (!isGhlConfigured()) return { error: NOT_CONNECTED };
  if (!(await allowAuthAttempt("patient-message", user.email))) return { error: "Too many messages at once. Please wait a while and try again." };

  // Only a contact whose conversation this person can see, and who is not a patient (those are messaged from their record).
  const supabase = await createClient();
  const { data: seen } = await supabase.from("patient_messages").select("id").eq("ghl_contact_id", contact).is("patient_id", null).limit(1);
  if (!seen?.length) return { error: "This contact cannot be messaged from here." };
  // WhatsApp only to someone who has written in on WhatsApp: a contact has no consent on record otherwise.
  if (parsed.data.channel === "whatsapp") {
    const { data: wrote } = await supabase.from("patient_messages").select("id").eq("ghl_contact_id", contact).eq("channel", "whatsapp").eq("direction", "inbound").limit(1);
    if (!wrote?.length) return { error: "WhatsApp is offered only to contacts who have written in on WhatsApp. Send an email instead." };
  }
  let details: Awaited<ReturnType<typeof getContact>>;
  try {
    details = await getContact(contact);
  } catch {
    return { error: "GoHighLevel could not be reached. Please try again." };
  }
  if (!details) return { error: "This contact cannot be messaged from here." };
  // Respect what they set in GoHighLevel.
  const blocked = parsed.data.channel === "email" ? ["Email"] : ["WhatsApp", "SMS"];
  if (details.dnd || details.dndChannels.some((c) => blocked.includes(c))) return { error: "This contact has asked not to be contacted this way." };
  // Someone who may be a patient (by this contact, their email or their phone, on the record or
  // their account) is messaged from the patient's record, with its checks. Matching is loose on
  // purpose: a near miss refuses, it never sends.
  if (await mayBePatient(contact, details.email, details.phone)) {
    return { error: "This contact may be a patient. Link them to their patient record and message them from there." };
  }

  const input = parsed.data;
  try {
    const result =
      input.channel === "email"
        ? await sendEmail(contact, input.subject, patientMessageEmail({ siteUrl: getSiteUrl(), subject: input.subject, body: input.body, toPatient: false }).html)
        : await sendWhatsApp(contact, input.body);
    if (result.messageId) {
      await storeMessages(contact, [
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
    return { error: "GoHighLevel did not send the message. Check the contact has an email or mobile number in GoHighLevel, then try again." };
  }
  after(() => syncContact(contact, { force: true }).catch(() => null));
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

/** A PA or admin undoes a wrong GoHighLevel link; the contact's messages become a contact's conversation again. */
export async function unlinkPatientContact(formData: FormData): Promise<void> {
  await requireStaff();
  const patient = z.uuid().safeParse(formData.get("patient"));
  if (!patient.success) return;
  const supabase = await createClient();
  const { data: before } = await supabase.from("patient_profiles").select("ghl_contact_id").eq("id", patient.data).maybeSingle();
  const { error } = await supabase.rpc("unlink_patient_contact", { _patient: patient.data });
  revalidatePath("/clinic/patient-messages", "layout");
  redirect(!error && before?.ghl_contact_id ? `/clinic/patient-messages/contact/${before.ghl_contact_id}` : "/clinic/patient-messages");
}

export async function dismissUnmatchedSender(formData: FormData): Promise<void> {
  await requireStaff();
  const contact = String(formData.get("contact") ?? "");
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(contact)) return;
  const supabase = await createClient();
  await supabase.rpc("dismiss_unmatched_contact", { _contact: contact });
  revalidatePath("/clinic/patient-messages", "layout");
  // Dismissed from the contact's own page: back to the inbox, where they no longer appear.
  if (formData.get("back") === "inbox") redirect("/clinic/patient-messages");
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
