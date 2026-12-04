import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import { PatientConversation } from "@/components/patient-messages/conversation";
import { LinkSender } from "@/components/patient-messages/link-sender";
import { Button, buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { getContactMessages } from "@/lib/data/patient-messages";
import { isGhlConfigured } from "@/lib/env";
import { getContact } from "@/lib/ghl/client";
import { dismissUnmatchedSender } from "@/lib/patient-messages/actions";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Patient messages · The Schoeman Clinic" };

/**
 * The conversation with a GoHighLevel contact who is not linked to a patient (a lead, say), for PAs
 * and admins: read and reply here, and link them to their patient record if they are one.
 */
export default async function ContactConversationPage({ params }: { params: Promise<{ contactId: string }> }) {
  const { contactId } = await params;
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(contactId)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.roles.some((r) => r === "pa" || r === "admin")) redirect("/clinic/patient-messages");

  // A contact who has become a patient has their conversation on the record.
  const { data: patient } = await createAdminClient().from("patient_profiles").select("id").eq("ghl_contact_id", contactId).maybeSingle();
  if (patient) redirect(`/clinic/patient-messages/${patient.id}`);

  const [{ label, messages }, contact] = await Promise.all([
    getContactMessages(contactId),
    isGhlConfigured() ? getContact(contactId).catch(() => null) : Promise.resolve(null),
  ]);
  if (messages.length === 0 && !contact) notFound();
  const name = contact?.name || label || "Unknown contact";

  return (
    <div className="flex h-[calc(100dvh-var(--spacing-topbar)-6.5rem)] min-h-[32rem] flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/clinic/patient-messages" prefetch={false} className="type-small mb-1 inline-flex items-center gap-1">
            <ChevronLeft aria-hidden className="size-4" />
            Patient messages
          </Link>
          <h1 className="type-section-title">{name}</h1>
          <p className="type-small mt-1 text-content-muted">
            Not linked to a patient
            {contact?.email ? ` · ${contact.email}` : ""}
            {contact?.phone ? ` · ${contact.phone}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <details className="group relative">
            <summary className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
              Link to a patient
            </summary>
            <div className="absolute right-0 z-10 mt-2 w-[min(28rem,90vw)] rounded-card border border-surface-border bg-surface-raised p-4">
              <LinkSender contactId={contactId} />
            </div>
          </details>
          <form action={dismissUnmatchedSender}>
            <input type="hidden" name="contact" value={contactId} />
            <input type="hidden" name="back" value="inbox" />
            <Button type="submit" size="sm" variant="ghost">
              Dismiss
            </Button>
          </form>
        </div>
      </header>
      {!isGhlConfigured() ? <p className="type-small text-content-muted">GoHighLevel is not connected yet, so messages cannot be fetched or sent from here.</p> : null}
      <PatientConversation
        target={{ kind: "contact", id: contactId }}
        initialMessages={messages}
        canSend={isGhlConfigured()}
        hasEmail={contact ? Boolean(contact.email) : true}
        hasPhone={contact ? Boolean(contact.phone) : true}
        mayWhatsApp
      />
    </div>
  );
}
