import "server-only";

import { pendingClient } from "@/lib/supabase/pending";

export type SignatureState = {
  id: string;
  documentId: string;
  documentTitle: string;
  requestedAt: string;
  status: "waiting" | "signed" | "withdrawn";
  signedAt: string | null;
  signerName: string | null;
  signerRole: "patient" | "guardian" | null;
  certificateDocumentId: string | null;
};

/** Every signature request on a patient's record, newest first, through the person's own session. */
export async function listSignatures(patientId: string): Promise<SignatureState[]> {
  const supabase = await pendingClient();
  const [requests, documents] = await Promise.all([
    supabase.from("document_signatures").select("*").eq("patient_id", patientId).order("requested_at", { ascending: false }).limit(200),
    supabase.from("documents").select("id, title").eq("patient_id", patientId).limit(500),
  ]);
  if (requests.error) return [];
  const titles = new Map((documents.data ?? []).map((d) => [d.id, d.title]));
  return requests.data.map((r) => ({
    id: r.id,
    documentId: r.document_id,
    documentTitle: titles.get(r.document_id) ?? "Document",
    requestedAt: r.requested_at,
    status: r.signed_at ? "signed" : r.withdrawn_at ? "withdrawn" : "waiting",
    signedAt: r.signed_at,
    signerName: r.signer_name,
    signerRole: r.signer_role === "patient" || r.signer_role === "guardian" ? r.signer_role : null,
    certificateDocumentId: r.certificate_document_id,
  }));
}

/** One request, for the signing page. */
export async function getSignature(patientId: string, requestId: string): Promise<SignatureState | null> {
  return (await listSignatures(patientId)).find((s) => s.id === requestId) ?? null;
}
