import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";

import { PatientConversation } from "@/components/patient-messages/conversation";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { getPatientForMessages, getPatientMessages } from "@/lib/data/patient-messages";
import { unlinkPatientContact } from "@/lib/patient-messages/actions";
import { whatsappAllowed } from "@/lib/patient-messages/sync";
import { isGhlConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Patient messages · The Schoeman Clinic" };

/** One patient's emails and WhatsApps with the clinic, and the box to reply in. */
export default async function PatientConversationPage({ params }: { params: Promise<{ patientId: string }> }) {
  const { patientId } = await params;
  if (!z.uuid().safeParse(patientId).success) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.isStaff) redirect("/clinic");

  const patient = await getPatientForMessages(patientId);
  if (!patient) notFound();
  const [messages, mayWhatsApp] = await Promise.all([getPatientMessages(patientId), whatsappAllowed(patientId)]);
  const canSend = isGhlConfigured() && !patient.archived;
  const managesLinks = user.roles.some((r) => r === "pa" || r === "admin");

  return (
    <div className="flex h-[calc(100dvh-var(--spacing-topbar)-6.5rem)] min-h-[32rem] flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/clinic/patient-messages" prefetch={false} className="type-small mb-1 inline-flex items-center gap-1">
            <ChevronLeft aria-hidden className="size-4" />
            Patient messages
          </Link>
          <h1 className="type-section-title">{patient.name}</h1>
          <p className="type-small mt-1 text-content-muted">
            {patient.clinicRef}
            {patient.email ? ` · ${patient.email}` : ""}
            {patient.phone ? ` · ${patient.phone}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {managesLinks && messages.length > 0 ? (
            <form action={unlinkPatientContact}>
              <input type="hidden" name="patient" value={patient.id} />
              <Button type="submit" size="sm" variant="ghost">
                Unlink GoHighLevel contact
              </Button>
            </form>
          ) : null}
          <Button asChild size="sm" variant="outline">
            <Link href={`/clinic/patients/${patient.id}`}>Open record</Link>
          </Button>
        </div>
      </header>
      {!isGhlConfigured() ? <p className="type-small text-content-muted">GoHighLevel is not connected yet, so messages cannot be fetched or sent from here.</p> : null}
      <PatientConversation target={{ kind: "patient", id: patient.id }} initialMessages={messages} canSend={canSend} hasEmail={Boolean(patient.email)} hasPhone={Boolean(patient.phone)} mayWhatsApp={mayWhatsApp} canAddToNotes={user.roles.some((r) => r === "doctor" || r === "nurse" || r === "health_coach")} />
    </div>
  );
}
