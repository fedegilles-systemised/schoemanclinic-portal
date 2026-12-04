import { type NextRequest } from "next/server";

import { isGhlConfigured } from "@/lib/env";
import { json, staffFromOwnPage } from "@/lib/http/clinic-route";
import { importStep } from "@/lib/patient-messages/sync";

export const maxDuration = 60;

export type ImportStep = { next: number | null; contacts: number; added: number; error?: string };

/**
 * One step of copying everything GoHighLevel holds, for an admin: send again with `next` until it
 * comes back null. Contacts already fetched are skipped, so it can be stopped and started again.
 */
export async function POST(request: NextRequest) {
  const user = await staffFromOwnPage(request);
  if (!("id" in user)) return user;
  const body: unknown = await request.json().catch(() => null);
  const raw = body && typeof body === "object" && "before" in body ? body.before : null;
  const before = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
  const fail = (error: string): ImportStep => ({ next: null, contacts: 0, added: 0, error });
  if (!user.isAdmin) return json(fail("Only an admin can run the import."), 403);
  if (!isGhlConfigured()) return json(fail("GoHighLevel is not connected."));
  try {
    const step: ImportStep = await importStep(before);
    return json(step);
  } catch {
    return json({ next: before, contacts: 0, added: 0, error: "GoHighLevel could not be reached. Try again in a minute; it carries on where it stopped." } satisfies ImportStep);
  }
}
