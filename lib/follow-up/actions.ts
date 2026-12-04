"use server";

import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { pendingClient as trackerClient } from "@/lib/supabase/pending";
import { FOLLOW_UP_KINDS, FOLLOW_UP_STATUSES, NOTE_MAX } from "@/lib/follow-up/steps";

const stepSchema = z.object({
  appointmentId: z.uuid(),
  kind: z.enum(FOLLOW_UP_KINDS),
  status: z.enum(FOLLOW_UP_STATUSES),
  note: z.string().max(NOTE_MAX, `Keep the note under ${NOTE_MAX} characters.`),
});

/**
 * Saves one step after an appointment. The database checks the person may open the patient's record;
 * nothing is revalidated, as the screen already shows what was saved.
 */
export async function saveFollowUpStep(input: z.input<typeof stepSchema>): Promise<{ error?: string }> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.isStaff) return { error: "Please sign in again." };
  const parsed = stepSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "That could not be saved." };
  const supabase = await trackerClient();
  const { error } = await supabase.rpc("set_appointment_action", {
    _appointment: parsed.data.appointmentId,
    _kind: parsed.data.kind,
    _status: parsed.data.status,
    _note: parsed.data.note.trim(),
  });
  if (error) return { error: error.code === "42501" ? "You cannot change this appointment." : "That could not be saved. Please try again." };
  return {};
}
