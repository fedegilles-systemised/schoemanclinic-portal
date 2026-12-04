import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Mail, MessageCircle } from "lucide-react";

import { InboxRefresher } from "@/components/patient-messages/inbox-refresher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getPatientInbox, getUnmatchedSenders } from "@/lib/data/patient-messages";
import { isGhlConfigured } from "@/lib/env";
import { formatDate, formatTime, londonDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Patient messages · The Schoeman Clinic" };

/** Every patient's emails and WhatsApps with the clinic, newest conversation first. */
export default async function PatientMessagesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.isStaff) redirect("/clinic");
  const seesUnmatched = user.roles.some((r) => r === "pa" || r === "admin");
  const [inbox, unmatched] = await Promise.all([getPatientInbox(), seesUnmatched ? getUnmatchedSenders() : Promise.resolve([])]);
  const today = londonDate();

  return (
    <>
      <InboxRefresher />
      <PageHeader eyebrow="Patients" title="Patient messages" description="Emails and WhatsApps with patients, kept in step with GoHighLevel.">
        {seesUnmatched ? (
          <Button asChild variant="outline" size="sm">
            <Link href="/clinic/patient-messages/unmatched">
              Unmatched
              {unmatched.length > 0 ? <Badge className="ml-1">{unmatched.length}</Badge> : null}
            </Link>
          </Button>
        ) : null}
      </PageHeader>
      {!isGhlConfigured() ? <p className="type-small mb-4 text-content-muted">GoHighLevel is not connected yet, so nothing is fetched or sent.</p> : null}
      {inbox.length === 0 ? (
        <EmptyState>No patient messages yet. They appear here as patients reply, and when you open a patient&apos;s messages.</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-border overflow-hidden rounded-card border border-surface-border bg-surface-raised">
          {inbox.map((row) => {
            const Icon = row.lastChannel === "email" ? Mail : MessageCircle;
            return (
              <li key={row.patientId}>
                <Link
                  href={`/clinic/patient-messages/${row.patientId}`}
                  prefetch={false}
                  className="flex items-center gap-4 px-5 py-4 text-content no-underline transition-colors duration-150 ease-out hover:bg-surface-sunken"
                >
                  <Icon aria-label={row.lastChannel === "email" ? "Email" : "WhatsApp"} className="size-5 shrink-0 text-content-muted" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className={cn("type-value", row.unread > 0 && "font-semibold")}>{row.patientName}</span>
                      <span className="type-small text-content-muted">{row.clinicRef}</span>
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
