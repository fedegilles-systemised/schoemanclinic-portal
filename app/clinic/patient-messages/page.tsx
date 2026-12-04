import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CHANNEL_ICONS } from "@/components/patient-messages/channel-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getContactInbox, getPatientInbox } from "@/lib/data/patient-messages";
import { isGhlConfigured } from "@/lib/env";
import { importProgress } from "@/lib/patient-messages/sync";
import { formatDate, formatTime, londonDate } from "@/lib/format";
import { CHANNEL_LABELS } from "@/lib/patient-messages/channels";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Patient messages · The Schoeman Clinic" };

/** Every conversation the clinic has in GoHighLevel, newest first: patients, and for PAs and admins everyone else too. */
export default async function PatientMessagesPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const onlyUnread = show === "unread";
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.isStaff) redirect("/clinic");
  // PAs and admins also see everyone in GoHighLevel who is not linked to a patient, such as leads.
  const seesContacts = user.roles.some((r) => r === "pa" || r === "admin");
  const [patients, contacts] = await Promise.all([getPatientInbox(), seesContacts ? getContactInbox() : Promise.resolve([])]);
  const all = [
    ...patients.map((r) => ({ key: r.patientId, href: `/clinic/patient-messages/${r.patientId}`, name: r.patientName, detail: r.clinicRef, contact: false, lastAt: r.lastAt, lastChannel: r.lastChannel, lastDirection: r.lastDirection, preview: r.preview, unread: r.unread })),
    ...contacts.map((r) => ({ key: r.contactId, href: `/clinic/patient-messages/contact/${r.contactId}`, name: r.label, detail: null, contact: true, lastAt: r.lastAt, lastChannel: r.lastChannel, lastDirection: r.lastDirection, preview: r.preview, unread: r.unread })),
  ].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  const unreadCount = all.filter((r) => r.unread > 0).length;
  const inbox = onlyUnread ? all.filter((r) => r.unread > 0) : all;
  const progress = user.isAdmin ? await importProgress() : null;
  const today = londonDate();

  return (
    <>
      <PageHeader eyebrow="Inbox" title="Patient messages" description={seesContacts ? "Every conversation in GoHighLevel, patients and other contacts, on every channel, kept in step both ways. Open anyone to read and reply by email or WhatsApp; other channels are answered in GoHighLevel." : "Every conversation with patients in GoHighLevel, on every channel, kept in step both ways. Reply here by email or WhatsApp; other channels are answered in GoHighLevel."}>
        {seesContacts ? (
          <Button asChild variant="ghost" size="sm">
            <Link href="/clinic/patient-messages/unmatched">See dismissed contacts</Link>
          </Button>
        ) : null}
      </PageHeader>
      {!isGhlConfigured() ? <p className="type-small mb-4 text-content-muted">GoHighLevel is not connected yet, so nothing is fetched or sent.</p> : null}
      {user.isAdmin && progress && !progress.finished ? (
        <p className="type-small mb-4 text-content-muted">
          Older GoHighLevel conversations are being brought across in the background
          {progress.reachedMs ? `, back to ${formatDate(new Date(progress.reachedMs).toISOString())} so far` : ""}. This note goes once they are all here.
        </p>
      ) : null}
      <nav aria-label="Show" className="mb-4 flex gap-1">
        <Button asChild size="sm" variant={onlyUnread ? "outline" : "primary"}>
          <Link href="/clinic/patient-messages" aria-current={onlyUnread ? undefined : "page"}>
            All
          </Link>
        </Button>
        <Button asChild size="sm" variant={onlyUnread ? "primary" : "outline"}>
          <Link href="/clinic/patient-messages?show=unread" aria-current={onlyUnread ? "page" : undefined}>
            Unread{unreadCount > 0 ? ` (${unreadCount})` : ""}
          </Link>
        </Button>
      </nav>
      {inbox.length === 0 ? (
        <EmptyState>{onlyUnread ? "Nothing unread. You are up to date." : "No messages yet. They appear here as people reply, and when you open a patient's messages."}</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-border overflow-hidden rounded-card border border-surface-border bg-surface-raised">
          {inbox.map((row) => {
            const Icon = CHANNEL_ICONS[row.lastChannel];
            return (
              <li key={row.key}>
                <Link
                  href={row.href}
                  prefetch={false}
                  className="flex items-center gap-4 px-5 py-4 text-content no-underline transition-colors duration-150 ease-out hover:bg-surface-sunken"
                >
                  <Icon aria-hidden className="size-5 shrink-0 text-content-muted" />
                  <span className="sr-only">{CHANNEL_LABELS[row.lastChannel]}: </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className={cn("type-value", row.unread > 0 && "font-semibold")}>{row.name}</span>
                      {row.detail ? <span className="type-small text-content-muted">{row.detail}</span> : null}
                      {row.contact ? <Badge variant="outline">Contact</Badge> : null}
                    </div>
                    <p className="type-small truncate text-content-muted">
                      {row.lastDirection === "outbound" ? "Clinic: " : ""}
                      {row.preview || "(no text)"}
                    </p>
                  </div>
                  <time dateTime={row.lastAt} className="type-small shrink-0 text-content-muted">
                    {londonDate(new Date(row.lastAt)) === today ? formatTime(row.lastAt) : formatDate(row.lastAt)}
                  </time>
                  {row.unread > 0 ? (
                    <Badge>
                      {row.unread}
                      <span className="sr-only"> unread</span>
                    </Badge>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
