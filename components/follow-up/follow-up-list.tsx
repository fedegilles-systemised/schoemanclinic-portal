"use client";

import * as React from "react";
import Link from "next/link";
import { Check, ChevronDown, Circle, CircleDashed, FileText, Minus, Search, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusPill } from "@/components/ui/status-pill";
import type { FollowUpAppointment, FollowUpStep } from "@/lib/data/follow-up";
import { londonParts } from "@/lib/calendar/time";
import { formatDate } from "@/lib/format";
import { suggestFollowUp, type Suggestion } from "@/lib/ai/actions";
import { saveFollowUpStep } from "@/lib/follow-up/actions";
import { FOLLOW_UP_LABELS, FOLLOW_UP_STATUSES, isFinished, NOTE_MAX, STATUS_LABELS, type FollowUpKind, type FollowUpStatus } from "@/lib/follow-up/steps";
import { cn } from "@/lib/utils";

type Show = "all" | "outstanding" | "complete";

const STATUS_ICON = { not_started: Circle, in_progress: CircleDashed, done: Check, not_needed: Minus } as const;

function overall(steps: FollowUpStep[]): { label: string; tone: "neutral" | "warning" | "success"; icon: typeof Circle } {
  if (steps.every((s) => isFinished(s.status))) return { label: "Complete", tone: "success", icon: Check };
  if (steps.some((s) => s.status !== "not_started")) return { label: "In progress", tone: "warning", icon: CircleDashed };
  return { label: "Not started", tone: "neutral", icon: Circle };
}

