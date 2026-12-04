"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { allowAuthAttempt } from "@/lib/auth/throttle";
import { cancelOrder, CloudRxError, COURIERS, createOrder, getOrderStatus, searchProducts, type CloudRxProduct } from "@/lib/cloudrx/client";
import { getPatientForCloudRx } from "@/lib/data/cloudrx";
import { repeatUpdateEmail } from "@/lib/email/templates/app";
import { getCloudRxEnv, getSiteUrl, isCloudRxEnabled } from "@/lib/env";
import { notifyPatient } from "@/lib/notify/patient";
import { createAdminClient } from "@/lib/supabase/admin";
import { pendingAdmin, pendingClient } from "@/lib/supabase/pending";
import { createClient } from "@/lib/supabase/server";

export type CloudRxFormState = { error?: string; saved?: string };

const GENERIC_FAILURE = "We could not do that. Nothing was sent. Please try again.";
const TOO_MANY = "Too many attempts at once. Please wait a while and try again.";
const NOT_ALLOWED = "You can only send a prescription for a patient whose care team you are on, and never for yourself.";

const itemSchema = z.object({
  productId: z.number().int().positive("Choose the CloudRx product for every medicine."),
  medication: z.string().trim().min(3, "Name every medicine.").max(200),
  pack: z.number().int().min(1, "Choose at least one pack.").max(50),
  quantity: z.number().positive("Say how much to supply.").max(10000),
  dosageInstructions: z.string().trim().min(4, "Write the directions for each medicine.").max(500, "Use 500 characters or fewer for directions."),
});
const sendSchema = z.object({
  requestId: z.uuid(),
  courier: z.enum(COURIERS.map((c) => c.code) as [string, ...string[]], "Choose how it is delivered."),
  items: z.array(itemSchema).min(1, "Add at least one medicine.").max(10, "Send ten medicines or fewer at a time."),
  confirmed: z.literal(true, "Confirm you have checked the prescription."),
});

/** Moves the request on and tells the patient, naming no medicine. */
async function requestSent(requestId: string, patientId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_repeat_request", { _request: requestId, _status: "sent_to_pharmacy", _note: "" });
  if (error) {
    console.error("CloudRx order sent but the request was not moved on.");
    return;
  }
  try {
    const siteUrl = getSiteUrl();
    const link = `/portal/prescriptions/${requestId}`;
    const patient = await supabase.from("patient_profiles").select("first_name").eq("id", patientId).maybeSingle();
    const first = patient.data?.first_name;
    await notifyPatient(patientId, {
      topic: "messages",
      notice: { title: "Repeat sent to the pharmacy", body: "Open your request to see where it stands.", link },
      email: repeatUpdateEmail({ siteUrl, firstName: first, portalUrl: `${siteUrl}${link}`, status: "sent_to_pharmacy" }),
      whatsapp: `${first ? `Hello ${first}` : "Hello"}, there is an update on your repeat prescription request. Please sign in to your portal to see it.`,
    });
  } catch {
    console.error("Patient not told that the prescription was sent.");
  }
}

/**
 * A doctor sends an approved repeat request to CloudRx as an order. Only a doctor on the patient's
 * care team, only when CloudRx is switched on, and only once while an order is live. The order is
 * recorded before it is sent, so one that fails half way is never invisible.
 */
