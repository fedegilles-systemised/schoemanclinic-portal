"use server";

import { createHash, randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { allowAuthAttempt } from "@/lib/auth/throttle";
import { getPortalPatientId } from "@/lib/data/education";
import { getSignature } from "@/lib/data/signatures";
import { signatureRequestEmail } from "@/lib/email/templates/app";
import { getSiteUrl } from "@/lib/env";
import { notifyPatient } from "@/lib/notify/patient";
import { buildPdf } from "@/lib/pdf/writer";
import { createAdminClient } from "@/lib/supabase/admin";
import { pendingAdmin, pendingClient } from "@/lib/supabase/pending";

export type SignatureFormState = { error?: string; saved?: string };

const GENERIC_FAILURE = "That did not work. Please try again.";
const ASKERS = ["doctor", "nurse", "pa"] as const;

function friendly(error: { code?: string; message: string }): string {
  return ["42501", "22023", "23505"].includes(error.code ?? "") ? error.message : GENERIC_FAILURE;
}

/**
 * A doctor, nurse or PA asks the patient to sign a PDF on their record. The file's fingerprint is
 * taken now, so the signed version can be proved later; the patient is told by email and WhatsApp,
 * with no detail of the document.
 */
export async function requestSignature(_state: SignatureFormState, formData: FormData): Promise<SignatureFormState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.some((r) => (ASKERS as readonly string[]).includes(r))) redirect("/clinic");
  const parsed = z.object({ patientId: z.uuid(), documentId: z.uuid() }).safeParse({ patientId: formData.get("patientId"), documentId: formData.get("documentId") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  if (!(await allowAuthAttempt("document-upload", user.email))) return { error: "Too many attempts at once. Please wait a while and try again." };
  const supabase = await pendingClient();
  const document = await supabase.from("documents").select("storage_path").eq("id", parsed.data.documentId).eq("patient_id", parsed.data.patientId).is("archived_at", null).maybeSingle();
  if (!document.data) return { error: "That document could not be found." };
  const file = await supabase.storage.from("documents").download(document.data.storage_path);
  if (file.error) return { error: "The file could not be read." };
  const sha256 = createHash("sha256").update(Buffer.from(await file.data.arrayBuffer())).digest("hex");
  const { error } = await supabase.rpc("request_signature", { _document: parsed.data.documentId, _sha256: sha256 });
  if (error) return { error: friendly(error) };

  let told = false;
  try {
    const siteUrl = getSiteUrl();
    const patient = await createAdminClient().from("patient_profiles").select("first_name").eq("id", parsed.data.patientId).maybeSingle();
    const delivery = await notifyPatient(parsed.data.patientId, {
      topic: "messages",
      notice: { title: "A document to sign", body: "The clinic has asked you to read and sign a document.", link: "/portal/documents" },
      email: signatureRequestEmail({ siteUrl, firstName: patient.data?.first_name, portalUrl: `${siteUrl}/portal/documents` }),
      whatsapp: `Hello ${patient.data?.first_name ?? ""}, the clinic has asked you to read and sign a document. Please sign in to your portal to see it.`,
    });
    told = delivery.email === "sent" || delivery.whatsapp === "sent";
  } catch {
    console.error("Signature request follow-up not completed.");
  }
  revalidatePath(`/clinic/patients/${parsed.data.patientId}`);
  return { saved: told ? "Asked, and the patient has been told." : "Asked. The patient could not be told, so please let them know." };
}

export async function withdrawSignature(_state: SignatureFormState, formData: FormData): Promise<SignatureFormState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.some((r) => (ASKERS as readonly string[]).includes(r))) redirect("/clinic");
  const parsed = z.object({ patientId: z.uuid(), requestId: z.uuid() }).safeParse({ patientId: formData.get("patientId"), requestId: formData.get("requestId") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  const supabase = await pendingClient();
  const { error } = await supabase.rpc("withdraw_signature", { _request: parsed.data.requestId });
  if (error) return { error: friendly(error) };
  revalidatePath(`/clinic/patients/${parsed.data.patientId}`);
  return { saved: "Withdrawn." };
}

/**
 * The patient, or a guardian who can act for them, signs by typing their full name and confirming they
 * have read it. A signature record goes on their documents: who, as whom, when, and the file's
 * fingerprint.
 */
export async function signDocument(_state: SignatureFormState, formData: FormData): Promise<SignatureFormState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended) redirect("/login");
  const patient = await getPortalPatientId();
  if (!patient?.canAct) return { error: "You cannot sign documents for this record." };
  const parsed = z
    .object({ requestId: z.uuid(), name: z.string().trim().min(2, "Type your full name to sign.").max(200, "Use 200 characters or fewer."), agreed: z.literal(true, "Confirm you have read the document.") })
    .safeParse({ requestId: formData.get("requestId"), name: formData.get("name"), agreed: formData.get("agreed") === "on" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC_FAILURE };
  if (!(await allowAuthAttempt("document-upload", user.email))) return { error: "Too many attempts at once. Please wait a while and try again." };
  const request = await getSignature(patient.id, parsed.data.requestId);
  if (!request) return { error: "That request could not be found." };

  const supabase = await pendingClient();
  const { error } = await supabase.rpc("sign_document", { _request: parsed.data.requestId, _name: parsed.data.name });
  if (error) return { error: friendly(error) };

  // The signature record: written by the server, filed among the patient's documents.
  try {
    const admin = createAdminClient();
    const typed = pendingAdmin(admin);
    const row = await typed.from("document_signatures").select("signed_at, signer_name, signer_role, document_sha256").eq("id", parsed.data.requestId).single();
    if (row.error || !row.data.signed_at) throw new Error("Signature not found");
    const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "long", timeZone: "Europe/London" }).format(new Date(row.data.signed_at));
    const pdf = buildPdf(
      [
        { text: "The Schoeman Clinic", bold: true, size: 16 },
        { text: "Signature record", bold: true, size: 13, gap: 16 },
        { text: `Document: ${request.documentTitle}`, gap: 12 },
        { text: `Signed by: ${row.data.signer_name}${row.data.signer_role === "guardian" ? ", as guardian" : ""}`, gap: 6 },
        { text: `Signed on: ${when}`, gap: 6 },
        { text: "How: signed in to the clinic's patient portal, typed their full name and confirmed they had read the document.", gap: 6 },
        { text: `Fingerprint of the document (SHA-256): ${row.data.document_sha256}`, gap: 12 },
      ],
      { title: "Signature record", footer: ["The Schoeman Clinic · info@theschoemanclinic.com · +44 (0)20 3006 3224"] },
    );
    const path = `${patient.id}/${randomUUID()}.pdf`;
    const upload = await admin.storage.from("documents").upload(path, pdf, { contentType: "application/pdf", upsert: false });
    if (upload.error) throw new Error("Upload failed");
    const doc = await admin
      .from("documents")
      .insert({ patient_id: patient.id, kind: "other", title: `Signature record: ${request.documentTitle}`.slice(0, 200), storage_path: path, shared_with_patient: true, shared_at: new Date().toISOString() })
      .select("id")
      .single();
    if (doc.error) throw new Error("Document row failed");
    await typed.from("document_signatures").update({ certificate_document_id: doc.data.id }).eq("id", parsed.data.requestId);
  } catch {
    // The signature itself is recorded; the team can see it on the record even without the PDF.
    console.error("Signature record PDF not filed.");
  }
  revalidatePath("/portal/documents");
  redirect("/portal/documents?signed=1");
}
