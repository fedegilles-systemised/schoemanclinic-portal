import "server-only";

import { z } from "zod";

import { getCloudRxEnv } from "@/lib/env";

/**
 * CloudRx OrderService API v2 (developer.cloudrx.co.uk, OpenAPI "Order Service Api V2"). Client
 * credentials buy a token for an hour; every call sends it. Nothing here logs patient details.
 */

const HOSTS = {
  sandbox: { api: "https://sandbox-orderservice.cloudrx.co.uk", token: "https://sandbox-is4.cloudrx.co.uk/connect/token" },
  production: { api: "https://orderservice.cloudrx.co.uk", token: "https://is4.cloudrx.co.uk/connect/token" },
} as const;
const SCOPE = "cloudrx_orderservice cloudrx_productservice cloudrx_courierservice cloudrx_smsservice";
const TIMEOUT_MS = 20_000;

export const COURIERS = [
  { code: "RMT24", label: "Royal Mail Tracked 24" },
  { code: "RMNXT", label: "Royal Mail Special Delivery" },
  { code: "DPDND", label: "DPD next day" },
  { code: "DPD12", label: "DPD before 12 noon" },
  { code: "DPDSA", label: "DPD Saturday" },
] as const;
export type CourierCode = (typeof COURIERS)[number]["code"];

export class CloudRxError extends Error {
  constructor(
    message: string,
    /** "refused": CloudRx answered and did nothing. "unknown": it may or may not have acted. */
    readonly kind: "refused" | "unknown",
    readonly status?: number,
  ) {
    super(message);
  }
}

let cached: { token: string; expires: number; env: string } | null = null;

async function token(): Promise<string> {
  const env = getCloudRxEnv();
  if (cached && cached.env === env.CLOUDRX_ENVIRONMENT && cached.expires > Date.now() + 60_000) return cached.token;
  const response = await fetch(HOSTS[env.CLOUDRX_ENVIRONMENT].token, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.CLOUDRX_CLIENT_ID, client_secret: env.CLOUDRX_CLIENT_SECRET, scope: SCOPE }),
    cache: "no-store",
    // A redirect would carry the secret elsewhere: refused, as for SignatureRx (S-173).
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new CloudRxError("CloudRx did not accept the clinic's keys. Check them in Vercel.", "refused", response.status);
  const data = z.object({ access_token: z.string().min(1), expires_in: z.number().optional() }).parse(await response.json());
  cached = { token: data.access_token, expires: Date.now() + (data.expires_in ?? 3600) * 1000, env: env.CLOUDRX_ENVIRONMENT };
  return data.access_token;
}

/** CloudRx's error bodies: { error, status, details } with details an object or a list of { field, message }. */
function readError(body: unknown): string {
  const parsed = z
    .object({
      error: z.string().nullish(),
      details: z.union([z.object({ message: z.string().nullish(), field: z.string().nullish() }), z.array(z.object({ message: z.string().nullish(), field: z.string().nullish() }))]).nullish(),
    })
    .safeParse(body);
  if (!parsed.success) return typeof body === "string" && body.length < 300 ? body : "CloudRx refused it.";
  const details = Array.isArray(parsed.data.details) ? parsed.data.details : parsed.data.details ? [parsed.data.details] : [];
  const parts = [parsed.data.error, ...details.map((d) => [d.field, d.message].filter(Boolean).join(": "))].filter(Boolean);
  return (parts.join(". ") || "CloudRx refused it.").slice(0, 300);
}

