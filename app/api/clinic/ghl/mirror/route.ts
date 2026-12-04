import { type NextRequest } from "next/server";

import { allowAuthAttempt } from "@/lib/auth/throttle";
import { isGhlConfigured } from "@/lib/env";
import { json, staffFromOwnPage } from "@/lib/http/clinic-route";
import { continueImport, mirrorRecent } from "@/lib/patient-messages/sync";

// A first fetch of a busy inbox can take most of a minute.
export const maxDuration = 60;

/**
 * Keeps Clinic Hub in step with GoHighLevel while the team is using it: every contact whose
 * conversation changed in GoHighLevel is fetched, so messages sent from GoHighLevel itself, and on
 * every channel, appear too. Then it carries the full history import a step further, until GoHighLevel's
 * oldest conversation is here. Answers how many messages were new.
 */
export async function POST(request: NextRequest) {
  const user = await staffFromOwnPage(request);
  if (!("id" in user)) return user;
  if (!isGhlConfigured() || !(await allowAuthAttempt("ghl-inbox", user.email))) return json({ added: 0 });
  try {
    const added = await mirrorRecent({ budgetMs: 20_000 });
    // Then the full history carries on by itself, a little each time, until it is all here.
    return json({ added: added + (await continueImport(25_000)) });
  } catch {
    return json({ added: 0 });
  }
}
