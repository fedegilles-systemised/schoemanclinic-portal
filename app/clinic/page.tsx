import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, Clock, MapPin, TriangleAlert, Video } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardActions, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { ResultStatusPill, StatusPill } from "@/components/ui/status-pill";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCurrentUser } from "@/lib/auth/session";
import { getClinicHome, listMissingBloods, type RiskCard } from "@/lib/data/clinic";
import { countOpenLateChanges } from "@/lib/data/cards";
import { getLocations } from "@/lib/data/shell";
import { getFollowUpDay } from "@/lib/data/follow-up";
import { todayInLondon } from "@/lib/calendar/time";
import { isFinished } from "@/lib/follow-up/steps";
import {
  formatDate,
  formatDayDate,
  formatLongDate,
  formatRange,
  formatTime,
  greeting,
  greetingName,
  londonDate,
} from "@/lib/format";
import { resultStatus, valueClass } from "@/lib/results";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard · The Schoeman Clinic" };

const ORDER_LABELS = {
  sent_to_patient: "Awaiting payment",
  paid: "Paid, no sample",
  sample_taken: "Sample taken",
  results_in: "Results in",
  reviewed: "Reviewed",
  cancelled: "Cancelled",
} as const;

function dueLabel(days: number | null): { label: string; overdue: boolean } {
  if (days === null) return { label: "No due date", overdue: false };
  if (days < 0) return { label: `Overdue by ${-days} ${days === -1 ? "day" : "days"}`, overdue: true };
  if (days === 0) return { label: "Due today", overdue: true };
  return { label: `${days} ${days === 1 ? "day" : "days"} left`, overdue: false };
}

function appointmentLabel(startsAt: string): string {
  return londonDate(new Date(startsAt)) === londonDate()
    ? `Today, ${formatTime(startsAt)}`
    : `${formatDayDate(startsAt)}, ${formatTime(startsAt)}`;
}

function Risk({ risk }: { risk: RiskCard }) {
  const due = dueLabel(risk.daysToDue);
  return (
    <Card>
      <div className="flex justify-between gap-2">
        <CardTitle>
          <Link href={`/clinic/patients/${risk.patientId}`} className="text-content underline underline-offset-2">
            {risk.patientName}
          </Link>
        </CardTitle>
        <StatusPill
          tone={due.overdue ? "danger" : "warning"}
          icon={due.overdue ? TriangleAlert : Clock}
          label={due.label}
          className="shrink-0"
        />
      </div>
      <dl className="type-table grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-content-muted">Appointment</dt>
        <dd>{appointmentLabel(risk.startsAt)}</dd>
        <dt className="text-content-muted">Order</dt>
        <dd>
          {risk.orderStatus === "sample_taken" && risk.sampleTakenAt
            ? `Sample taken ${formatDate(risk.sampleTakenAt)}`
            : ORDER_LABELS[risk.orderStatus]}
        </dd>
      </dl>
      <CardActions>
        <Button asChild variant="outline-bronze" size="sm">
          <Link href={`/clinic/patients/${risk.patientId}#bloods`}>Open the order</Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link href={`/clinic/diary/${risk.appointmentId}`}>Move appointment</Link>
        </Button>
      </CardActions>
      {process.env.APPOINTMENT_REMINDERS_ENABLED === "true" ? <p className="type-small text-content-muted">The patient is reminded automatically before the appointment.</p> : null}
    </Card>
  );
}

