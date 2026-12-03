"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { allowAuthAttempt } from "@/lib/auth/throttle";
import { pharmacyPrescriptionEmail, repeatUpdateEmail } from "@/lib/email/templates/app";
import { sendEmail } from "@/lib/email/send";
import { getSiteUrl, isPharmacyEmailOn } from "@/lib/env";
import { notifyPatient } from "@/lib/notify/patient";
import { readSignature } from "@/lib/pdf/signature";
import { UnprintableCharacter } from "@/lib/pdf/writer";
import { prescriptionPdf, type PrescriptionItem } from "@/lib/pharmacy/pdf";
import { createClient } from "@/lib/supabase/server";

export type PharmacyFormState = { error?: string; saved?: string };

const GENERIC_FAILURE = "We could not do that. Please try again.";
const TOO_MANY = "Too many attempts at once. Please wait a while and try again.";

async function requireDoctor() {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.includes("doctor")) redirect("/clinic");
  return user;
}

const friendly = (error: { code?: string; message: string }) => (["42501", "22023", "23505"].includes(error.code ?? "") ? error.message : GENERIC_FAILURE);

const itemsSchema = z
  .array(z.object({ name: z.string().trim().min(1).max(200), directions: z.string().trim().min(1).max(500), quantity: z.string().trim().min(1).max(100) }))
  .min(1)
  .max(10);

/** Marks the request as gone to the pharmacy and tells the patient, naming no medicine. */
async function requestSent(requestId: string, patientId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_repeat_request", { _request: requestId, _status: "sent_to_pharmacy", _note: "" });
  if (error) {
    console.error("Prescription sent but the request was not moved on.");
    return;
  }
  try {
    const siteUrl = getSiteUrl();
    const link = `/portal/prescriptions/${requestId}`;
    const patient = await supabase.from("patient_profiles").select("first_name").eq("id", patientId).maybeSingle();
    await notifyPatient(patientId, {
      topic: "messages",
      notice: { title: "Repeat sent to the pharmacy", body: "Open your request to see where it stands.", link },
      email: repeatUpdateEmail({ siteUrl, firstName: patient.data?.first_name, portalUrl: `${siteUrl}${link}`, status: "sent_to_pharmacy" }),
      whatsapp: `Hello ${patient.data?.first_name ?? ""}, there is an update on your repeat prescription request. Please sign in to your portal to see it.`,
    });
  } catch {
    console.error("Patient not told that the prescription was sent.");
  }
}

