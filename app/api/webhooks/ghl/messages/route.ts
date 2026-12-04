import { timingSafeEqual } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import { allowAuthAttempt } from "@/lib/auth/throttle";
import { getGhlWebhookSecret } from "@/lib/env";
import { syncContact } from "@/lib/patient-messages/sync";

export const maxDuration = 30;

function sameValue(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function contactIdFrom(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  const nested = p.contact && typeof p.contact === "object" ? (p.contact as Record<string, unknown>).id : undefined;
  const value = p.contact_id ?? p.contactId ?? nested;
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(value) ? value : null;
}

/**
 * GoHighLevel's "Customer replied" workflow calls this with the clinic's shared secret. The payload
 * is used only for the contact id: the messages themselves are then fetched from GoHighLevel's API,
 * so nothing in the request is trusted as a message. Without GHL_WEBHOOK_SECRET it does nothing.
 */
export async function POST(request: NextRequest) {
  const secret = getGhlWebhookSecret();
  if (!secret) return new NextResponse(null, { status: 404 });
  if (!sameValue(request.headers.get("x-clinic-hub-secret") ?? "", secret)) return new NextResponse(null, { status: 401 });
  if (!(await allowAuthAttempt("ghl-webhook", "ghl"))) return new NextResponse(null, { status: 429 });

  const payload: unknown = await request.json().catch(() => null);
  const contactId = contactIdFrom(payload);
  if (!contactId) return NextResponse.json({ ok: false, reason: "no contact" }, { status: 200 });
  const added = await syncContact(contactId, { force: true });
  return NextResponse.json({ ok: added !== null, added: added ?? 0 });
}
