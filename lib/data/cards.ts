import "server-only";

import { createClient } from "@/lib/supabase/server";

export type SavedCard = { brand: string; last4: string; expMonth: number; expYear: number; savedAt: string };

/** The card saved for a patient, if the person may see it. Never Stripe's references. */
export async function getSavedCardFor(patientId: string): Promise<SavedCard | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("patient_cards").select("brand, last4, exp_month, exp_year, consented_at").eq("patient_id", patientId).is("archived_at", null).maybeSingle();
  if (error) throw new Error("Could not load the saved card.");
  return data ? { brand: data.brand, last4: data.last4, expMonth: data.exp_month, expYear: data.exp_year, savedAt: data.consented_at } : null;
}

export type LateChange = {
  id: string;
  patientId: string;
  patientName: string;
  kind: "cancelled" | "moved" | "missed";
  originalStart: string;
  changedAt: string;
  /** Who made the change, when someone signed in did. */
  changedByName: string | null;
  feePence: number;
  decision: "charged" | "waived" | "withdrawn" | null;
  decisionNote: string | null;
  started: boolean;
  hasCard: boolean;
};

/** Late changes for PAs and admins: those to decide first, then the latest decided. */
export async function listLateChanges(): Promise<LateChange[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("late_changes")
    .select("id, patient_id, kind, original_start, changed_at, fee_pence, decision, decision_note, card_id, changer:profiles!late_changes_changed_by_fkey(full_name), patient:patient_profiles!inner(first_name, last_name)")
    .order("changed_at", { ascending: false })
    .limit(200);
  if (error) throw new Error("Could not load the late changes.");
  const ids = [...new Set(data.map((c) => c.patient_id))];
  const cards = ids.length ? await supabase.from("patient_cards").select("patient_id").in("patient_id", ids).is("archived_at", null) : { data: [], error: null };
  if (cards.error) throw new Error("Could not load the saved cards.");
  const withCard = new Set(cards.data.map((c) => c.patient_id));
  return data.map((c) => ({
    id: c.id,
    patientId: c.patient_id,
    patientName: `${c.patient.first_name} ${c.patient.last_name}`,
    kind: c.kind as LateChange["kind"],
    originalStart: c.original_start,
    changedAt: c.changed_at,
    changedByName: c.changer?.full_name ?? null,
    feePence: c.fee_pence ?? 0,
    decision: c.decision as LateChange["decision"],
    decisionNote: c.decision_note,
    started: c.card_id !== null,
    hasCard: withCard.has(c.patient_id),
  }));
}

/** How many late changes wait for a decision. */
export async function countOpenLateChanges(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase.from("late_changes").select("id", { count: "exact", head: true }).is("decision", null);
  if (error) throw new Error("Could not load the late changes.");
  return count ?? 0;
}