export async function sendToCloudRx(_state: CloudRxFormState, formData: FormData): Promise<CloudRxFormState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.includes("doctor")) return { error: "Only a doctor can send a prescription to CloudRx." };
  if (!isCloudRxEnabled()) return { error: "Sending to CloudRx is switched off." };
  let items: unknown;
  try {
    items = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { error: GENERIC_FAILURE };
  }
  const parsed = sendSchema.safeParse({ requestId: formData.get("requestId"), courier: formData.get("courier"), items, confirmed: formData.get("confirmed") === "on" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC_FAILURE };
  const input = parsed.data;
  if (!(await allowAuthAttempt("cloudrx", user.email))) return { error: TOO_MANY };

  // The request and the doctor's own details, through the doctor's session.
  const supabase = await pendingClient();
  const request = await supabase.from("repeat_requests").select("id, patient_id, status, cancelled_at").eq("id", input.requestId).maybeSingle();
  if (!request.data) return { error: "That request could not be found." };
  if (request.data.status !== "approved" || request.data.cancelled_at) return { error: "Only an approved request can be sent to CloudRx." };
  const allowed = await supabase.rpc("can_send_to_cloudrx", { _request: request.data.id });
  if (allowed.error || allowed.data !== true) return { error: NOT_ALLOWED };
  const doctor = await supabase.from("staff_profiles").select("gmc_number").eq("user_id", user.id).maybeSingle();
  const gmc = doctor.data?.gmc_number?.trim();
  if (!gmc || gmc.length < 7) return { error: "Add your GMC number under Team and settings first: CloudRx needs it on every prescription." };
  const { patient, missing } = await getPatientForCloudRx(request.data.patient_id);
  if (!patient) return { error: `The patient's record still needs ${missing.join(", ")}. Ask a PA to add it, then send.` };

  // Every product is checked against CloudRx's own list now: the name kept is CloudRx's, and a
  // controlled drug or an unknown product is refused, whatever the browser sent.
  const checked: typeof input.items = [];
  for (const item of input.items) {
    let found: CloudRxProduct | undefined;
    try {
      found = (await searchProducts(item.medication.slice(0, 20))).find((p) => p.productId === item.productId);
    } catch {
      return { error: "CloudRx could not be reached to check the medicines. Nothing was sent. Try again later." };
    }
    if (!found) return { error: `CloudRx does not list "${item.medication}" as chosen. Choose it again from the search.` };
    if (found.controlled) return { error: `${found.name} is a controlled drug and cannot be sent this way.` };
    checked.push({ ...item, medication: found.name });
  }
  input.items = checked;

  const env = getCloudRxEnv();
  const admin = pendingAdmin(createAdminClient());
  const opened = await admin.rpc("start_cloudrx_send", {
    _request: request.data.id,
    _by: user.id,
    _items: input.items,
    _courier: input.courier,
    _payment: env.CLOUDRX_PAYMENT_TYPE,
  });
  const row = opened.data?.[0];
  if (opened.error || !row) {
    if (opened.error?.code === "23505") return { error: "This request has already been sent to CloudRx, or is being sent. Check it below before sending again." };
    if (opened.error?.code === "42501") return { error: NOT_ALLOWED };
    return { error: GENERIC_FAILURE };
  }

  let orderId: number;
  try {
    orderId = await createOrder({
      clinicOrderId: row.clinic_order_id,
      clinicCode: env.CLOUDRX_CLINIC_CODE,
      paymentType: env.CLOUDRX_PAYMENT_TYPE,
      courierCode: input.courier as (typeof COURIERS)[number]["code"],
      customer: patient.customer,
      address: patient.address,
      doctor: { name: user.fullName, gmcNumber: gmc },
      items: input.items,
      allergies: patient.allergies,
    });
  } catch (error) {
    // A clear refusal means nothing was created: the order is closed and another try is allowed. If
    // CloudRx could not be reached, it may have created it, so the order stays open to be checked.
    if (error instanceof CloudRxError && error.kind === "refused") {
      await admin.rpc("fail_cloudrx_send", { _id: row.order_row_id, _reason: error.message });
      revalidatePath(`/clinic/prescriptions/${request.data.id}`);
      return { error: `CloudRx refused it: ${error.message}` };
    }
    console.error("CloudRx did not confirm the order.");
    revalidatePath(`/clinic/prescriptions/${request.data.id}`);
    return { error: `CloudRx did not confirm it, so it may or may not have been created. Ask CloudRx about reference ${row.clinic_order_id} before sending again.` };
  }

  const finished = await admin.rpc("finish_cloudrx_send", { _id: row.order_row_id, _order: orderId });
  if (finished.error) {
    console.error("A CloudRx order was created but not recorded.");
    return { error: `CloudRx created order ${orderId}, but Clinic Hub could not record it. Do not send it again.` };
  }
  await requestSent(request.data.id, request.data.patient_id);
  revalidatePath(`/clinic/prescriptions/${request.data.id}`);
  const sandbox = env.CLOUDRX_ENVIRONMENT === "sandbox" ? " This was CloudRx's test system: nothing will be dispensed." : "";
  return { saved: `Sent to CloudRx: order ${orderId} (our reference ${row.clinic_order_id}).${sandbox}` };
}

const idSchema = z.object({ id: z.uuid() });

/** Asks CloudRx for the latest state of one order and keeps it. Doctors and PAs. */
export async function checkCloudRxStatus(_state: CloudRxFormState, formData: FormData): Promise<CloudRxFormState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.some((r) => r === "doctor" || r === "pa")) return { error: "Only a doctor or a PA can check this." };
  if (!isCloudRxEnabled()) return { error: "CloudRx is switched off." };
  const parsed = idSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  if (!(await allowAuthAttempt("cloudrx", user.email))) return { error: TOO_MANY };
  const supabase = await pendingClient();
  const row = await supabase.from("cloudrx_orders").select("id, cloudrx_order_id, repeat_request_id").eq("id", parsed.data.id).maybeSingle();
  if (!row.data?.cloudrx_order_id) return { error: "CloudRx has not confirmed this order, so there is nothing to check yet." };
  try {
    const s = await getOrderStatus(row.data.cloudrx_order_id);
    await pendingAdmin(createAdminClient()).rpc("refresh_cloudrx_order", {
      _id: row.data.id,
      _status: s.status ?? "",
      _tracking: s.trackingId ?? "",
      _dispatched: s.dispatchedAt,
      _cancel_reason: s.cancelReason ?? "",
    });
    revalidatePath(`/clinic/prescriptions/${row.data.repeat_request_id}`);
    return { saved: s.status ? `CloudRx says: ${s.status}.` : "Checked." };
  } catch (error) {
    return { error: error instanceof CloudRxError ? error.message : "CloudRx could not be reached. Try again later." };
  }
}

