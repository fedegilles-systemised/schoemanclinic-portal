import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { redirect } from "next/navigation";

import { LateFeeForms } from "@/components/cards/forms";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { listLateChanges, type LateChange } from "@/lib/data/cards";
import { isCardSavingOn } from "@/lib/env";
import { formatDate, formatMoney, formatTime } from "@/lib/format";

export const metadata: Metadata = { title: "Late cancellations · Clinic Hub" };

const KIND: Record<LateChange["kind"], string> = { cancelled: "Cancelled late", moved: "Moved late", missed: "Did not attend" };
const DECISION = { charged: "Charged", waived: "Waived", withdrawn: "Withdrawn" } as const;

/** Late cancellations, late moves and missed appointments. Nothing is charged until an admin says so. */
export default async function LateFeesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.roles.some((r) => r === "pa" || r === "admin")) redirect("/clinic");
  const changes = await listLateChanges();
  const open = changes.filter((c) => c.decision === null);
  const decided = changes.filter((c) => c.decision !== null).slice(0, 50);
  const on = isCardSavingOn();

  const row = (c: LateChange) => (
    <span>
      <Link href={`/clinic/patients/${c.patientId}`} className="text-content underline underline-offset-4">
        {c.patientName}
      </Link>
      <span className="type-small block text-content-muted">
        {KIND[c.kind]}: appointment on {formatDate(c.originalStart)} at {formatTime(c.originalStart)}. Recorded {formatDate(c.changedAt)} at {formatTime(c.changedAt)}{c.changedByName ? ` by ${c.changedByName}` : ""}. Fee {formatMoney(c.feePence)}.
      </span>
    </span>
  );

  return (
    <>
      <Link href="/clinic/booking" prefetch={false} className="type-small mb-3 inline-flex items-center gap-1">
        <ChevronLeft aria-hidden className="size-4" />
        Booking settings
      </Link>
      <PageHeader
        eyebrow="Booking settings"
        title="Late "
        accent="cancellations"
        description="Less than 48 hours' notice, not counting weekends and bank holidays, or not attended. Nothing is charged until an admin decides. Waive any the clinic asked for."
      />
      {!on ? (
        <div className="mb-6">
          <Alert variant="warning">
            <AlertDescription>Card payments for this fee are not switched on yet, so nothing can be charged from here.</AlertDescription>
          </Alert>
        </div>
      ) : null}
      <section aria-labelledby="open" className="mb-12 flex flex-col gap-4">
        <SectionHeader id="open" title="To " accent="decide" />
        {open.length === 0 ? (
          <EmptyState>Nothing is waiting.</EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-surface-border border border-surface-border bg-surface-raised">
            {open.map((c) => (
              <li key={c.id} className="flex flex-wrap items-start justify-between gap-4 px-4 py-3">
                {row(c)}
                <div className="flex flex-col gap-1">
                  {!c.hasCard && !c.started ? <span className="type-small text-content-muted">No card saved.</span> : null}
                  {user.isAdmin ? <LateFeeForms changeId={c.id} amount={formatMoney(c.feePence)} canCharge={on && (c.hasCard || c.started)} started={c.started} label={`${c.patientName}, ${formatDate(c.originalStart)}`} /> : <span className="type-small text-content-muted">An admin decides.</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {decided.length > 0 ? (
        <section aria-labelledby="decided" className="flex flex-col gap-4">
          <SectionHeader id="decided" title="Recently " accent="decided" />
          <ul className="flex flex-col divide-y divide-surface-border border border-surface-border bg-surface-raised">
            {decided.map((c) => (
              <li key={c.id} className="flex flex-wrap items-start justify-between gap-4 px-4 py-3">
                {row(c)}
                <span className="type-small text-content-muted">
                  {c.decision ? DECISION[c.decision] : ""}
                  {c.decisionNote ? `: ${c.decisionNote}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
