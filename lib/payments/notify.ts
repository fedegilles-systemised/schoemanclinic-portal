import "server-only";

import { partRefundedEmail } from "@/lib/email/templates/app";
import { getSiteUrl } from "@/lib/env";
import { formatMoney } from "@/lib/format";
import { notifyPatient } from "@/lib/notify/patient";
import { createAdminClient } from "@/lib/supabase/admin";

/** The patient is told part of a payment came back. Never what it paid for. Never throws: a message cannot undo a refund. */
export async function announcePartRefund(patientId: string, amountPence: number): Promise<boolean> {
  try {
    const patient = await createAdminClient().from("patient_profiles").select("first_name").eq("id", patientId).maybeSingle();
    const firstName = patient.data?.first_name;
    const amount = formatMoney(amountPence);
    const delivery = await notifyPatient(patientId, {
      topic: "payments",
      notice: { title: "Part of a payment has been refunded", body: `${amount} is on its way back to your card.`, link: "/portal" },
      email: partRefundedEmail({ siteUrl: getSiteUrl(), firstName, amount }),
      whatsapp: `Hello ${firstName ?? ""}, we have refunded ${amount} to the card you paid with. Your bank decides when it shows on your statement, usually within 10 working days.`,
    });
    return delivery.email === "sent" || delivery.whatsapp === "sent";
  } catch {
    console.error("Could not tell the patient about a part refund.");
    return false;
  }
}