/** A doctor cancels an order at CloudRx, with a reason. CloudRx allows it only before it is processed or paid. */
export async function cancelCloudRx(_state: CloudRxFormState, formData: FormData): Promise<CloudRxFormState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.includes("doctor")) return { error: "Only a doctor can cancel a CloudRx order." };
  if (!isCloudRxEnabled()) return { error: "CloudRx is switched off." };
  const parsed = z
    .object({ id: z.uuid(), reason: z.string().trim().min(3, "Give a reason for cancelling.").max(300) })
    .safeParse({ id: formData.get("id"), reason: formData.get("reason") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC_FAILURE };
  if (!(await allowAuthAttempt("cloudrx", user.email))) return { error: TOO_MANY };
  const supabase = await pendingClient();
  const row = await supabase.from("cloudrx_orders").select("id, cloudrx_order_id, repeat_request_id, status, patient_id").eq("id", parsed.data.id).maybeSingle();
  if (!row.data?.cloudrx_order_id || row.data.status === "cancelled") return { error: "That order cannot be cancelled here." };

  try {
    await cancelOrder(row.data.cloudrx_order_id, getCloudRxEnv().CLOUDRX_CLINIC_CODE, parsed.data.reason);
  } catch (error) {
    return { error: error instanceof CloudRxError ? `CloudRx did not cancel it: ${error.message}` : "CloudRx could not be reached. Try again later." };
  }
  const recorded = await pendingAdmin(createAdminClient()).rpc("cancel_cloudrx_order", { _id: row.data.id, _reason: parsed.data.reason, _by: user.id });
  revalidatePath(`/clinic/prescriptions/${row.data.repeat_request_id}`);
  if (recorded.error) return { error: recorded.error.code === "42501" ? recorded.error.message : "CloudRx cancelled it, but Clinic Hub could not record that. Tell the team." };
  return { saved: "Cancelled at CloudRx. To send the medicine again, the patient makes a new request." };
}

/** CloudRx products whose name starts with the term, for the doctor to choose from. */
export async function searchCloudRxProducts(term: string): Promise<{ products?: CloudRxProduct[]; error?: string }> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.includes("doctor")) return { error: "Only a doctor can search CloudRx." };
  if (!isCloudRxEnabled()) return { error: "CloudRx is switched off." };
  const clean = term.trim();
  if (clean.length < 3 || clean.length > 60) return { error: "Type at least three letters." };
  if (!(await allowAuthAttempt("cloudrx", user.email))) return { error: TOO_MANY };
  try {
    return { products: await searchProducts(clean) };
  } catch {
    return { error: "CloudRx could not be searched just now." };
  }
}

/**
 * A doctor on the care team settles a send CloudRx never confirmed, after checking with CloudRx:
 * either it has the order (with its number) or it was not created, which allows another try.
 */
export async function settleCloudRxSend(_state: CloudRxFormState, formData: FormData): Promise<CloudRxFormState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.includes("doctor")) return { error: "Only a doctor can settle this." };
  const parsed = z
    .object({ id: z.uuid(), outcome: z.enum(["created", "not_created"]), orderNumber: z.string().trim().regex(/^\d{0,9}$/, "Enter CloudRx's order number, digits only.") })
    .safeParse({ id: formData.get("id"), outcome: formData.get("outcome"), orderNumber: formData.get("orderNumber") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC_FAILURE };
  const order = parsed.data.outcome === "created" ? Number(parsed.data.orderNumber) : null;
  if (parsed.data.outcome === "created" && !order) return { error: "Enter CloudRx's order number." };
  const supabase = await pendingClient();
  const row = await supabase.from("cloudrx_orders").select("id, repeat_request_id, status").eq("id", parsed.data.id).maybeSingle();
  if (!row.data || row.data.status !== "sending") return { error: "That send is already settled." };
  const settled = await pendingAdmin(createAdminClient()).rpc("settle_cloudrx_send", { _id: row.data.id, _order: order, _by: user.id });
  if (settled.error) return { error: ["42501", "22023"].includes(settled.error.code) ? settled.error.message : GENERIC_FAILURE };
  revalidatePath(`/clinic/prescriptions/${row.data.repeat_request_id}`);
  return { saved: order ? "Recorded. Check its state with CloudRx." : "Recorded as not created. It can be sent again." };
}
