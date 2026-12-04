import "server-only";

import { pendingClient } from "@/lib/supabase/pending";

export type CloudRxItem = { productId: number; medication: string; pack: number; quantity: number; dosageInstructions: string };

export type CloudRxOrderView = {
  id: string;
  clinicOrderId: string;
  cloudRxOrderId: number | null;
  status: string;
  items: CloudRxItem[];
  courierCode: string;
  paymentType: string;
  trackingId: string | null;
  dispatchedAt: string | null;
  lastError: string | null;
  cancelReason: string | null;
  sentAt: string;
  lastCheckedAt: string | null;
  mine: boolean;
};

function readItems(value: unknown): CloudRxItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v) => {
    if (!v || typeof v !== "object") return [];
    const o = v as Record<string, unknown>;
    return typeof o.productId === "number" && typeof o.medication === "string"
      ? [{ productId: o.productId, medication: o.medication, pack: Number(o.pack ?? 1), quantity: Number(o.quantity ?? 0), dosageInstructions: String(o.dosageInstructions ?? "") }]
      : [];
  });
}

/** The CloudRx orders for one repeat request, newest first, through the person's own session. */
export async function listCloudRxOrders(requestId: string, userId: string): Promise<CloudRxOrderView[]> {
  const supabase = await pendingClient();
  const { data } = await supabase.from("cloudrx_orders").select("*").eq("repeat_request_id", requestId).order("sent_at", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id,
    clinicOrderId: r.clinic_order_id,
    cloudRxOrderId: r.cloudrx_order_id,
    status: r.status,
    items: readItems(r.items),
    courierCode: r.courier_code,
    paymentType: r.payment_type,
    trackingId: r.tracking_id,
    dispatchedAt: r.dispatched_at,
    lastError: r.last_error,
    cancelReason: r.cancel_reason,
    sentAt: r.sent_at,
    lastCheckedAt: r.last_checked_at,
    mine: r.sent_by === userId,
  }));
}

/**
 * What the patient's record lacks for CloudRx, in words, and what it has. CloudRx needs a name, date
 * of birth, sex, telephone and a UK delivery address; the email is optional.
 */
export async function getPatientForCloudRx(patientId: string) {
  const supabase = await pendingClient();
  const [profile, allergies] = await Promise.all([
    supabase
      .from("patient_profiles")
      .select("first_name, last_name, date_of_birth, sex, contact_email, contact_phone, address_line1, address_line2, city, postcode, country, user_id")
      .eq("id", patientId)
      .maybeSingle(),
    supabase.from("patient_allergies").select("substance, reaction").eq("patient_id", patientId).is("archived_at", null),
  ]);
  const p = profile.data;
  if (!p) return { patient: null, missing: ["the patient's record"] };
  let phone = p.contact_phone;
  let email = p.contact_email;
  if (p.user_id && (!phone || !email)) {
    const account = await supabase.from("profiles").select("email, phone").eq("id", p.user_id).maybeSingle();
    phone = phone ?? account.data?.phone ?? null;
    email = email ?? account.data?.email ?? null;
  }
  const sex = (p.sex ?? "").trim().charAt(0).toUpperCase();
  const missing: string[] = [];
  if (!p.address_line1?.trim()) missing.push("the first line of the address");
  if (!p.city?.trim()) missing.push("the town or city");
  if (!p.postcode?.trim()) missing.push("the postcode");
  if (!phone?.trim()) missing.push("a phone number");
  if (sex !== "F" && sex !== "M") missing.push("sex at birth");
  const country = (p.country ?? "United Kingdom").trim().toLowerCase();
  if (!["united kingdom", "uk", "gb", "great britain", "england", "scotland", "wales", "northern ireland"].includes(country)) missing.push("a UK address (CloudRx delivers in the UK)");
  if (missing.length > 0) return { patient: null, missing };
  return {
    missing,
    patient: {
      customer: {
        firstName: p.first_name,
        surname: p.last_name,
        dateOfBirth: p.date_of_birth,
        gender: sex === "F" ? ("Female" as const) : ("Male" as const),
        telephone: phone!.trim(),
        email: email?.trim() ?? "",
      },
      address: { address1: p.address_line1!.trim(), address2: p.address_line2?.trim() || undefined, city: p.city!.trim(), postCode: p.postcode!.trim(), countryCode: "GBR" },
      allergies: (allergies.data ?? []).map((a) => [a.substance, a.reaction].filter(Boolean).join(": ").slice(0, 200)),
    },
  };
}
