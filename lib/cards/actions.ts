"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { allowAuthAttempt } from "@/lib/auth/throttle";
import { CARD_CONSENT_VERSION } from "@/lib/cards/consent";
import { getPortalPatientId } from "@/lib/data/education";
import { lateFeeReceiptEmail } from "@/lib/email/templates/app";
import { getSiteUrl, isCardSavingOn } from "@/lib/env";
import { formatDate, formatMoney } from "@/lib/format";
import { notifyPatient } from "@/lib/notify/patient";
import { chargeSavedCard, createCardCheckout, detachCard } from "@/lib/stripe/cards";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type CardFormState = { error?: string; saved?: string };

const GENERIC_FAILURE = "We could not do that. Please try again.";
const TOO_MANY = "Too many attempts at once. Please wait a while and try again.";

/** The patient, or a guardian who can act, agrees to the terms and goes to Stripe to save a card. */
export async function saveCard(_state: CardFormState, formData: FormData): Promise<CardFormState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.hasPatientView) redirect("/portal");
  if (!isCardSavingOn()) return { error: "Saving a card is not switched on yet." };
  if (formData.get("consent") !== "on") return { error: "Tick the box to agree before saving a card." };
  const patient = await getPortalPatientId();
  if (!patient?.canAct) return { error: "You cannot save a card for this person." };
  if (!(await allowAuthAttempt("bloods-order", user.email))) return { error: TOO_MANY };

  // The Stripe customer is read with the server key: signed-in people are never given Stripe's references.
  const existing = await createAdminClient().from("patient_cards").select("stripe_customer_id").eq("patient_id", patient.id).is("archived_at", null).maybeSingle();
  let url: string;
  try {
    const back = `${getSiteUrl()}/portal/card`;
    url = await createCardCheckout({
      patientId: patient.id,
      consentedBy: user.id,
      consentVersion: CARD_CONSENT_VERSION,
      customerId: existing.data?.stripe_customer_id ?? null,
      successUrl: `${back}?saved=1`,
      cancelUrl: back,
    });
  } catch {
    console.error("Stripe card page not opened.");
    return { error: "The card page could not be opened. Please try again." };
  }
  redirect(url);
}

/** The patient, or a guardian who can act, takes the saved card away. */
export async function removeCard(_state: CardFormState, formData: FormData): Promise<CardFormState> {
  void formData;
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.hasPatientView) redirect("/portal");
  const patient = await getPortalPatientId();
  if (!patient?.canAct) return { error: "You cannot remove this person's card." };
  if (!(await allowAuthAttempt("bloods-order", user.email))) return { error: TOO_MANY };
  const supabase = await createClient();
  const removed = await supabase.rpc("remove_my_card", { _patient: patient.id });
  if (removed.error) return { error: ["22023", "42501"].includes(removed.error.code) ? removed.error.message : GENERIC_FAILURE };
  // Stripe's reference is read with the server key, then the card is taken off there too.
  try {
    const row = await createAdminClient().from("patient_cards").select("stripe_payment_method_id").eq("id", removed.data).single();
    if (row.error || !(await detachCard(row.data.stripe_payment_method_id))) console.error("Removed card not detached in Stripe.");
  } catch {
    console.error("Removed card not detached in Stripe.");
  }
  revalidatePath("/portal/card");
  // The button leaves with the card, so the page says what happened.
  redirect("/portal/card?removed=1");
}

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.includes("admin")) redirect("/clinic");
  return user;
}

