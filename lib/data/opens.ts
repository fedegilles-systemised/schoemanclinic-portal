import "server-only";

import { createClient } from "@/lib/supabase/server";

type Entity = "documents" | "lab_reports";

/**
 * Keeps the first time a patient or guardian opened a document or a released result, so the team can
 * see it arrived. The database records only what the person is shown as patient or guardian. A failure
 * never blocks the patient.
 */
export async function recordMyOpens(entity: Entity, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_my_opens", { _entity: entity, _ids: ids.slice(0, 500) });
  if (error) console.error("An opening by a patient was not recorded.");
}

/** For the team: when each of a patient's documents or reports was first opened on the patient side. */
export async function firstOpens(patientId: string, entity: Entity): Promise<Map<string, string>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("patient_opens").select("entity_id, first_opened_at").eq("patient_id", patientId).eq("entity", entity).order("first_opened_at", { ascending: false });
  if (error) throw new Error("Could not load what has been opened.");
  // Newest first, so the earliest is written last and wins.
  return new Map(data.map((row) => [row.entity_id, row.first_opened_at]));
}
