import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import { PatientConversation } from "@/components/patient-messages/conversation";
import { LinkSender } from "@/components/patient-messages/link-sender";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { getCurrentUser } from "@/lib/auth/session";
import { getContactMessages } from "@/lib/data/patient-messages";
import { isGhlConfigured } from "@/lib/env";
import { getContact } from "@/lib/ghl/client";
import { dismissUnmatchedSender, restoreDismissedSender } from "@/lib/patient-messages/actions";
import { createClient } from "@/lib/supabase/server";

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

  // A contact who has become a patient has their conversation on the record (read through the person's session).
  const supabase = await createClient();
  const { data: patient } = await supabase.from("patient_profiles").select("id").eq("ghl_contact_id", contactId).maybeSingle();
  if (patient) redirect(`/clinic/patient-messages/${patient.id}`);

  const [{ label, dismissed, messages }, contact] = await Promise.all([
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
            {dismissed ? "Dismissed" : "Not linked to a patient"}
            {contact?.email ? ` · ${contact.email}` : ""}
            {contact?.phone ? ` · ${contact.phone}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          {dismissed ? (
            <form action={restoreDismissedSender}>
              <input type="hidden" name="contact" value={contactId} />
              <Button type="submit" size="sm" variant="outline">
                Restore
              </Button>
            </form>
          ) : (
            <form action={dismissUnmatchedSender}>
              <input type="hidden" name="contact" value={contactId} />
              <input type="hidden" name="back" value="inbox" />
              <ConfirmButton
                size="sm"
                variant="ghost"
                confirmTitle="Dismiss this contact?"
                confirmText="Their conversation leaves the inbox, and new messages from them stay out of it. You can restore them from Dismissed contacts."
                confirmLabel="Dismiss"
                confirmVariant="destructive"
              >
                Dismiss
              </ConfirmButton>
            </form>
          )}
        </div>
      </header>
      <details className="rounded-card border border-surface-border bg-surface-raised">
        <summary className="type-value cursor-pointer px-4 py-3 text-content">Link to a patient record</summary>
        <div className="border-t border-surface-border p-4">
          <LinkSender contactId={contactId} />
        </div>
      </details>
      {!isGhlConfigured() ? <p className="type-small text-content-muted">GoHighLevel is not connected yet, so messages cannot be fetched or sent from here.</p> : null}
      <PatientConversation
        target={{ kind: "contact", id: contactId }}
        initialMessages={messages}
        canSend={isGhlConfigured()}
        hasEmail={contact ? Boolean(contact.email) : true}
        hasPhone={contact ? Boolean(contact.phone) : true}
        mayWhatsApp={messages.some((m) => m.channel === "whatsapp" && m.direction === "inbound")}
      />
    </div>
  );
}
