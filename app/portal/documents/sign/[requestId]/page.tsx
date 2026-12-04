import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { z } from "zod";

import { SignDocumentForm } from "@/components/documents/sign-form";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getPortalPatientId } from "@/lib/data/education";
import { getSignature } from "@/lib/data/signatures";

export const metadata: Metadata = { title: "Sign a document · The Schoeman Clinic" };

/** Read a document the clinic has asked the patient to sign, and sign it by typing their full name. */
export default async function SignDocumentPage({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;
  if (!z.uuid().safeParse(requestId).success) notFound();
  const patient = await getPortalPatientId();
  if (!patient) return <EmptyState>Your record is not ready yet.</EmptyState>;
  const request = await getSignature(patient.id, requestId);
  if (!request) notFound();

  return (
    <>
      <Link href="/portal/documents" className="type-small mb-4 inline-flex items-center gap-1.5 text-content-muted no-underline">
        <ArrowLeft className="size-4" aria-hidden />
        Letters and documents
      </Link>
      <PageHeader eyebrow="Letters and documents" title="Sign a " accent="document" description={request.documentTitle} />
      {request.status !== "waiting" ? (
        <EmptyState>{request.status === "signed" ? "This document is already signed." : "The clinic withdrew this request. Please contact them if you have questions."}</EmptyState>
      ) : !patient.canAct ? (
        <EmptyState>Someone who can act for this patient signs it.</EmptyState>
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-6 pt-6">
            <p className="type-body">
              First, read the document. It opens in a new tab.{" "}
              <a href={`/portal/documents/${request.documentId}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5">
                <FileText className="size-4" aria-hidden />
                Open {request.documentTitle}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </p>
            <SignDocumentForm requestId={request.id} />
          </CardContent>
        </Card>
      )}
    </>
  );
}
