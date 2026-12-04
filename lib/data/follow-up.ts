import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { addDays, londonInstant } from "@/lib/calendar/time";
import type { Database } from "@/lib/database.types";
import { getDiary, type DiaryEntry } from "@/lib/data/diary";
import { FOLLOW_UP_KINDS, type FollowUpKind, type FollowUpStatus } from "@/lib/follow-up/steps";
import { createClient } from "@/lib/supabase/server";

/*
 * The table and function from 20261208120000_post_consult_tracker.sql, typed here until
 * lib/database.types.ts is next generated (`pnpm db:types`). Remove this block then and use
 * createClient() directly.
 */
type ActionRow = {
  appointment_id: string;
  patient_id: string;
  kind: string;
  status: string;
  note: string;
  updated_by: string | null;
  updated_at: string;
  created_at: string;
  id: string;
};
type Pub = Database["public"];
type TrackerDatabase = Omit<Database, "public"> & {
  public: Omit<Pub, "Tables" | "Functions"> & {
    Tables: Pub["Tables"] & {
      appointment_actions: { Row: ActionRow; Insert: never; Update: never; Relationships: [] };
    };
    Functions: Pub["Functions"] & {
      set_appointment_action: { Args: { _appointment: string; _kind: string; _status: string; _note: string }; Returns: undefined };
      log_letter_draft: { Args: { _letter: string; _model: string }; Returns: undefined };
    };
  };
};
export async function trackerClient(): Promise<SupabaseClient<TrackerDatabase>> {
  return (await createClient()) as unknown as SupabaseClient<TrackerDatabase>;
}

export type FollowUpStep = { kind: FollowUpKind; status: FollowUpStatus; note: string; updatedAt: string | null };
export type FollowUpLetter = { id: string; status: "draft" | "signed" };
export type FollowUpAppointment = DiaryEntry & { steps: FollowUpStep[]; letter: FollowUpLetter | null };

const isKind = (value: string): value is FollowUpKind => (FOLLOW_UP_KINDS as readonly string[]).includes(value);
const isStatus = (value: string): value is FollowUpStatus => ["not_started", "in_progress", "done", "not_needed"].includes(value);

/**
 * One day's appointments with what is left to do after each. Steps nobody has touched yet read as
 * not started. For each patient, the newest letter started that day is linked from the letter step. Appointments for records the person may not open are left out.
 */
export async function getFollowUpDay(day: string): Promise<FollowUpAppointment[]> {
  const entries = (await getDiary(londonInstant(day, "00:00"), londonInstant(addDays(day, 1), "00:00"))).filter(
    (e) => e.canOpen && e.startsAt >= londonInstant(day, "00:00") && e.status !== "no_show",
  );
  if (entries.length === 0) return [];
  const supabase = await trackerClient();
  const [actions, letters] = await Promise.all([
    supabase
      .from("appointment_actions")
      .select("appointment_id, kind, status, note, updated_at")
      .in(
        "appointment_id",
        entries.map((e) => e.id),
      ),
    supabase
      .from("letters")
      .select("id, patient_id, status, created_at")
      .in("patient_id", [...new Set(entries.map((e) => e.patientId))])
      .is("archived_at", null)
      .gte("created_at", londonInstant(day, "00:00"))
      .lt("created_at", londonInstant(addDays(day, 1), "00:00"))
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
  for (const l of letters.data) {
    if (!letterFor.has(l.patient_id)) letterFor.set(l.patient_id, { id: l.id, status: l.status });
  }

  return entries.map((e) => {
    const saved = byAppointment.get(e.id);
    return {
      ...e,
      steps: FOLLOW_UP_KINDS.map((kind) => saved?.get(kind) ?? { kind, status: "not_started", note: "", updatedAt: null }),
      letter: letterFor.get(e.patientId) ?? null,
    };
  });
}