/** A doctor writes a prescription, signs it with their signature on file and emails it to a pharmacy. */
export async function sendPharmacyPrescription(_state: PharmacyFormState, formData: FormData): Promise<PharmacyFormState> {
  const user = await requireDoctor();
  if (!isPharmacyEmailOn()) return { error: "Emailing prescriptions is not switched on." };
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { error: GENERIC_FAILURE };
  }
  const ids = z.object({ requestId: z.uuid(), pharmacyId: z.uuid("Choose a pharmacy.") }).safeParse({ requestId: formData.get("requestId"), pharmacyId: formData.get("pharmacyId") });
  if (!ids.success) return { error: ids.error.issues[0]?.message ?? GENERIC_FAILURE };
  const items = itemsSchema.safeParse(raw);
  if (!items.success) return { error: "Give each medicine its name, directions and quantity." };
  if (formData.get("confirmed") !== "on") return { error: "Tick the box to confirm you have checked the prescription." };
  if (!(await allowAuthAttempt("repeat-request", user.email))) return { error: TOO_MANY };

  const supabase = await createClient();
  const created = await supabase.rpc("create_pharmacy_prescription", { _request: ids.data.requestId, _pharmacy: ids.data.pharmacyId, _items: items.data });
  if (created.error) return { error: friendly(created.error) };
  const row = await supabase
    .from("pharmacy_prescriptions")
    .select("id, patient_id, pharmacy_name, pharmacy_email, prescriber_staff_id, prescriber_name, prescriber_gmc, patient_name, patient_dob, patient_address, items, created_at")
    .eq("id", created.data)
    .single();
  const giveUp = async (message: string) => {
    await supabase.rpc("finish_pharmacy_prescription", { _id: created.data, _sent: false });
    revalidatePath(`/clinic/prescriptions/${ids.data.requestId}`);
    return { error: `${message} Nothing was sent.` };
  };
  if (row.error) return giveUp(GENERIC_FAILURE);
  const x = row.data;
  const signature = await readSignature(x.prescriber_staff_id);
  if (!signature) return giveUp("Your signature could not be read. Upload it again on your profile as a PNG or JPEG.");
  const reference = x.id.slice(0, 8).toUpperCase();
  let pdf: Buffer;
  try {
    pdf = prescriptionPdf({ reference, date: x.created_at, patientName: x.patient_name, patientDob: x.patient_dob, patientAddress: x.patient_address, items: x.items as PrescriptionItem[], prescriberName: x.prescriber_name, prescriberGmc: x.prescriber_gmc, pharmacyName: x.pharmacy_name, signature });
  } catch (error) {
    return giveUp(error instanceof UnprintableCharacter ? error.message : "The PDF could not be made.");
  }

  // The copy goes on the record first, so nothing leaves the clinic without one.
  const path = `${x.patient_id}/${randomUUID()}.pdf`;
  const upload = await supabase.storage.from("documents").upload(path, pdf, { contentType: "application/pdf", upsert: false });
  if (upload.error) return giveUp("The copy could not be saved.");
  const document = await supabase.from("documents").insert({ patient_id: x.patient_id, kind: "other", title: `Prescription ${reference} to ${x.pharmacy_name}`, storage_path: path, source: "staff_upload", uploaded_by: user.id }).select("id").single();
  if (document.error) return giveUp("The copy could not be saved.");
  const attached = await supabase.rpc("attach_pharmacy_copy", { _id: x.id, _document: document.data.id });
  if (attached.error) return giveUp("The copy could not be saved.");

  const unknown = () => {
    revalidatePath(`/clinic/prescriptions/${ids.data.requestId}`);
    return { error: "We do not know whether the email went. Check with the pharmacy, then say below which it was." };
  };
  let sent;
  try {
    sent = await sendEmail({ to: x.pharmacy_email, ...pharmacyPrescriptionEmail({ siteUrl: getSiteUrl(), reference }), attachments: [{ filename: `prescription-${reference}.pdf`, content: pdf }], idempotencyKey: `pharmacy-prescription-${x.id}` });
  } catch {
    return unknown();
  }
  if (!sent.ok) return sent.refused ? giveUp("The email was refused.") : unknown();
  const finished = await supabase.rpc("finish_pharmacy_prescription", { _id: x.id, _sent: true });
  if (finished.error) return { error: "The email went, but Clinic Hub could not record it. Say below that it was sent." };
  await requestSent(ids.data.requestId, x.patient_id);
  revalidatePath("/clinic/prescriptions", "layout");
  return { saved: `Sent to ${x.pharmacy_name}.` };
}

/** After checking with the pharmacy, the prescriber says whether an uncertain sending arrived. */
export async function closePharmacyPrescription(_state: PharmacyFormState, formData: FormData): Promise<PharmacyFormState> {
  const user = await requireDoctor();
  const parsed = z.object({ id: z.uuid(), sent: z.enum(["yes", "no"]) }).safeParse({ id: formData.get("id"), sent: formData.get("sent") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  if (!(await allowAuthAttempt("repeat-request", user.email))) return { error: TOO_MANY };
  const supabase = await createClient();
  // The request is the prescription's own, never one named by the form.
  const row = await supabase.from("pharmacy_prescriptions").select("repeat_request_id, patient_id").eq("id", parsed.data.id).maybeSingle();
  if (row.error || !row.data) return { error: GENERIC_FAILURE };
  const { error } = await supabase.rpc("finish_pharmacy_prescription", { _id: parsed.data.id, _sent: parsed.data.sent === "yes" });
  if (error) return { error: friendly(error) };
  if (parsed.data.sent === "yes") await requestSent(row.data.repeat_request_id, row.data.patient_id);
  revalidatePath("/clinic/prescriptions", "layout");
  return { saved: "Saved." };
}

/** An admin keeps the address of a pharmacy. */
export async function savePharmacy(_state: PharmacyFormState, formData: FormData): Promise<PharmacyFormState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.isAdmin) redirect("/clinic");
  const parsed = z
    .object({ id: z.uuid().optional(), name: z.string().trim().min(1, "Name the pharmacy.").max(120), email: z.union([z.literal(""), z.email("Enter a valid email address.")]) })
    .safeParse({ id: formData.get("id") || undefined, name: formData.get("name"), email: String(formData.get("email") ?? "").trim().toLowerCase() });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC_FAILURE };
  const supabase = await createClient();
  const values = { name: parsed.data.name, email: parsed.data.email || null };
  const { error } = parsed.data.id ? await supabase.from("pharmacies").update(values).eq("id", parsed.data.id) : await supabase.from("pharmacies").insert(values);
  if (error) return { error: error.code === "23505" ? "There is already a pharmacy with that name." : GENERIC_FAILURE };
  revalidatePath("/clinic/prescriptions", "layout");
  return { saved: "Saved." };
}