/** One day's appointments and what is left to do after each, as the clinic's tracker did. */
export function FollowUpList({
  appointments,
  clinicianNames,
  myStaffId,
  showDate = false,
  canSuggest = false,
}: {
  /** The assistant is on: offer suggestions from the consultation note. */
  canSuggest?: boolean;
  /** Several days at once: each row says its date as well as its time. */
  showDate?: boolean;
  appointments: FollowUpAppointment[];
  clinicianNames: Record<string, string>;
  myStaffId: string | null;
}) {
  const [rows, setRows] = React.useState(appointments);
  const [seen, setSeen] = React.useState(appointments);
  if (seen !== appointments) {
    // A new day or a refresh from the server: start from what the server sent.
    setSeen(appointments);
    setRows(appointments);
  }
  const hasOwn = myStaffId !== null && appointments.some((a) => a.clinicianId === myStaffId);
  const [mine, setMine] = React.useState(hasOwn);
  const [show, setShow] = React.useState<Show>("all");
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState<string | null>(null);

  const scoped = rows.filter((a) => !mine || a.clinicianId === myStaffId);
  const stepsAll = scoped.flatMap((a) => a.steps);
  const outstanding = stepsAll.filter((s) => !isFinished(s.status)).length;
  const finished = stepsAll.length - outstanding;
  const needle = query.trim().toLowerCase();
  const visible = scoped.filter((a) => {
    const complete = a.steps.every((s) => isFinished(s.status));
    if (show === "outstanding" && complete) return false;
    if (show === "complete" && !complete) return false;
    return !needle || a.patientName.toLowerCase().includes(needle) || a.clinicRef.toLowerCase().includes(needle);
  });

  const update = (appointmentId: string, kind: FollowUpKind, change: Partial<FollowUpStep>) =>
    setRows((current) =>
      current.map((a) => (a.id === appointmentId ? { ...a, steps: a.steps.map((s) => (s.kind === kind ? { ...s, ...change } : s)) } : a)),
    );

  return (
    <div className="flex flex-col gap-4">
      <dl className="flex flex-wrap gap-x-6 gap-y-2 border border-surface-border bg-surface-raised px-4 py-3">
        <div className="flex items-baseline gap-2">
          <dt className="type-small text-content-muted">Patients</dt>
          <dd className="type-value tabular-nums">{scoped.length}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="type-small text-content-muted">Outstanding</dt>
          <dd className="type-value tabular-nums">{outstanding}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="type-small text-content-muted">Finished</dt>
          <dd className="type-value tabular-nums">
            {finished} of {stepsAll.length}
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center gap-3">
        {myStaffId ? (
          <Select aria-label="Whose patients" value={mine ? "mine" : "all"} onChange={(e) => setMine(e.target.value === "mine")} className="w-auto">
            <option value="mine">My patients</option>
            <option value="all">Everyone&apos;s patients</option>
          </Select>
        ) : null}
        <div className="relative min-w-56 flex-1">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-content-muted" />
          <Input type="search" aria-label="Search patients" placeholder="Search patients" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
        </div>
        <div role="group" aria-label="Show" className="flex gap-1">
          {(["all", "outstanding", "complete"] as const).map((s) => (
            <Button key={s} type="button" size="sm" variant={show === s ? "primary" : "outline"} aria-pressed={show === s} onClick={() => setShow(s)}>
              {s === "all" ? "All" : s === "outstanding" ? "Outstanding" : "Complete"}
            </Button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState>{scoped.length === 0 ? (showDate ? (mine ? "Nothing left to do for your patients." : "Nothing left to do. Every step is done.") : mine ? "None of your patients were seen this day." : "No appointments this day.") : "Nothing matches."}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((a) => {
            const state = overall(a.steps);
            const expanded = open === a.id;
            return (
              <li key={a.id} className="border border-surface-border bg-surface-raised">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`follow-up-${a.id}`}
                  onClick={() => setOpen(expanded ? null : a.id)}
                  className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-left hover:bg-surface-sunken"
                >
                  <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-content-muted transition-transform duration-150", expanded && "rotate-180")} />
                  <span className={cn("type-value tabular-nums", showDate ? "w-36" : "w-12")}>
                    {showDate ? `${formatDate(a.startsAt)}, ` : ""}
                    {londonParts(a.startsAt).time}
                  </span>
                  <span className="min-w-40 flex-1">
                    <span className="type-value block text-content">{a.patientName}</span>
                    <span className="type-small block text-content-muted">
                      {[a.type, a.clinicianId ? clinicianNames[a.clinicianId] : null].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="sr-only">{`${a.steps.filter((s) => isFinished(s.status)).length} of ${a.steps.length} steps finished.`}</span>
                  <span className="flex items-center gap-1" aria-hidden>
                    {a.steps.map((s) => {
                      const Icon = STATUS_ICON[s.status];
                      return (
                        <span
                          key={s.kind}
                          title={`${FOLLOW_UP_LABELS[s.kind]}: ${STATUS_LABELS[s.status]}`}
                          className={cn(
                            "flex size-6 items-center justify-center rounded-control border [&_svg]:size-3.5",
                            s.status === "done"
                              ? "border-status-success bg-status-success-bg text-status-success"
                              : s.status === "in_progress"
                                ? "border-status-warning bg-status-warning-bg text-status-warning"
                                : "border-surface-border text-content-muted",
                          )}
                        >
                          <Icon aria-hidden />
                        </span>
                      );
                    })}
                  </span>
                  <StatusPill tone={state.tone} icon={state.icon} label={state.label} />
                </button>

                {expanded ? (
                  <div id={`follow-up-${a.id}`} className="flex flex-col gap-2 border-t border-surface-border px-4 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link href={`/clinic/patients/${a.patientId}`} className="type-small">
                        Open {a.patientName}&apos;s record ({a.clinicRef})
                      </Link>
                      {canSuggest ? <SuggestSteps appointment={a} onApplied={(kind, change) => update(a.id, kind, change)} /> : null}
                    </div>
                    {a.steps.map((step) => (
                      <StepRow key={step.kind} appointment={a} step={step} onChange={(change) => update(a.id, step.kind, change)} />
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function StepRow({ appointment, step, onChange }: { appointment: FollowUpAppointment; step: FollowUpStep; onChange: (change: Partial<FollowUpStep>) => void }) {
  const [note, setNote] = React.useState(step.note);
  // A note changed from outside (an applied suggestion) replaces what is shown, without a remount.
  const [seenNote, setSeenNote] = React.useState(step.note);
  if (seenNote !== step.note) {
    setSeenNote(step.note);
    setNote(step.note);
  }
  const [error, setError] = React.useState<string | null>(null);
  const [saving, startSaving] = React.useTransition();
  const Icon = STATUS_ICON[step.status];

  const save = (status: FollowUpStatus, nextNote: string) => {
    const before = { status: step.status, note: step.note, updatedAt: step.updatedAt };
    onChange({ status, note: nextNote, updatedAt: new Date().toISOString() });
    setError(null);
    startSaving(async () => {
      const result = await saveFollowUpStep({ appointmentId: appointment.id, kind: step.kind, status, note: nextNote });
      if (result.error) {
        onChange(before);
        setNote(before.note);
        setError(result.error);
      }
    });
  };

  const letterHref = appointment.letter
    ? `/clinic/patients/${appointment.patientId}/letters/${appointment.letter.id}`
    : `/clinic/patients/${appointment.patientId}/letters?appointment=${appointment.id}`;

  return (
    <div className="grid gap-2 border border-surface-border px-3 py-3 sm:grid-cols-[12rem_10rem_minmax(0,1fr)] sm:items-center">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-control [&_svg]:size-3.5",
            step.status === "done" ? "bg-status-success-bg text-status-success" : step.status === "in_progress" ? "bg-status-warning-bg text-status-warning" : "bg-surface-sunken text-content-muted",
          )}
        >
          <Icon aria-hidden />
        </span>
        <span className="type-value">{FOLLOW_UP_LABELS[step.kind]}</span>
      </div>
      <Select
        aria-label={`${FOLLOW_UP_LABELS[step.kind]} status`}
        value={step.status}
        disabled={saving}
        onChange={(e) => save(e.target.value as FollowUpStatus, note)}
      >
        {FOLLOW_UP_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </Select>
      <div className="flex min-w-0 flex-col gap-1">
        <Input
          aria-label={`${FOLLOW_UP_LABELS[step.kind]} note`}
          placeholder="Add a note"
          value={note}
          maxLength={NOTE_MAX}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => {
            if (note.trim() !== step.note) save(step.status === "not_started" && note.trim() ? "in_progress" : step.status, note.trim());
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
        {step.kind === "letter" ? (
          <Link href={letterHref} className="type-small inline-flex items-center gap-1">
            <FileText aria-hidden className="size-3.5" />
            {appointment.letter ? (appointment.letter.status === "signed" ? "Open the signed letter" : "Open the draft letter") : "Write the letter"}
          </Link>
        ) : null}
        {error ? (
          <p role="alert" className="type-small text-status-danger">
            {error}
          </p>
        ) : null}
      </div>
      <span className="sr-only" aria-live="polite">
        {saving ? "Saving" : ""}
      </span>
    </div>
  );
}

/** Suggestions from that day's consultation note, which the team applies or ignores. */
function SuggestSteps({ appointment, onApplied }: { appointment: FollowUpAppointment; onApplied: (kind: FollowUpKind, change: Partial<FollowUpStep>) => void }) {
  const [steps, setSteps] = React.useState<Suggestion[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const [applying, startApplying] = React.useTransition();
  const apply = () =>
    startApplying(async () => {
      for (const s of steps ?? []) {
        const result = await saveFollowUpStep({ appointmentId: appointment.id, kind: s.kind, status: s.status, note: s.note });
        if (result.error) {
          setError(result.error);
          return;
        }
        onApplied(s.kind, { status: s.status, note: s.note, updatedAt: new Date().toISOString() });
      }
      setSteps(null);
    });
  return (
    <div className="flex basis-full flex-col gap-2 sm:basis-auto">
      {steps ? null : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          loading={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const result = await suggestFollowUp(appointment.id);
              if (result.error) setError(result.error);
              else if (!result.steps?.length) setError("Nothing to suggest from that note.");
              else setSteps(result.steps);
            })
          }
        >
          <Sparkles aria-hidden />
          Suggest from the note
        </Button>
      )}
      {error ? (
        <p role="alert" className="type-small text-status-danger">
          {error}
        </p>
      ) : null}
      {steps ? (
        <div className="flex flex-col gap-2 rounded-card border border-surface-border bg-surface-sunken p-3" aria-live="polite">
          <p className="type-small text-content-muted">Suggested from the consultation note. Check them, then apply or ignore.</p>
          <ul className="type-small flex flex-col gap-1">
            {steps.map((s) => (
              <li key={s.kind}>
                <span className="type-value">{FOLLOW_UP_LABELS[s.kind]}</span>: {STATUS_LABELS[s.status]}
                {s.note ? `. ${s.note}` : ""}
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Button type="button" size="sm" loading={applying} onClick={apply}>
              Apply
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setSteps(null)}>
              Ignore
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