async function call(method: "GET" | "PUT" | "POST", path: string, body?: unknown): Promise<unknown> {
  const env = getCloudRxEnv();
  let response: Response;
  try {
    response = await fetch(`${HOSTS[env.CLOUDRX_ENVIRONMENT].api}${path}`, {
      method,
      headers: { Authorization: `Bearer ${await token()}`, Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof CloudRxError) throw error;
    throw new CloudRxError("CloudRx could not be reached.", "unknown");
  }
  const text = await response.text();
  let json: unknown = text;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // Some answers are plain strings.
  }
  if (response.status === 401) cached = null;
  if (response.ok) return json;
  // 400, 403 and 404 are clear refusals; anything else may have half happened.
  throw new CloudRxError(readError(json), response.status >= 400 && response.status < 500 ? "refused" : "unknown", response.status);
}

export type CloudRxOrder = {
  clinicOrderId: string;
  clinicCode: string;
  paymentType: "PatientPay" | "Account";
  courierCode: CourierCode;
  customer: { firstName: string; surname: string; dateOfBirth: string; gender: "Male" | "Female" | "Other"; telephone: string; email: string };
  address: { address1: string; address2?: string; city: string; postCode: string; countryCode: string };
  doctor: { name: string; gmcNumber: string };
  items: { productId: number; medication: string; pack: number; quantity: number; dosageInstructions: string }[];
  allergies: string[];
};

/** Creates the order; returns CloudRx's order number. */
export async function createOrder(order: CloudRxOrder): Promise<number> {
  const address = {
    address1: order.address.address1.slice(0, 35),
    address2: order.address.address2?.slice(0, 35) || null,
    city: order.address.city.slice(0, 35),
    postCode: order.address.postCode,
    countryCode: order.address.countryCode,
  };
  const result = await call("PUT", "/api/v2/Order/create", {
    customer: { title: "NoTitle", ...order.customer, email: order.customer.email || null },
    homeAddress: address,
    deliveryAddress: address,
    prescription: { clinicOrderId: order.clinicOrderId, paymentType: order.paymentType, courierCode: order.courierCode, currencyCode: "GBP" },
    prescribedItems: order.items,
    prescribingDoctor: { prescriberName: order.doctor.name, registrationNumber: order.doctor.gmcNumber },
    clinicInformation: { clinicCode: order.clinicCode },
    prescribeDate: new Date().toISOString().slice(0, 10),
    allergies: order.allergies.length ? order.allergies : null,
  });
  const parsed = z.object({ orderId: z.number().int().positive() }).safeParse(result);
  if (!parsed.success) throw new CloudRxError("CloudRx answered without an order number.", "unknown");
  return parsed.data.orderId;
}

export type CloudRxStatus = { status: string | null; trackingId: string | null; dispatchedAt: string | null; cancelReason: string | null };

export async function getOrderStatus(orderId: number): Promise<CloudRxStatus> {
  const result = await call("GET", `/api/v2/Order/status?${new URLSearchParams({ orderId: String(orderId) })}`);
  const one = Array.isArray(result) ? result[0] : result;
  const parsed = z
    .object({ orderStatus: z.string().nullish(), trackingId: z.string().nullish(), dispatchDate: z.string().nullish(), cancelReason: z.string().nullish() })
    .safeParse(one);
  if (!parsed.success) throw new CloudRxError("CloudRx sent back an unexpected status.", "unknown");
  const dispatched = parsed.data.dispatchDate && !Number.isNaN(Date.parse(parsed.data.dispatchDate)) ? new Date(parsed.data.dispatchDate).toISOString() : null;
  return { status: parsed.data.orderStatus ?? null, trackingId: parsed.data.trackingId ?? null, dispatchedAt: dispatched, cancelReason: parsed.data.cancelReason ?? null };
}

export async function cancelOrder(orderId: number, clinicCode: string, reason: string): Promise<void> {
  await call("POST", `/api/v2/Order/cancel?${new URLSearchParams({ orderId: String(orderId), clinicCode, cancelReason: reason })}`);
}

export type CloudRxProduct = { productId: number; name: string; units: string | null; packSize: number | null; outOfStock: boolean; price: number | null; controlled: boolean };

/** Products whose name starts with the term (three letters or more). */
export async function searchProducts(term: string): Promise<CloudRxProduct[]> {
  const result = await call("GET", `/api/v2/Product/search?${new URLSearchParams({ searchTerm: term })}`);
  const parsed = z
    .array(
      z.object({
        productId: z.number().int(),
        name: z.string().nullish(),
        units: z.string().nullish(),
        packSize: z.number().nullish(),
        outOfStock: z.boolean().nullish(),
        price: z.number().nullish(),
        controlDrug: z.boolean().nullish(),
      }),
    )
    .safeParse(result);
  if (!parsed.success) return [];
  return parsed.data.slice(0, 25).map((p) => ({
    productId: p.productId,
    name: p.name ?? `Product ${p.productId}`,
    units: p.units ?? null,
    packSize: p.packSize ?? null,
    outOfStock: Boolean(p.outOfStock),
    price: p.price ?? null,
    controlled: Boolean(p.controlDrug),
  }));
}
