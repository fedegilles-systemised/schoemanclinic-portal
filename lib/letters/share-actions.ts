"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { allowAuthAttempt } from "@/lib/auth/throttle";
import { getLetter, hasUnreleasedReport } from "@/lib/data/letters";
import { sendEmail } from "@/lib/email/send";
import { documentSharedEmail, gpLetterEmail } from "@/lib/email/templates/app";
import { formatDate } from "@/lib/format";
import { pendingClient } from "@/lib/supabase/pending";
import { getSiteUrl } from "@/lib/env";
import { letterPdf } from "@/lib/letters/pdf";
import { writesAboutResults } from "@/lib/letters/sections";
import { notifyPatient } from "@/lib/notify/patient";
import { UnprintableCharacter } from "@/lib/pdf/writer";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ShareLetterState = { error?: string; saved?: string };

const GENERIC_FAILURE = "We could not share the letter. Please try again.";

/**
 * A doctor or PA puts a signed letter, as a PDF, among the patient's documents and tells them. While a
 * report of theirs is unreleased, a letter that writes about results is refused, and any other needs a
 * doctor to confirm it says nothing about them. The database checks both.
 */
export async function shareLetter(_state: ShareLetterState, formData: FormData): Promise<ShareLetterState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.some((r) => r === "doctor" || r === "pa")) redirect("/clinic");
  const parsed = z.object({ patientId: z.uuid(), letterId: z.uuid() }).safeParse({ patientId: formData.get("patientId"), letterId: formData.get("letterId") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  if (!(await allowAuthAttempt("document-upload", user.email))) return { error: "Too many attempts at once. Please wait a while and try again." };
  const { patientId, letterId } = parsed.data;
  const letter = await getLetter(patientId, letterId);
  if (!letter || letter.status !== "signed") return { error: "Only a signed letter can be shared." };
  // Checked before anything is uploaded.
  const confirmed = formData.get("confirmed") === "on";
  if (await hasUnreleasedReport(patientId)) {
    if (writesAboutResults(letter.content)) return { error: "This letter writes about results, and a report for this patient is not released yet. Release it first." };
    if (!confirmed || !user.roles.includes("doctor")) return { error: "A report for this patient is not released yet. A doctor can share this letter after confirming it says nothing about it." };
  }

  let pdf: Buffer;
  try {
    pdf = (await letterPdf(letter)).pdf;
  } catch (error) {
    return { error: error instanceof UnprintableCharacter ? error.message : GENERIC_FAILURE };
  }
  const supabase = await createClient();
  const path = `${patientId}/${randomUUID()}.pdf`;
  const upload = await supabase.storage.from("documents").upload(path, pdf, { contentType: "application/pdf", upsert: false });
  if (upload.error) return { error: GENERIC_FAILURE };
  const { error } = await supabase.rpc("share_letter", { _letter: letterId, _path: path, _confirmed: confirmed });
  if (error) {
    if (error.code === "23505") return { error: "This letter is already among their documents. Share or take it back there." };
    return { error: error.code === "22023" ? error.message : GENERIC_FAILURE };
  }

  let told = false;
  try {
    const patient = await createAdminClient().from("patient_profiles").select("first_name").eq("id", patientId).maybeSingle();
    const siteUrl = getSiteUrl();
    const delivery = await notifyPatient(patientId, {
      topic: "messages",
      notice: { title: "A new letter", body: "The clinic has shared a letter with you.", link: "/portal/documents" },
      email: documentSharedEmail({ siteUrl, firstName: patient.data?.first_name, portalUrl: `${siteUrl}/portal/documents` }),
      whatsapp: `Hello ${patient.data?.first_name ?? ""}, the clinic has shared a new letter with you. Please sign in to your portal to read it.`,
    });
    told = delivery.email === "sent" || delivery.whatsapp === "sent";
  } catch {
    console.error("Letter follow-up not completed.");
  }
  revalidatePath(`/clinic/patients/${patientId}`, "layout");
  return { saved: told ? "Shared, and the patient has been told." : "Shared. The patient could not be told, so please let them know." };
}

/**
 * A doctor or PA emails a signed letter, as a PDF, to the patient's GP. Only with the patient's
 * agreement and a GP email on their record; the database checks both, keeps the sending and refuses a
 * second one. The patient's name is in the email body, never the subject.
 */
export async function sendLetterToGp(_state: ShareLetterState, formData: FormData): Promise<ShareLetterState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.some((r) => r === "doctor" || r === "pa")) redirect("/clinic");
  const parsed = z.object({ patientId: z.uuid(), letterId: z.uuid() }).safeParse({ patientId: formData.get("patientId"), letterId: formData.get("letterId") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  if (!(await allowAuthAttempt("document-upload", user.email))) return { error: "Too many attempts at once. Please wait a while and try again." };
  const { patientId, letterId } = parsed.data;
  const letter = await getLetter(patientId, letterId);
  if (!letter || letter.status !== "signed") return { error: "Only a signed letter can be sent." };
  // The GP never hears about results before the patient: the same rule as sharing with the patient.
  if (writesAboutResults(letter.content) && (await hasUnreleasedReport(patientId))) {
    return { error: "This letter writes about results, and a report for this patient is not released yet. Release it first." };
  }

  let pdf: Buffer;
  try {
    pdf = (await letterPdf(letter)).pdf;
  } catch (error) {
    return { error: error instanceof UnprintableCharacter ? error.message : GENERIC_FAILURE };
  }
  const supabase = await pendingClient();
  const started = await supabase.rpc("start_letter_to_gp", { _letter: letterId });
  const delivery = started.data?.[0];
  if (started.error || !delivery) {
    return { error: started.error && ["22023", "23505", "42501"].includes(started.error.code) ? started.error.message : GENERIC_FAILURE };
  }
  const patient = await supabase.from("patient_profiles").select("first_name, last_name, date_of_birth").eq("id", patientId).maybeSingle();
  if (!patient.data) {
    await supabase.rpc("finish_letter_to_gp", { _delivery: delivery.delivery_id, _sent: false });
    return { error: GENERIC_FAILURE };
  }
  const sent = await sendEmail({
    to: delivery.gp_email,
    ...gpLetterEmail({ siteUrl: getSiteUrl(), patientName: `${patient.data.first_name} ${patient.data.last_name}`, dateOfBirth: formatDate(patient.data.date_of_birth) }),
    attachments: [{ filename: "letter.pdf", content: pdf }],
    idempotencyKey: `gp-letter-${delivery.delivery_id}`,
  });
  const finished = await supabase.rpc("finish_letter_to_gp", { _delivery: delivery.delivery_id, _sent: sent.ok });
  if (finished.error) console.error("A GP sending was not marked finished.");
  revalidatePath(`/clinic/patients/${patientId}/letters/${letterId}`);
  return sent.ok ? { saved: `Sent to ${delivery.gp_practice ?? delivery.gp_email}.` } : { error: "The email could not be sent. Please try again." };
}
