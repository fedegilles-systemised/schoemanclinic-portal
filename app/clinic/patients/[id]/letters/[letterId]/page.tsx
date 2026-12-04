import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";

import { LetterEditor } from "@/components/letters/letter-forms";
import { LetterView } from "@/components/letters/letter-view";
import { SendToGpForm, ShareLetterForm } from "@/components/letters/share-letter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getGpSending, getLetter, getLetterFiling, hasUnreleasedReport } from "@/lib/data/letters";
import { getMyStaffId, getPatientRecord } from "@/lib/data/patient-record";
import { isLetterDraftingOn } from "@/lib/env";
import { formatDate } from "@/lib/format";
import { writesAboutResults } from "@/lib/letters/sections";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Letter · The Schoeman Clinic" };
// Drafting a letter from the note can take a minute.
export const maxDuration = 120;

export default async function LetterPage({ params }: { params: Promise<{ id: string; letterId: string }> }) {
  const { id, letterId } = await params;
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(letterId).success) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.isStaff) redirect("/clinic");
  const record = await getPatientRecord(id);
  if (!record) notFound();

  const supabase = await createClient();
  const logged = await supabase.rpc("log_record_view", { _patient: record.id, _entity: "patient_profiles" });
  if (logged.error) throw new Error("Could not write to the activity log.");

  const letter = await getLetter(record.id, letterId);
  if (!letter) notFound();
  const filing = letter.status === "signed" ? await getLetterFiling(letter.id) : null;
  const canWrite = user.roles.includes("doctor");
  const mayShare = letter.status === "signed" && !filing && user.roles.some((r) => r === "doctor" || r === "pa");
  const unreleased = mayShare ? await hasUnreleasedReport(record.id) : false;
  const held = unreleased && (writesAboutResults(letter.content) || !canWrite);
  const editing = canWrite && letter.status === "draft" && letter.authorId === (await getMyStaffId(user.id));
  const mayGp = letter.status === "signed" && user.roles.some((r) => r === "doctor" || r === "pa");
  const gpSending = mayGp ? await getGpSending(record.id, letter.id) : null;

  return (
    <>
      <Link href={`/clinic/patients/${record.id}/letters`} className="type-small mb-4 inline-flex items-center gap-1.5 text-content-muted no-underline">
        <ArrowLeft className="size-4" aria-hidden />
        All letters
      </Link>
      <PageHeader
        eyebrow={`${record.clinicRef} · ${letter.signedAt ? `Signed ${formatDate(letter.signedAt)}, final` : "Draft"}`}
        title={`${record.name} `}
        accent="letter"
        description={letter.title}
      />

      {letter.note ? (
        <details className="mb-6 border border-surface-border bg-surface-raised px-4 py-3">
          <summary className="type-body cursor-pointer">Written from the note: {letter.note.title}</summary>
          <p className="type-body mt-3 whitespace-pre-wrap">{letter.note.body}</p>
        </details>
      ) : null}

      {editing ? (
        <Card>
          <CardHeader>
            <CardTitle>Edit the letter</CardTitle>
          </CardHeader>
          <CardContent>
            <LetterEditor patientId={record.id} letterId={letter.id} title={letter.title} letterDate={letter.letterDate} content={letter.content} canDraft={Boolean(letter.note) && isLetterDraftingOn()} />
          </CardContent>
        </Card>
      ) : (
        <>
          {letter.status === "signed" ? (
            <div className="mb-6 flex flex-wrap items-start gap-4">
              <Button asChild variant="outline">
                <a href={`/clinic/patients/${record.id}/letters/${letter.id}/pdf`} target="_blank" rel="noopener noreferrer">
                  Open the PDF
                </a>
              </Button>
              {filing ? (
                <p className="type-body text-content-muted">
                  {filing.shared && filing.sharedAt ? `Shared with the patient on ${formatDate(filing.sharedAt)}.` : "In their documents, not shared."} Change this under documents on their record.
                </p>
              ) : held ? (
                <p className="type-body max-w-xl text-content-muted">
                  {writesAboutResults(letter.content)
                    ? "This letter writes about results, and a report for this patient is not released yet. It can be shared once it is."
                    : "A report for this patient is not released yet, so a doctor shares this letter."}
                </p>
              ) : mayShare ? (
                <ShareLetterForm patientId={record.id} letterId={letter.id} unreleased={unreleased} />
              ) : null}
            </div>
          ) : null}
          {gpSending ? (
            <div className="mb-6 flex flex-col gap-2 rounded-card border border-surface-border bg-surface-raised px-4 py-3">
              <h2 className="type-eyebrow text-content-muted">Their GP</h2>
              {gpSending.sendings.map((s, i) => (
                <p key={`${s.at}-${i}`} className="type-small text-content">
                  {s.outcome === "sent" ? "Sent" : s.outcome === "failed" ? "Could not be sent" : "Being sent"} to {s.to} on {formatDate(s.at)}.
                </p>
              ))}
              {gpSending.gp ? (
                gpSending.sendings.some((s) => s.outcome !== "failed" && s.email.toLowerCase() === gpSending.gpEmail?.toLowerCase()) ? null : <SendToGpForm patientId={record.id} letterId={letter.id} gp={gpSending.gp} />
              ) : (
                <p className="type-small text-content-muted">To send letters to their GP, a PA adds the GP&apos;s email and the patient&apos;s agreement under their contact details.</p>
              )}
            </div>
          ) : null}
          <LetterView letter={letter} patientName={record.name} />
        </>
      )}
    </>
  );
}
