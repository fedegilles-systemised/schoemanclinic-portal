import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import { CHANNEL_ICONS } from "@/components/patient-messages/channel-icons";
import { LinkSender } from "@/components/patient-messages/link-sender";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getDismissedSenders, getUnmatchedSenders } from "@/lib/data/patient-messages";
import { formatDate, formatTime } from "@/lib/format";
import { dismissUnmatchedSender, restoreDismissedSender } from "@/lib/patient-messages/actions";
import { CHANNEL_LABELS } from "@/lib/patient-messages/channels";

export const metadata: Metadata = { title: "Other contacts · The Schoeman Clinic" };

/** Replies from people who are not patients yet. PAs and admins link each sender to a patient or dismiss them. */
export default async function UnmatchedMessagesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.roles.some((r) => r === "pa" || r === "admin")) redirect("/clinic/patient-messages");
  const [senders, dismissed] = await Promise.all([getUnmatchedSenders(), getDismissedSenders()]);

  return (
    <>
      <Link href="/clinic/patient-messages" prefetch={false} className="type-small mb-3 inline-flex items-center gap-1">
        <ChevronLeft aria-hidden className="size-4" />
        Patient messages
      </Link>
      <PageHeader
        eyebrow="Patient messages"
        title="Other contacts"
        description="Conversations in GoHighLevel with people who are not linked to a patient, such as leads. Link someone to their patient record and their messages, and later ones, join it. Dismiss someone, such as a marketing contact, and they stay out of this list; nothing is deleted."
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
                  const Icon = CHANNEL_ICONS[m.channel];
                  return (
                    <li key={m.id} className="rounded-control bg-surface-sunken px-3 py-2">
                      <div className="type-small flex items-center gap-2 text-content-muted">
                        <Icon aria-hidden className="size-3.5" />
                        {CHANNEL_LABELS[m.channel]}, {formatDate(m.sentAt)} at {formatTime(m.sentAt)}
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
      {dismissed.length > 0 ? (
        <details className="mt-8">
          <summary className="type-value cursor-pointer text-content">Dismissed ({dismissed.length})</summary>
          <ul className="mt-3 flex flex-col divide-y divide-surface-border rounded-card border border-surface-border bg-surface-raised">
            {dismissed.map((d) => (
              <li key={d.contactId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span className="type-table text-content">
                  {d.label}
                  <span className="type-small ml-2 text-content-muted">last {formatDate(d.lastAt)}</span>
                </span>
                <form action={restoreDismissedSender}>
                  <input type="hidden" name="contact" value={d.contactId} />
                  <Button type="submit" size="sm" variant="ghost">
                    Restore {d.label}
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
