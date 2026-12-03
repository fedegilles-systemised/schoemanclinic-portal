import "server-only";

import { z } from "zod";

import { getSavedCard } from "@/lib/stripe/cards";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  id: z.string().max(255),
  mode: z.literal("setup"),
  setup_intent: z.string().startsWith("seti_").max(255),
  metadata: z.object({ card_patient_id: z.uuid(), consented_by: z.uuid(), consent_version: z.string().min(1).max(40) }),
});

/**
 * Stripe's page for saving a card finished. The card is read back from Stripe and recorded once, by the
 * session's id. Null when the message is about something else.
 */
export async function handleCardSaved(object: unknown): Promise<"done" | "retry" | null> {
  const session = schema.safeParse(object);
  if (!session.success) return null;
  const s = session.data;
  try {
    const card = await getSavedCard(s.setup_intent);
    const { error } = await createAdminClient().rpc("record_patient_card", {
      _patient: s.metadata.card_patient_id,
      _by: s.metadata.consented_by,
      _customer: card.customer,
      _method: card.paymentMethod,
      _session: s.id,
      _brand: card.brand,
      _last4: card.last4,
      _exp_month: card.exp_month,
      _exp_year: card.exp_year,
      _consent: s.metadata.consent_version,
    });
    if (!error) return "done";
    console.error("A saved card was not recorded.");
    // Someone who may no longer act for the patient will not become able to by retrying.
    return error.code === "22023" ? "done" : "retry";
  } catch {
    console.error("A saved card could not be read from Stripe.");
    return "retry";
  }
}
