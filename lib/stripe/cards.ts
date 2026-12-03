import "server-only";

import { z } from "zod";

import { getStripeEnv } from "@/lib/env";

/**
 * Saving a card and charging the late cancellation fee. Card details are typed on Stripe's own page
 * and never reach Clinic Hub. Stripe is told our ids and an amount, never a name or email.
 */

const API = "https://api.stripe.com/v1";

function headers(extra: Record<string, string> = {}) {
  return { Authorization: `Bearer ${getStripeEnv().STRIPE_SECRET_KEY}`, "Stripe-Version": "2024-06-20", ...extra };
}

/** Stripe's page for saving a card, with no charge. */
export async function createCardCheckout(input: {
  patientId: string;
  consentedBy: string;
  consentVersion: string;
  customerId: string | null;
  successUrl: string;
  cancelUrl: string;
}): Promise<string> {
  const body = new URLSearchParams({
    mode: "setup",
    "payment_method_types[0]": "card",
    "metadata[card_patient_id]": input.patientId,
    "metadata[consented_by]": input.consentedBy,
    "metadata[consent_version]": input.consentVersion,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
  });
  if (input.customerId) body.set("customer", input.customerId);
  else body.set("customer_creation", "always");
  const response = await fetch(`${API}/checkout/sessions`, { method: "POST", headers: headers({ "Content-Type": "application/x-www-form-urlencoded" }), body, cache: "no-store" });
  if (!response.ok) throw new Error(`Stripe refused the card page (${response.status}).`);
  const data = (await response.json()) as { url?: unknown };
  if (typeof data.url !== "string" || !data.url.startsWith("https://checkout.stripe.com/")) throw new Error("Stripe sent back an unexpected card page.");
  return data.url;
}

const setupSchema = z.object({
  status: z.literal("succeeded"),
  customer: z.string().startsWith("cus_"),
  payment_method: z.object({
    id: z.string().startsWith("pm_"),
    card: z.object({ brand: z.string().max(40), last4: z.string().regex(/^\d{4}$/), exp_month: z.number().int(), exp_year: z.number().int() }),
  }),
});

/** What was saved, read from Stripe itself rather than from the message that announced it. */
export async function getSavedCard(setupIntentId: string) {
  const response = await fetch(`${API}/setup_intents/${encodeURIComponent(setupIntentId)}?${new URLSearchParams({ "expand[]": "payment_method" })}`, { headers: headers(), cache: "no-store" });
  if (!response.ok) throw new Error(`Stripe did not return the saved card (${response.status}).`);
  const s = setupSchema.parse(await response.json());
  return { customer: s.customer, paymentMethod: s.payment_method.id, ...s.payment_method.card };
}

/** Takes a removed card off the Stripe customer, so it cannot be charged there either. */
export async function detachCard(paymentMethod: string): Promise<boolean> {
  const response = await fetch(`${API}/payment_methods/${encodeURIComponent(paymentMethod)}/detach`, { method: "POST", headers: headers(), cache: "no-store" });
  return response.ok;
}

const listSchema = z.object({ data: z.array(z.object({ id: z.string(), status: z.string(), metadata: z.record(z.string(), z.string()) })) });

export type ChargeOutcome = { ok: true; intent: string } | { ok: false; refused: boolean };

/**
 * Charges the saved card with the patient away. The key names the late change, the card and the amount,
 * so pressing twice never charges twice. "refused" means Stripe answered and took no money; otherwise
 * the outcome is not known and the same charge must be tried again.
 */
export async function chargeSavedCard(input: { changeId: string; cardId: string; customer: string; paymentMethod: string; amountPence: number }): Promise<ChargeOutcome> {
  // Stripe forgets the key after a day, so first look for a charge already taken for this change.
  const earlier = await fetch(`${API}/payment_intents?${new URLSearchParams({ customer: input.customer, limit: "100" })}`, { headers: headers(), cache: "no-store" });
  if (!earlier.ok) return { ok: false, refused: false };
  const taken = listSchema.parse(await earlier.json()).data.find((p) => p.status === "succeeded" && p.metadata.late_change_id === input.changeId);
  if (taken) return { ok: true, intent: taken.id };

  const response = await fetch(`${API}/payment_intents`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": `late-fee-${input.changeId}-${input.cardId}-${input.amountPence}` }),
    body: new URLSearchParams({
      amount: String(input.amountPence),
      currency: "gbp",
      customer: input.customer,
      payment_method: input.paymentMethod,
      off_session: "true",
      confirm: "true",
      description: "Late cancellation fee",
      "metadata[late_change_id]": input.changeId,
    }),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  if (response.ok && data?.status === "succeeded" && typeof data.id === "string") return { ok: true, intent: data.id };
  // 402: the card was declined or needs the patient present.
  return { ok: false, refused: response.status === 402 };
}
