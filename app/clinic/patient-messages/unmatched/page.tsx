import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, Mail, MessageCircle } from "lucide-react";

import { LinkSender } from "@/components/patient-messages/link-sender";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getUnmatchedSenders } from "@/lib/data/patient-messages";
import { formatDate, formatTime } from "@/lib/format";
import { dismissUnmatchedSender } from "@/lib/patient-messages/actions";

export const metadata: Metadata = { title: "Unmatched messages · The Schoeman Clinic" };

/** Replies from people who are not patients yet. PAs and admins link each sender to a patient or dismiss them. */
export default async function UnmatchedMessagesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.roles.some((r) => r === "pa" || r === "admin")) redirect("/clinic/patient-messages");
  const senders = await getUnmatchedSenders();

  return (
    <>
      <Link href="/clinic/patient-messages" prefetch={false} className="type-small mb-3 inline-flex items-center gap-1">
        <ChevronLeft aria-hidden className="size-4" />
        Patient messages
      </Link>
      <PageHeader
        eyebrow="Patient messages"
        title="Unmatched"
        description="Replies from people Clinic Hub cannot match to a patient. Link the sender to their patient record, and their messages, and later ones, join it. Dismissed messages are kept, out of this list."
      />
      {senders.length === 0 ? (
        <EmptyState>Nothing waiting.</EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          {senders.map((sender) => (
            <Card key={sender.contactId}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h2 className="type-card-title">{sender.label}</h2>
                <form action={dismissUnmatchedSender}>
                  <input type="hidden" name="contact" value={sender.contactId} />
                  <Button type="submit" size="sm" variant="ghost">
                    Dismiss
                  </Button>
                </form>
              </div>
              <ul className="flex flex-col gap-2">
                {sender.messages.slice(0, 5).map((m) => {
                  const Icon = m.channel === "email" ? Mail : MessageCircle;
                  return (
                    <li key={m.id} className="rounded-control bg-surface-sunken px-3 py-2">
                      <div className="type-small flex items-center gap-2 text-content-muted">
                        <Icon aria-hidden className="size-3.5" />
                        {m.channel === "email" ? "Email" : "WhatsApp"}, {formatDate(m.sentAt)} at {formatTime(m.sentAt)}
                      </div>
                      {m.subject ? <p className="type-value text-content">{m.subject}</p> : null}
                      <p className="type-body line-clamp-4 break-words whitespace-pre-wrap text-content">{m.body || "(no text)"}</p>
                    </li>
                  );
                })}
              </ul>
              <LinkSender contactId={sender.contactId} />
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
