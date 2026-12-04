import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getDismissedSenders } from "@/lib/data/patient-messages";
import { formatDate } from "@/lib/format";
import { restoreDismissedSender } from "@/lib/patient-messages/actions";

export const metadata: Metadata = { title: "Dismissed contacts · The Schoeman Clinic" };

/** Contacts a PA or admin dismissed from the inbox (marketing contacts, say), to restore one dismissed by mistake. */
export default async function DismissedContactsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.roles.some((r) => r === "pa" || r === "admin")) redirect("/clinic/patient-messages");
  const dismissed = await getDismissedSenders();

  return (
    <>
      <Link href="/clinic/patient-messages" prefetch={false} className="type-small mb-3 inline-flex items-center gap-1">
        <ChevronLeft aria-hidden className="size-4" />
        Patient messages
      </Link>
      <PageHeader
        eyebrow="Patient messages"
        title="Dismissed contacts"
        description="Contacts taken out of the inbox, such as marketing contacts. Their messages are kept, and new ones stay here too. Restore someone to bring them back."
      />
      {dismissed.length === 0 ? (
        <EmptyState>Nobody has been dismissed.</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-border rounded-card border border-surface-border bg-surface-raised">
          {dismissed.map((d) => (
            <li key={d.contactId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <span className="type-table text-content">
                <Link href={`/clinic/patient-messages/contact/${d.contactId}`} prefetch={false}>{d.label}</Link>
                <span className="type-small ml-2 text-content-muted">last {formatDate(d.lastAt)}</span>
              </span>
              <form action={restoreDismissedSender}>
                <input type="hidden" name="contact" value={d.contactId} />
                <Button type="submit" size="sm" variant="ghost" aria-label={`Restore ${d.label}`}>
                  Restore
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
