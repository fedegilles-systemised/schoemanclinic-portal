import "server-only";

import { NextResponse, type NextRequest } from "next/server";

import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";

/**
 * Background requests from the clinic's own pages (live conversations, keeping in step with
 * GoHighLevel) go to route handlers rather than server actions: Next.js runs a page's server actions
 * one at a time, so a slow background action would hold up every button the person presses.
 */
export function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** A signed-in, active staff member, asking from Clinic Hub's own pages; otherwise the refusal to send. */
export async function staffFromOwnPage(request: NextRequest): Promise<CurrentUser | NextResponse> {
  // Another site's page cannot use the person's session to call these.
  const site = request.headers.get("sec-fetch-site");
  const sameOrigin = site ? site === "same-origin" : request.headers.get("origin") === request.nextUrl.origin;
  if (!sameOrigin) return json({ error: "Not allowed." }, 403);
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.isStaff) return json({ error: "Not signed in." }, 401);
  return user;
}
