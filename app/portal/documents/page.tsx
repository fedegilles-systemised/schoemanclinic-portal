import type { Metadata } from "next";
import Link from "next/link";
import { FileText, PenLine } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listDocuments } from "@/lib/data/documents";
import { listSignatures } from "@/lib/data/signatures";
import { getPortalPatientId } from "@/lib/data/education";
import { DOCUMENT_KIND_LABELS } from "@/lib/documents/constants";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Letters and documents · The Schoeman Clinic" };

/** Letters and documents the clinic has shared. Each opens through a one-minute link. */
export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ missing?: string; signed?: string }> }) {
  const { missing, signed } = await searchParams;
  const patient = await getPortalPatientId();
  if (!patient) return <EmptyState>Your record is not ready yet.</EmptyState>;
  const [documents, signatures] = await Promise.all([listDocuments(patient.id, { sharedOnly: true }), listSignatures(patient.id)]);
  const toSign = signatures.filter((s) => s.status === "waiting");

  return (
    <>
      <PageHeader
        eyebrow="Letters and documents"
        title="Letters and "
        accent="documents"
        description="Letters, referrals and reports the clinic has shared with you."
      />
      {missing ? (
        <div className="mb-6">
          <Alert variant="warning">
            <AlertDescription>That document is no longer available. Please contact the clinic if you need it.</AlertDescription>
          </Alert>
        </div>
      ) : null}
      {signed ? (
        <div className="mb-6">
          <Alert variant="success">
            <AlertDescription>
              {signed === "2"
                ? "Thank you. Your signature is recorded. The clinic will add the signature record to your documents."
                : "Thank you. Your signature is recorded, and a copy of the signature record is in your documents."}
            </AlertDescription>
          </Alert>
        </div>
      ) : null}
      {toSign.length > 0 ? (
        <section aria-labelledby="to-sign" className="mb-8 flex flex-col gap-3">
          <h2 id="to-sign" className="type-eyebrow text-content-muted">
            To sign
          </h2>
          <ul className="divide-y divide-surface-border overflow-hidden rounded-card border border-secondary-border bg-surface-raised">
            {toSign.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="inline-flex items-center gap-2">
                  <PenLine aria-hidden className="size-4 text-secondary" />
                  {s.documentTitle}
                </span>
                {patient.canAct ? (
                  <Button asChild size="sm">
                    <Link href={`/portal/documents/sign/${s.id}`}>Read and sign</Link>
                  </Button>
                ) : (
                  <span className="type-small text-content-muted">Someone who can act for this patient signs it.</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {documents.length === 0 ? (
        <EmptyState>Nothing shared yet.</EmptyState>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Document</TableHead>
              <TableHead>Kind</TableHead>
              <TableHead>Shared</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((d) => (
              <TableRow key={d.id}>
                <TableCell>
                  <a href={`/portal/documents/${d.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-content">
                    <FileText className="size-4" aria-hidden />
                    {d.title}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </TableCell>
                <TableCell>{DOCUMENT_KIND_LABELS[d.kind]}</TableCell>
                <TableCell>{formatDate(d.sharedAt ?? d.createdAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}
