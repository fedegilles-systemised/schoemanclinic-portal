import "server-only";

import { getGhlEnv } from "@/lib/env";

/**
 * GoHighLevel API v2, for the few calls Clinic Hub makes: find or create a contact, send them a
 * message, and read their conversations back. Every call is server-side, with the clinic's Private
 * Integration token.
 */

const BASE = "https://services.leadconnectorhq.com";
const API_VERSION = "2021-07-28";
// The conversations API is versioned separately.
const CONVERSATIONS_VERSION = "2021-04-15";
const TIMEOUT_MS = 10_000;

export class GhlError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(path: string, body?: unknown, options: { method?: "GET" | "POST"; version?: string } = {}): Promise<T> {
  const env = getGhlEnv();
  const method = options.method ?? "POST";
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.GHL_PRIVATE_TOKEN}`,
      Version: options.version ?? API_VERSION,
      ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
      Accept: "application/json",
    },
    ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const json = (await response.json().catch(() => ({}))) as T & { message?: string };
  // The message names the call only: GoHighLevel's replies can echo contact details.
  if (!response.ok) throw new GhlError(`GoHighLevel ${path} failed`, response.status);
  return json;
}

export type ContactDetails = { firstName: string; lastName: string; email?: string | null; phone?: string | null };

/** Finds the contact by email or phone, or creates it. Returns the GoHighLevel contact id. */
export async function upsertContact(details: ContactDetails): Promise<string> {
  const env = getGhlEnv();
  const result = await call<{ contact?: { id?: string } }>("/contacts/upsert", {
    locationId: env.GHL_LOCATION_ID,
    firstName: details.firstName,
    lastName: details.lastName,
    ...(details.email ? { email: details.email } : {}),
    ...(details.phone ? { phone: details.phone } : {}),
  });
  if (!result.contact?.id) throw new GhlError("GoHighLevel returned no contact id", 502);
  return result.contact.id;
}

export type SentMessage = { messageId: string | null; conversationId: string | null };

function sent(result: { messageId?: string; conversationId?: string; emailMessageId?: string }): SentMessage {
  return { messageId: result.messageId ?? result.emailMessageId ?? null, conversationId: result.conversationId ?? null };
}

/** An email from the clinic's GoHighLevel, so it sits in the contact's conversation history. */
export async function sendEmail(contactId: string, subject: string, html: string): Promise<SentMessage> {
  return sent(await call("/conversations/messages", { type: "Email", contactId, subject, html }, { version: CONVERSATIONS_VERSION }));
}

/**
 * A WhatsApp message. GoHighLevel sends it as a text, and the clinic's plug-in diverts the clinic's
 * texts to WhatsApp, so the patient receives it on WhatsApp.
 */
export async function sendWhatsApp(contactId: string, message: string): Promise<SentMessage> {
  return sent(await call("/conversations/messages", { type: "SMS", contactId, message }, { version: CONVERSATIONS_VERSION }));
}

/** Finds a contact by email or phone without creating one. */
export async function findContact(details: { email?: string | null; phone?: string | null }): Promise<string | null> {
  const env = getGhlEnv();
  for (const [key, value] of [["email", details.email], ["number", details.phone]] as const) {
    if (!value) continue;
    const query = new URLSearchParams({ locationId: env.GHL_LOCATION_ID, [key]: value });
    const result = await call<{ contact?: { id?: string } | null }>(`/contacts/search/duplicate?${query}`, undefined, { method: "GET" });
    if (result.contact?.id) return result.contact.id;
  }
  return null;
}

/** A contact's name, email and phone, to show who an unknown sender is. */
/** A contact's name and details, and the channels they asked not to be contacted on (`dnd`: all of them). */
export async function getContact(contactId: string): Promise<{ name: string; email: string | null; phone: string | null; dnd: boolean; dndChannels: string[] } | null> {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(contactId)) return null;
  const result = await call<{ contact?: { firstName?: string; lastName?: string; contactName?: string; email?: string; phone?: string; dnd?: boolean; dndSettings?: Record<string, { status?: string } | undefined> } }>(
    `/contacts/${contactId}`,
    undefined,
    { method: "GET" },
  );
  const c = result.contact;
  if (!c) return null;
  const name = [c.firstName, c.lastName].filter(Boolean).join(" ") || c.contactName || "";
  const dndChannels = Object.entries(c.dndSettings ?? {})
    .filter(([, setting]) => setting?.status === "active")
    .map(([channel]) => channel);
  return { name, email: c.email ?? null, phone: c.phone ?? null, dnd: c.dnd === true, dndChannels };
}

export type GhlMessage = {
  id: string;
  conversationId: string;
  direction: "inbound" | "outbound";
  messageType: string;
  body: string;
  dateAdded: string;
  emailMessageId: string | null;
};

/** The ids of a contact's conversations. */
export async function contactConversations(contactId: string): Promise<string[]> {
  const env = getGhlEnv();
  const query = new URLSearchParams({ locationId: env.GHL_LOCATION_ID, contactId, limit: "20" });
  const result = await call<{ conversations?: { id?: string }[] }>(`/conversations/search?${query}`, undefined, { method: "GET", version: CONVERSATIONS_VERSION });
  return (result.conversations ?? []).map((c) => c.id).filter((id): id is string => typeof id === "string");
}

/** A page of a conversation's messages, newest first. */
export async function conversationMessages(conversationId: string, lastMessageId?: string): Promise<{ messages: GhlMessage[]; nextPage: string | null }> {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(conversationId)) return { messages: [], nextPage: null };
  const query = new URLSearchParams({ limit: "100", ...(lastMessageId ? { lastMessageId } : {}) });
  type Raw = { id?: string; direction?: string; messageType?: string; body?: string; dateAdded?: string; meta?: { email?: { messageIds?: string[] } } };
  const result = await call<{ messages?: { messages?: Raw[]; nextPage?: boolean; lastMessageId?: string } }>(
    `/conversations/${conversationId}/messages?${query}`,
    undefined,
    { method: "GET", version: CONVERSATIONS_VERSION },
  );
  const page = result.messages ?? {};
  const messages = (page.messages ?? [])
    .filter((m): m is Raw & { id: string; dateAdded: string } => typeof m.id === "string" && typeof m.dateAdded === "string")
    .map((m) => ({
      id: m.id,
      conversationId,
      direction: m.direction === "outbound" ? ("outbound" as const) : ("inbound" as const),
      messageType: m.messageType ?? "",
      body: m.body ?? "",
      dateAdded: m.dateAdded,
      emailMessageId: m.meta?.email?.messageIds?.[0] ?? null,
    }));
  return { messages, nextPage: page.nextPage && page.lastMessageId ? page.lastMessageId : null };
}

/** One email in full: its subject and body. */
export async function emailMessage(emailMessageId: string): Promise<{ subject: string; body: string } | null> {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(emailMessageId)) return null;
  const result = await call<{ emailMessage?: { subject?: string; body?: string }; subject?: string; body?: string }>(
    `/conversations/messages/email/${emailMessageId}`,
    undefined,
    { method: "GET", version: CONVERSATIONS_VERSION },
  );
  const email = result.emailMessage ?? result;
  return { subject: email.subject ?? "", body: email.body ?? "" };
}

export type ConversationSummary = { id: string; contactId: string; lastMessageDate: number };

/**
 * A page of the clinic's conversations, most recent activity first. `before` continues from the
 * last conversation of the previous page (its lastMessageDate).
 */
export async function listConversations(options: { limit?: number; before?: number } = {}): Promise<ConversationSummary[]> {
  const env = getGhlEnv();
  const query = new URLSearchParams({
    locationId: env.GHL_LOCATION_ID,
    limit: String(Math.min(Math.max(options.limit ?? 50, 1), 100)),
    sort: "desc",
    sortBy: "last_message_date",
    ...(options.before ? { startAfterDate: String(options.before) } : {}),
  });
  const result = await call<{ conversations?: { id?: string; contactId?: string; lastMessageDate?: number | string }[] }>(`/conversations/search?${query}`, undefined, {
    method: "GET",
    version: CONVERSATIONS_VERSION,
  });
  return (result.conversations ?? [])
    .map((c) => ({ id: c.id, contactId: c.contactId, lastMessageDate: typeof c.lastMessageDate === "string" ? Date.parse(c.lastMessageDate) : (c.lastMessageDate ?? 0) }))
    .filter((c): c is ConversationSummary => typeof c.id === "string" && typeof c.contactId === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(c.contactId));
}
