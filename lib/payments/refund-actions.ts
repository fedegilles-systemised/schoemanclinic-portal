"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { allowAuthAttempt } from "@/lib/auth/throttle";
import { isStripeConfigured } from "@/lib/env";
import { formatMoney } from "@/lib/format";
import { announcePartRefund } from "@/lib/payments/notify";
import { listPaymentRefunds, refundPartPayment } from "@/lib/stripe/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type RefundFormState = { error?: string; saved?: string; sentAt?: number };

const GENERIC_FAILURE = "We could not do that. Please try again.";

/**
 * An admin refunds part of a paid blood test order or repeat prescription fee. Nothing else about the
 * order or request changes. Stripe is asked first and the refund is then recorded; if the record fails,
 * pressing again with the same amount returns the same refund. The rest is returned with Refund.
 */
export async function partRefund(_state: RefundFormState, formData: FormData): Promise<RefundFormState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.includes("admin")) redirect("/clinic");
  const parsed = z
    .object({
      target: z.enum(["order", "request"]),
      id: z.uuid(),
      amount: z
        .string()
        .trim()
        .regex(/^\d{1,5}(\.\d{1,2})?$/, "Enter an amount in pounds, for example 45 or 12.50.")
        .transform((v) => Math.round(Number(v) * 100)),
      reason: z.string().trim().min(1, "Say why.").max(500, "Use 500 characters or fewer."),
    })
    .safeParse({ target: formData.get("target"), id: formData.get("id"), amount: formData.get("amount"), reason: formData.get("reason") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC_FAILURE };
  const input = parsed.data;
  if (!isStripeConfigured()) return { error: "Payments are not switched on, so there is nothing to refund here." };
  if (!(await allowAuthAttempt("bloods-order", user.email))) return { error: "Too many attempts at once. Please wait a while and try again." };

  const supabase = await createClient();
  const column = input.target === "order" ? "lab_order_id" : "repeat_request_id";
  const [payment, parts] = await Promise.all([
    input.target === "order"
      ? supabase.from("lab_orders").select("patient_id, paid_at, refunded_at, intent:stripe_payment_intent_id, paid:price_pence").eq("id", input.id).maybeSingle()
      : supabase.from("repeat_requests").select("patient_id, paid_at, refunded_at, intent:stripe_payment_intent_id, paid:fee_pence").eq("id", input.id).maybeSingle(),
    supabase.from("part_refunds").select("amount_pence, stripe_refund_id").eq(column, input.id),
  ]);
  if (payment.error || parts.error || !payment.data) return { error: GENERIC_FAILURE };
  const p = payment.data;
  if (!p.paid_at || !p.intent) return { error: "There is no card payment to refund." };
  if (p.refunded_at) return { error: "This payment has already been refunded in full." };
  const before = parts.data.reduce((sum, r) => sum + r.amount_pence, 0);
  const left = p.paid - before;
  if (input.amount <= 0 || input.amount >= left) return { error: `Enter less than the ${formatMoney(left)} still paid. To return all of it, use the full refund.` };

  let refund;
  try {
    // A part refund Stripe holds that was never recorded is recorded now, rather than made again: Stripe
    // forgets the key that stops a repeat after a day.
    const recordedIds = new Set(parts.data.map((r) => r.stripe_refund_id));
    const unrecorded = (await listPaymentRefunds(p.intent)).find((r) => r.part && r.amountPence === input.amount && !recordedIds.has(r.id));
    refund = unrecorded ?? (await refundPartPayment({ target: input.target, id: input.id, paymentIntent: p.intent, amountPence: input.amount, beforePence: before }));
  } catch {
    console.error("Stripe part refund not made.");
    return { error: "Stripe could not make the refund. Nothing has changed. Please try again, or refund it in Stripe." };
  }
  if ((refund.status !== "succeeded" && refund.status !== "pending") || refund.amountPence !== input.amount) {
    return { error: "Stripe did not complete the refund as asked. Check it in Stripe." };
  }

  const recorded = await createAdminClient().rpc("record_part_refund", {
    _order: (input.target === "order" ? input.id : null) as string,
    _request: (input.target === "request" ? input.id : null) as string,
    _refund: refund.id,
    _amount: refund.amountPence,
    _by: user.id,
    _reason: input.reason,
  });
  if (recorded.error) {
    console.error("Part refund made in Stripe but not recorded.");
    return { error: "Stripe has made this refund, but Clinic Hub could not record it. Send the same amount again: it will not refund twice." };
  }
  const told = recorded.data ? await announcePartRefund(p.patient_id, input.amount) : false;
  revalidatePath("/clinic/orders");
  revalidatePath("/clinic/prescriptions", "layout");
  return {
    saved: told ? "Refunded, and the patient has been told." : "Refunded. The patient could not be told by email or WhatsApp, so please let them know.",
    sentAt: Date.now(),
  };
}