/** An admin charges the fee for one late change to the patient's saved card, and a receipt is sent. */
export async function chargeLateFee(_state: CardFormState, formData: FormData): Promise<CardFormState> {
  const user = await requireAdmin();
  const id = z.uuid().safeParse(formData.get("changeId"));
  if (!id.success) return { error: GENERIC_FAILURE };
  if (!isCardSavingOn()) return { error: "Card charges are not switched on." };
  if (!(await allowAuthAttempt("bloods-order", user.email))) return { error: TOO_MANY };

  const supabase = await createClient();
  const started = await supabase.rpc("begin_late_fee", { _change: id.data });
  if (started.error) return { error: ["22023", "23505", "42501"].includes(started.error.code) ? started.error.message : GENERIC_FAILURE };

  const admin = createAdminClient();
  const [change, card] = await Promise.all([
    admin.from("late_changes").select("patient_id, fee_pence, original_start").eq("id", id.data).maybeSingle(),
    admin.from("patient_cards").select("stripe_customer_id, stripe_payment_method_id").eq("id", started.data).maybeSingle(),
  ]);
  if (change.error || card.error || !change.data?.fee_pence || !card.data) return { error: GENERIC_FAILURE };

  let outcome;
  try {
    outcome = await chargeSavedCard({ changeId: id.data, cardId: started.data, customer: card.data.stripe_customer_id, paymentMethod: card.data.stripe_payment_method_id, amountPence: change.data.fee_pence });
  } catch {
    outcome = { ok: false as const, refused: false };
  }
  if (!outcome.ok) {
    if (outcome.refused) await admin.rpc("finish_late_fee", { _change: id.data, _intent: null as unknown as string, _by: user.id });
    revalidatePath("/clinic/late-fees");
    return {
      error: outcome.refused
        ? "The card was refused, so nothing was taken. Ask the patient to save another card, or waive the fee."
        : "Stripe did not confirm the charge. Check it in Stripe, then press Charge again: it will not charge twice.",
    };
  }
  const recorded = await admin.rpc("finish_late_fee", { _change: id.data, _intent: outcome.intent, _by: user.id });
  if (recorded.error) {
    console.error("Late fee charged in Stripe but not recorded.");
    return { error: "Stripe has taken the fee, but Clinic Hub could not record it. Press Charge again: it will not charge twice." };
  }

  const patient = await admin.from("patient_profiles").select("first_name").eq("id", change.data.patient_id).maybeSingle();
  const amount = formatMoney(change.data.fee_pence);
  let told = false;
  try {
    const delivery = await notifyPatient(change.data.patient_id, {
      topic: "payments",
      notice: { title: "A cancellation fee has been charged", body: `${amount} has been taken from your saved card.`, link: "/portal" },
      email: lateFeeReceiptEmail({ siteUrl: getSiteUrl(), firstName: patient.data?.first_name, amount, appointmentDate: formatDate(change.data.original_start) }),
      whatsapp: `Hello ${patient.data?.first_name ?? ""}, ${amount} has been charged to your saved card under our cancellation policy. We have emailed your receipt.`,
      alwaysEmail: true,
    });
    told = delivery.email === "sent";
  } catch {
    console.error("Late fee receipt not sent.");
  }
  revalidatePath("/clinic/late-fees");
  return { saved: told ? "Charged, and the receipt has been sent." : "Charged. The receipt could not be emailed, so please send it to the patient." };
}

/** An admin waives the fee, saying why. */
export async function waiveLateFee(_state: CardFormState, formData: FormData): Promise<CardFormState> {
  const user = await requireAdmin();
  const parsed = z.object({ changeId: z.uuid(), note: z.string().trim().min(1, "Say why.").max(500, "Use 500 characters or fewer.") }).safeParse({ changeId: formData.get("changeId"), note: formData.get("note") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC_FAILURE };
  if (!(await allowAuthAttempt("bloods-order", user.email))) return { error: TOO_MANY };
  const supabase = await createClient();
  const { error } = await supabase.rpc("waive_late_fee", { _change: parsed.data.changeId, _note: parsed.data.note });
  if (error) return { error: ["22023", "23505", "42501"].includes(error.code) ? error.message : GENERIC_FAILURE };
  revalidatePath("/clinic/late-fees");
  return { saved: "Waived." };
}