export default async function ClinicHomePage({
  searchParams,
}: {
  searchParams: Promise<{ location?: string }>;
}) {
  const { location } = await searchParams;
  const [user, locations] = await Promise.all([getCurrentUser(), getLocations()]);
  const selected = locations.find((item) => item.id === location) ?? null;
  const [home, missingBloods, lateChanges, today] = await Promise.all([
    getClinicHome(selected?.id ?? null),
    listMissingBloods(),
    user?.isAdmin ? countOpenLateChanges() : Promise.resolve(0),
    getFollowUpDay(todayInLondon()).catch(() => null),
  ]);
  // Only appointments that have started: one later today has nothing to follow up yet.
  const now = new Date().toISOString();
  const started = today?.filter((a) => a.startsAt <= now) ?? null;
  const followUp = started ? { appointments: started.length, outstanding: started.filter((a) => a.steps.some((s) => !isFinished(s.status))).length } : null;

  return (
    <>
      <PageHeader
        eyebrow={`${formatLongDate(new Date())} · ${selected?.name ?? "All locations"}`}
        title={`${greeting()}, `}
        accent={greetingName(user?.fullName ?? "")}
      />

      <div className="grid grid-cols-1 gap-6 phone:grid-cols-2 min-[1100px]:grid-cols-4">
        <StatCard
          href="/clinic/diary"
          label="Today's appointments"
          value={home.todayCount}
          context={
            home.nextToday
              ? `Next at ${formatTime(home.nextToday.startsAt)} · ${home.nextToday.patientName}`
              : "None still to come today"
          }
        />
        <StatCard
          href="/clinic/results#awaiting"
          label="Results to review"
          value={home.toReviewCount}
          urgent={home.toReviewOutOfRange > 0}
          context={`${home.toReviewOutOfRange} with out-of-range values`}
        />
        <StatCard href="/clinic/results#imports" label="Imports waiting" value={home.importsWaiting} context="Uploaded and emailed reports" />
        <StatCard
          href="/clinic/follow-up"
          label="Follow-up to do"
          value={followUp ? followUp.outstanding : "—"}
          context={
            !followUp
              ? "Could not be counted just now"
              : followUp.appointments === 0
                ? "No appointments held yet today"
                : `Of today's ${followUp.appointments} ${followUp.appointments === 1 ? "appointment" : "appointments"} so far`
          }
        />
      </div>

      <section className="mt-12 flex flex-col gap-4">
        <SectionHeader title="Results waiting for " accent="review">
          <span className="flex items-center gap-4">
            <span className="type-small text-content-muted">Reports a doctor has not yet signed off</span>
            <Link href="/clinic/results" className="type-button-label inline-flex items-center gap-1 text-content no-underline">
              Open review queue <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          </span>
        </SectionHeader>
        {home.attention.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Marker</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead>Range</TableHead>
                <TableHead>Change</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Received</TableHead>
                <TableHead>
                  <span className="sr-only">Action</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {home.attention.map((row) => {
                const status = resultStatus(row.flag);
                const numeric = typeof row.value === "number" ? row.value : null;
                const change = numeric !== null && row.previous !== null ? numeric - row.previous : null;
                return (
                  <TableRow key={row.reportId}>
                    <TableCell>
                      <span className="font-medium">{row.patientName}</span>
                      <span className="type-small block text-content-muted">{row.panelName}</span>
                    </TableCell>
                    <TableCell>{row.markerName}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <span className={cn("type-value", valueClass(status))}>{row.value}</span>{" "}
                      <span className="type-small text-content-muted">{row.unit}</span>
                    </TableCell>
                    <TableCell className="type-small text-content-muted tabular-nums">
                      {formatRange(row.refLow, row.refHigh)}
                    </TableCell>
                    <TableCell className="type-small whitespace-nowrap text-content-muted tabular-nums">
                      {change === null ? (
                        "No previous"
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          {change > 0 ? <ArrowUp aria-hidden className="size-3" /> : null}
                          {change < 0 ? <ArrowDown aria-hidden className="size-3" /> : null}
                          {change > 0 ? "+" : ""}
                          {Number(change.toFixed(2))} from {row.previous}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{status ? <ResultStatusPill status={status} /> : null}</TableCell>
                    <TableCell className="type-small whitespace-nowrap text-content-muted">
                      {formatDate(row.receivedAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/clinic/results/${row.reportId}`}>Review</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <EmptyState>Reports waiting for a doctor&apos;s review will appear here.</EmptyState>
        )}
      </section>

      {lateChanges ? (
        <section className="mt-12 flex flex-col gap-4">
          <SectionHeader title="Late cancellations to " accent="decide">
            <Link href="/clinic/late-fees" className="type-button-label inline-flex items-center gap-1 text-content no-underline">
              Open the list
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </SectionHeader>
          <p className="type-body">{lateChanges === 1 ? "One appointment was" : `${lateChanges} appointments were`} cancelled or moved late, or missed. Nothing is charged until you decide.</p>
        </section>
      ) : null}

      {missingBloods.length ? (
        <section className="mt-12 flex flex-col gap-4">
          <SectionHeader title="Bloods still " accent="missing">
            <span className="type-small text-content-muted">Appointments within a week with no blood results in, at all locations</span>
          </SectionHeader>
          <Table>
            <TableBody>
              {missingBloods.map((row) => (
                <TableRow key={row.appointmentId}>
                  <TableCell>
                    <Link href={`/clinic/patients/${row.patientId}`} className="font-medium text-content underline underline-offset-2">
                      {row.patientName}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{appointmentLabel(row.startsAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button asChild variant="ghost">
                      <Link href={`/clinic/diary/${row.appointmentId}`}>Open booking</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      ) : null}

      <section id="diary" className="mt-12 flex flex-col gap-4">
        <SectionHeader title="Today's " accent="diary">
          <span className="type-small flex items-center gap-4 text-content-muted">
            {selected?.name ?? "All locations"}
            <Link href="/clinic/diary" className="type-button-label text-content no-underline">
              Open the full diary
            </Link>
          </span>
        </SectionHeader>
        {home.diary.length ? (
          <Table>
            <TableBody>
              {home.diary.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="w-18 font-semibold tabular-nums">{formatTime(row.startsAt)}</TableCell>
                  <TableCell>
                    <Link href={`/clinic/patients/${row.patientId}`} className="font-medium text-content underline underline-offset-2">
                      {row.patientName}
                    </Link>
                    <span className="type-small block text-content-muted">{row.clinicRef}</span>
                  </TableCell>
                  <TableCell>
                    <StatusPill
                      tone={row.type === "Initial assessment" ? "dark" : "neutral"}
                      icon={Clock}
                      label={row.type}
                    />
                  </TableCell>
                  <TableCell className="type-small whitespace-nowrap text-content-muted">{row.durationMin} min</TableCell>
                  <TableCell className="type-small whitespace-nowrap text-content-muted">
                    <span className="inline-flex items-center gap-1.5">
                      {row.locationKind === "video" ? (
                        <Video aria-hidden className="size-3.5" />
                      ) : (
                        <MapPin aria-hidden className="size-3.5" />
                      )}
                      {row.locationName}
                    </span>
                  </TableCell>
                  <TableCell>
                    {row.flag === "bloods_missing" ? (
                      <StatusPill tone="danger" icon={TriangleAlert} label="Bloods missing" />
                    ) : row.flag === "result_to_review" ? (
                      <StatusPill tone="warning" icon={Clock} label="Result to review" />
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild variant="ghost">
                      <Link href={`/clinic/patients/${row.patientId}`}>Open record</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState>Appointments at this location today will appear here.</EmptyState>
        )}
      </section>

      <section className="mt-12 flex flex-col gap-4">
        <SectionHeader title="Tests " accent="at risk">
          <span className="type-small text-content-muted">
            Appointments in the next 14 days where the patient&apos;s ordered tests are not done yet
          </span>
        </SectionHeader>
        {home.risks.length ? (
          <div className="grid gap-6 shell:grid-cols-3">
            {home.risks.map((risk) => (
              <Risk key={risk.appointmentId} risk={risk} />
            ))}
          </div>
        ) : (
          <EmptyState>Appointments where ordered tests are still missing will appear here.</EmptyState>
        )}
      </section>
    </>
  );
}
