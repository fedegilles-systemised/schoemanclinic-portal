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
  const entries = (await getDiary(londonInstant(day, "00:00"), londonInstant(addDays(day, 1), "00:00"))).filter(
    (e) => e.canOpen && e.startsAt >= londonInstant(day, "00:00") && e.status !== "no_show",
  );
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
        `appointment_id.in.(${entries.map((e) => e.id).join(",")}),and(appointment_id.is.null,created_at.gte.${londonInstant(day, "00:00")},created_at.lt.${londonInstant(addDays(day, 1), "00:00")})`,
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
