import { type NextRequest } from "next/server";

import { getContactMessages } from "@/lib/data/patient-messages";
import { json, staffFromOwnPage } from "@/lib/http/clinic-route";
import { syncContact } from "@/lib/patient-messages/sync";

/**
 * The open conversation with a GoHighLevel contact who is not linked to a patient, as it is now:
 * fetched from GoHighLevel if it has not been in the last few seconds, then read back through the
 * person's session (PAs and admins only, by row-level security).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  const user = await staffFromOwnPage(request);
  if (!("id" in user)) return user;
  const { contactId } = await params;
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(contactId)) return json({ messages: null }, 400);
  if (!user.roles.some((r) => r === "pa" || r === "admin")) return json({ messages: null }, 403);
  await syncContact(contactId).catch(() => null);
  try {
    return json({ messages: (await getContactMessages(contactId)).messages });
  } catch {
    return json({ messages: null }, 500);
  }
}
