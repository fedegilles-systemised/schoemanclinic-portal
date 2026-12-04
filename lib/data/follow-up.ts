import "server-only";

import { addDays, londonInstant } from "@/lib/calendar/time";
import { getDiary, type DiaryEntry } from "@/lib/data/diary";
import { FOLLOW_UP_KINDS, type FollowUpKind, type FollowUpStatus } from "@/lib/follow-up/steps";
import { pendingClient } from "@/lib/supabase/pending";


export type FollowUpStep = { kind: FollowUpKind; status: FollowUpStatus; note: string; updatedAt: string | null };
export type FollowUpLetter = { id: string; status: "draft" | "signed" };
export type FollowUpAppointment = DiaryEntry & { steps: FollowUpStep[]; letter: FollowUpLetter | null };

const isKind = (value: string): value is FollowUpKind => (FOLLOW_UP_KINDS as readonly string[]).includes(value);
const isStatus = (value: string): value is FollowUpStatus => ["not_started", "in_progress", "done", "not_needed"].includes(value);

/**
 * One day's appointments with what is left to do after each. Steps nobody has touched yet read as
 * not started. The letter step links the letter started for that appointment or, failing that, one started that day
 * for the patient from their record. Appointments for records the person may not open are left out.
 */
export async function getFollowUpDay(day: string): Promise<FollowUpAppointment[]> {
  return getFollowUpRange(day, addDays(day, 1));
}

/** Appointments still to finish in the last two weeks, oldest first: the steps nobody has closed. */
export async function getFollowUpOutstanding(today: string): Promise<FollowUpAppointment[]> {
  const rows = await getFollowUpRange(addDays(today, -14), addDays(today, 1));
  return rows.filter((a) => a.startsAt < new Date().toISOString() && a.steps.some((s) => s.status !== "done" && s.status !== "not_needed"));
}

/** As getFollowUpDay, for every day from `fromDay` up to (not including) `toDay`, at most six weeks. */
async function getFollowUpRange(fromDay: string, toDay: string): Promise<FollowUpAppointment[]> {
  const from = londonInstant(fromDay, "00:00");
  const to = londonInstant(toDay, "00:00");
  const entries = (await getDiary(from, to)).filter((e) => e.canOpen && e.startsAt >= from && e.status !== "no_show");
  if (entries.length === 0) return [];
  const supabase = await pendingClient();
  const [actions, letters] = await Promise.all([
    supabase
      .from("appointment_actions")
      .select("appointment_id, kind, status, note, updated_at")
      .in(
        "appointment_id",
        entries.map((e) => e.id),
      ),
    // Letters started for one of these appointments, and letters started that day for one of these
    // patients without an appointment (written from the record rather than this list).
    supabase
      .from("letters")
      .select("id, patient_id, status, created_at, appointment_id")
      .in("patient_id", [...new Set(entries.map((e) => e.patientId))])
      .is("archived_at", null)
      .or(
        `appointment_id.in.(${entries.map((e) => e.id).join(",")}),and(appointment_id.is.null,created_at.gte.${from},created_at.lt.${to})`,
      )
      .order("created_at", { ascending: false }),
  ]);
  if (actions.error || letters.error) throw new Error("Could not load the follow-up list.");

  const byAppointment = new Map<string, Map<FollowUpKind, FollowUpStep>>();
  for (const a of actions.data) {
    if (!isKind(a.kind) || !isStatus(a.status)) continue;
    const steps = byAppointment.get(a.appointment_id) ?? new Map<FollowUpKind, FollowUpStep>();
    steps.set(a.kind, { kind: a.kind, status: a.status, note: a.note, updatedAt: a.updated_at });
    byAppointment.set(a.appointment_id, steps);
  }
  const letterFor = new Map<string, FollowUpLetter>();
  const letterForAppointment = new Map<string, FollowUpLetter>();
  for (const l of letters.data) {
    if (l.appointment_id) {
      if (!letterForAppointment.has(l.appointment_id)) letterForAppointment.set(l.appointment_id, { id: l.id, status: l.status });
    } else if (!letterFor.has(l.patient_id)) letterFor.set(l.patient_id, { id: l.id, status: l.status });
  }

  return entries.map((e) => {
    const saved = byAppointment.get(e.id);
    return {
      ...e,
      steps: FOLLOW_UP_KINDS.map((kind) => saved?.get(kind) ?? { kind, status: "not_started", note: "", updatedAt: null }),
      letter: letterForAppointment.get(e.id) ?? letterFor.get(e.patientId) ?? null,
    };
  });
}
