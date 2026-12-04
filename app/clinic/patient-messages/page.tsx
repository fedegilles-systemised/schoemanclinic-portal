import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CHANNEL_ICONS } from "@/components/patient-messages/channel-icons";
import { ImportGhl } from "@/components/patient-messages/import-ghl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getPatientInbox, getUnmatchedSenders } from "@/lib/data/patient-messages";
import { isGhlConfigured } from "@/lib/env";
import { formatDate, formatTime, londonDate } from "@/lib/format";
import { CHANNEL_LABELS } from "@/lib/patient-messages/channels";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Patient messages · The Schoeman Clinic" };

// The import runs here, a few conversations a step, each step up to a minute.
export const maxDuration = 60;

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
      <PageHeader eyebrow="Patients" title="Patient messages" description="Every conversation with patients in GoHighLevel, on every channel, kept in step both ways. Reply here by email or WhatsApp; other channels are answered in GoHighLevel.">
        {seesUnmatched ? (
          <Button asChild variant="outline" size="sm">
            <Link href="/clinic/patient-messages/unmatched">
              Other contacts
              {unmatched.length > 0 ? <Badge className="ml-1">{unmatched.length}</Badge> : null}
            </Link>
          </Button>
        ) : null}
      </PageHeader>
      {!isGhlConfigured() ? <p className="type-small mb-4 text-content-muted">GoHighLevel is not connected yet, so nothing is fetched or sent.</p> : null}
      {user.isAdmin && isGhlConfigured() ? (
        <Card className="mb-6">
          <CardTitle>Import from GoHighLevel</CardTitle>
          <ImportGhl />
        </Card>
      ) : null}
      {inbox.length === 0 ? (
        <EmptyState>No patient messages yet. They appear here as patients reply, and when you open a patient&apos;s messages.</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-border overflow-hidden rounded-card border border-surface-border bg-surface-raised">
          {inbox.map((row) => {
            const Icon = CHANNEL_ICONS[row.lastChannel];
            return (
              <li key={row.patientId}>
                <Link
                  href={`/clinic/patient-messages/${row.patientId}`}
                  prefetch={false}
                  className="flex items-center gap-4 px-5 py-4 text-content no-underline transition-colors duration-150 ease-out hover:bg-surface-sunken"
                >
                  <Icon aria-hidden className="size-5 shrink-0 text-content-muted" />
                  <span className="sr-only">{CHANNEL_LABELS[row.lastChannel]}: </span>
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
