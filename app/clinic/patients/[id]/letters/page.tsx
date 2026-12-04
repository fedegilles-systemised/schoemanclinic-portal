import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { z } from "zod";

import { NewLetterForm } from "@/components/letters/letter-forms";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { listLetters, listNoteChoices } from "@/lib/data/letters";
import { getMyStaffId, getPatientRecord } from "@/lib/data/patient-record";
import { getPatientReports } from "@/lib/data/results";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Letters · The Schoeman Clinic" };

export default async function PatientLettersPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ appointment?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.isStaff) redirect("/clinic");
  const record = await getPatientRecord(id);
  if (!record) notFound();

  // Opening part of a patient's record is written to the activity log; without it nothing is shown.
  const supabase = await createClient();
  const logged = await supabase.rpc("log_record_view", { _patient: record.id, _entity: "patient_profiles" });
  if (logged.error) throw new Error("Could not write to the activity log.");

  const canWrite = user.roles.includes("doctor") && Boolean(await getMyStaffId(user.id));
  // From the follow-up list: the letter belongs to that appointment, if it is this patient's.
  const appointmentId = z.uuid().safeParse(query.appointment).success ? query.appointment! : null;
  const appointment = canWrite && appointmentId
    ? (await supabase.from("appointments").select("id, starts_at, type").eq("id", appointmentId).eq("patient_id", record.id).maybeSingle()).data
    : null;
  const [letters, notes, reports] = await Promise.all([
    listLetters(record.id),
    canWrite ? listNoteChoices(record.id) : Promise.resolve([]),
    canWrite ? getPatientReports(record.id) : Promise.resolve([]),
  ]);

  return (
    <>
      <Link href={`/clinic/patients/${record.id}`} className="type-small mb-4 inline-flex items-center gap-1.5 text-content-muted no-underline">
        <ArrowLeft className="size-4" aria-hidden />
        Back to the record
      </Link>
      <PageHeader eyebrow={record.clinicRef} title={`${record.name} `} accent="letters" description="Letters written and signed by doctors. A signed letter is final. A signed letter reaches the patient only when a doctor or PA shares it." />

      {canWrite ? (
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>New consultation letter</CardTitle>
          </CardHeader>
          <CardContent>
            {appointment ? (
              <p className="type-small mb-4 text-content-muted">
                For the {appointment.type} on {formatDate(appointment.starts_at)}. Signing it ticks the letter on the follow-up list.
              </p>
            ) : null}
            <NewLetterForm
              patientId={record.id}
              appointmentId={appointment?.id ?? null}
              notes={notes}
              reports={reports.map((r) => ({ id: r.id, label: `${r.sampleDate ? formatDate(r.sampleDate) : "No sample date"} · ${r.labName ?? "Lab results"}` }))}
            />
          </CardContent>
        </Card>
      ) : null}

      {letters.length === 0 ? (
        <EmptyState>No letters yet.</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-border border border-surface-border">
          {letters.map((letter) => (
            <li key={letter.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <Link href={`/clinic/patients/${record.id}/letters/${letter.id}`} className="text-content underline underline-offset-2">
                {formatDate(letter.letterDate)} · {letter.title}
              </Link>
              <span className="flex items-center gap-2">
                <span className="type-small text-content-muted">{letter.authorName}</span>
                {letter.status === "signed" ? (
                  <Badge variant="neutral">
                    <Lock className="size-3" aria-hidden /> Signed, final
                  </Badge>
                ) : (
                  <Badge variant="outline">Draft</Badge>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
