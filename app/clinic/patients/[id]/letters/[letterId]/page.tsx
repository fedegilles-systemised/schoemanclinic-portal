import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";

import { LetterEditor } from "@/components/letters/letter-forms";
import { LetterView } from "@/components/letters/letter-view";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getLetter } from "@/lib/data/letters";
import { getMyStaffId, getPatientRecord } from "@/lib/data/patient-record";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Letter · The Schoeman Clinic" };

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
  const canWrite = user.roles.includes("doctor");
  const editing = canWrite && letter.status === "draft" && letter.authorId === (await getMyStaffId(user.id));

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
            <LetterEditor patientId={record.id} letterId={letter.id} title={letter.title} letterDate={letter.letterDate} content={letter.content} />
          </CardContent>
        </Card>
      ) : (
        <LetterView letter={letter} patientName={record.name} />
      )}
    </>
  );
}
