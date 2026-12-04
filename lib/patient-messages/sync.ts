import "server-only";

import { isGhlConfigured } from "@/lib/env";
import type { Channel } from "@/lib/patient-messages/channels";
import { defaultFor } from "@/lib/profile/notification-options";
import { contactConversations, conversationMessages, emailMessage, findContact, getContact, listConversations, upsertContact, type GhlMessage } from "@/lib/ghl/client";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Copies a GoHighLevel contact's emails and WhatsApps into Clinic Hub. GoHighLevel is the source:
 * each message keeps its GoHighLevel id, so fetching again never stores one twice. A WhatsApp
 * reaches GoHighLevel as a text through the clinic's AutoWA plug-in, so texts count as WhatsApp.
 */

const SYNC_GAP_MS = 20_000;
// A contact's first fetch takes everything GoHighLevel keeps, up to 10,000 messages a conversation.
const FIRST_SYNC_PAGES = 100;


/** GoHighLevel's message types, as Clinic Hub's channels. Activity entries and anything else are left out. */
export function channelOf(messageType: string): Channel | null {
  const type = messageType.toUpperCase().replace(/^TYPE_/, "");
  if (type === "EMAIL" || type === "CUSTOM_EMAIL") return "email";
  if (type === "SMS" || type === "WHATSAPP" || type === "CUSTOM_SMS") return "whatsapp";
  if (type === "FACEBOOK" || type === "CUSTOM_PROVIDER_FACEBOOK") return "facebook";
  if (type === "INSTAGRAM") return "instagram";
  if (type === "GMB") return "google";
  if (type === "LIVE_CHAT" || type === "WEBCHAT" || type === "LIVE_CHAT_INFO_MESSAGE") return "live_chat";
  if (type === "CALL" || type === "IVR_CALL" || type === "VOICEMAIL") return "call";
  return null;
}

/** An email's HTML as plain text: the screens show messages as text, never as HTML. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type StoredMessage = {
  id: string;
  conversation: string | null;
  channel: Channel;
  direction: "inbound" | "outbound";
  subject?: string | null;
  body: string;
  from?: string | null;
  sent_at: string;
  sent_by?: string | null;
};

/** Stores messages for one contact through the database's own check. Returns how many were new. */
export async function storeMessages(contactId: string, messages: StoredMessage[]): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("store_ghl_messages", { _contact: contactId, _messages: messages });
  if (error) throw new Error("Messages could not be stored.");
  return data ?? 0;
}

async function logFailure(contactId: string) {
  const admin = createAdminClient();
  await admin.from("integration_sync_log").insert({
    system: "ghl",
    direction: "in",
    entity: "patient_messages",
    external_id: contactId,
    status: "failed",
    error: "messages not fetched",
    finished_at: new Date().toISOString(),
  });
}

/**
 * Fetches a contact's conversations from GoHighLevel and stores what is new. The first time takes a
 * few pages of history; after that, the latest page. Skipped if fetched in the last few seconds,
 * unless `force`. Returns how many messages were new, or null if GoHighLevel is not connected or
 * could not be reached.
 */
export async function syncContact(contactId: string, options: { force?: boolean; full?: boolean } = {}): Promise<number | null> {
  if (!isGhlConfigured() || !/^[A-Za-z0-9_-]{1,100}$/.test(contactId)) return null;
  const admin = createAdminClient();
  try {
    const { data: syncedAt } = await admin.rpc("ghl_synced_at", { _contact: contactId });
    if (!options.force && syncedAt && Date.now() - Date.parse(syncedAt) < SYNC_GAP_MS) return 0;
    const pages = syncedAt && !options.full ? 1 : FIRST_SYNC_PAGES;

    const raw: GhlMessage[] = [];
    for (const conversationId of await contactConversations(contactId)) {
      let cursor: string | undefined;
      for (let page = 0; page < pages; page += 1) {
        const result = await conversationMessages(conversationId, cursor);
        raw.push(...result.messages);
        if (!result.nextPage) break;
        cursor = result.nextPage;
      }
    }
    const wanted = raw.filter((m) => channelOf(m.messageType));
    if (wanted.length === 0) {
      await storeMessages(contactId, []);
      return 0;
    }

    const { data: known } = await admin.rpc("known_ghl_messages", { _ids: wanted.map((m) => m.id) });
    const already = new Set(known ?? []);
    const fresh = wanted.filter((m) => !already.has(m.id));

    const { data: patient } = await admin.from("patient_profiles").select("id").eq("ghl_contact_id", contactId).maybeSingle();
    let from: string | null = null;
    if (!patient && fresh.length > 0) {
      const contact = await getContact(contactId).catch(() => null);
      if (contact) from = [contact.name, contact.email ?? contact.phone].filter(Boolean).join(", ") || null;
    }

    const stored: StoredMessage[] = [];
    for (const m of fresh) {
      const channel = channelOf(m.messageType)!;
      let subject: string | null = null;
      let body = m.body;
      if (channel === "email" && m.emailMessageId) {
        const email = await emailMessage(m.emailMessageId).catch(() => null);
        if (email) {
          subject = email.subject || null;
          body = email.body || body;
        }
      }
      stored.push({
        id: m.id,
        conversation: m.conversationId,
        channel,
        direction: m.direction,
        subject,
        body: channel === "email" ? htmlToText(body) : body.trim(),
        from,
        sent_at: m.dateAdded,
      });
    }
    return await storeMessages(contactId, stored);
  } catch {
    console.error("Patient messages not fetched from GoHighLevel.");
    await logFailure(contactId).catch(() => undefined);
    return null;
  }
}

/**
 * The patient's GoHighLevel contact: the one on record, or found by their email or phone, or made
 * now. Throws if their details belong to another patient's contact.
 */
export async function contactForPatient(patientId: string): Promise<string> {
  const admin = createAdminClient();
  const { data: p } = await admin
    .from("patient_profiles")
    .select("id, user_id, first_name, last_name, contact_email, contact_phone, ghl_contact_id")
    .eq("id", patientId)
    .maybeSingle();
  if (!p) throw new Error("Patient not found.");
  if (p.ghl_contact_id) return p.ghl_contact_id;
  const account = p.user_id ? await admin.from("profiles").select("email, phone").eq("id", p.user_id).maybeSingle() : null;
  const email = account?.data?.email ?? p.contact_email;
  const phone = p.contact_phone ?? account?.data?.phone ?? null;
  // A family sharing an email or phone would share a GoHighLevel contact, and its history: not linked here.
  const filters = [email ? `contact_email.ilike.${email.replace(/[,()%_\\]/g, "")}` : null, phone ? `contact_phone.eq.${phone.replace(/[,()]/g, "")}` : null].filter(Boolean);
  if (filters.length > 0) {
    const { data: others } = await admin.from("patient_profiles").select("id").neq("id", p.id).is("archived_at", null).or(filters.join(",")).limit(1);
    if (others && others.length > 0) throw new SharedContactError();
  }
  const found = (await findContact({ email, phone })) ?? (await upsertContact({ firstName: p.first_name, lastName: p.last_name, email, phone }));
  const { error } = await admin.rpc("set_patient_ghl_contact", { _patient: p.id, _contact: found });
  if (error) throw new SharedContactError();
  return found;
}

/** The patient's email or phone already belongs to another patient's GoHighLevel contact. */
export class SharedContactError extends Error {}

/**
 * May the clinic WhatsApp this patient? Their own saved choice for messages if they made one,
 * otherwise their answer on the registration form, as for every other WhatsApp the clinic sends.
 * A patient with no account of their own (a child, say) is not sent WhatsApps from here.
 */
export async function whatsappAllowed(patientId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data: p } = await admin.from("patient_profiles").select("id, user_id, contact_phone").eq("id", patientId).maybeSingle();
  if (!p || !p.user_id) return false;
  const { data: choices, error } = await admin.from("notification_preferences").select("enabled").eq("user_id", p.user_id).eq("topic", "messages").eq("channel", "whatsapp");
  if (error) return false;
  if (choices && choices.length > 0) return choices.some((c) => c.enabled);
  const registration = await admin.from("patient_registrations").select("whatsapp_consent").eq("patient_id", p.id).maybeSingle();
  const declined = registration.error !== null || registration.data?.whatsapp_consent === false;
  return defaultFor("whatsapp", declined);
}

/**
 * The regular check: the clinic's most recently active GoHighLevel conversations, every contact,
 * fetched only where GoHighLevel has something newer than Clinic Hub. At most `maxContacts` a run,
 * so a run stays short; the rest are taken next time. Returns how many messages were new.
 */
export async function mirrorRecent(options: { scan?: number; maxContacts?: number } = {}): Promise<number> {
  if (!isGhlConfigured()) return 0;
  const conversations = await listConversations({ limit: options.scan ?? 50 });
  const latest = new Map<string, number>();
  for (const c of conversations) latest.set(c.contactId, Math.max(latest.get(c.contactId) ?? 0, c.lastMessageDate));
  const admin = createAdminClient();
  const { data: times } = await admin.rpc("ghl_sync_times", { _contacts: [...latest.keys()] });
  const synced = new Map((times ?? []).map((t) => [t.ghl_contact_id, Date.parse(t.synced_at)]));
  const due = [...latest].filter(([contact, at]) => !synced.has(contact) || at > (synced.get(contact) ?? 0)).slice(0, options.maxContacts ?? 5);
  let added = 0;
  for (const [contact] of due) added += (await syncContact(contact, { force: true })) ?? 0;
  return added;
}

/**
 * One step of the full import: a page of conversations, newest first, each contact fetched in full
 * if Clinic Hub has never fetched it. Returns where to carry on from, or null when it reached the end.
 */
export async function importStep(before: number | null): Promise<{ next: number | null; contacts: number; added: number }> {
  if (!isGhlConfigured()) return { next: null, contacts: 0, added: 0 };
  const page = await listConversations({ limit: 4, before: before ?? undefined });
  const admin = createAdminClient();
  const contacts = [...new Set(page.map((c) => c.contactId))];
  const { data: times } = await admin.rpc("ghl_sync_times", { _contacts: contacts });
  const seen = new Set((times ?? []).map((t) => t.ghl_contact_id));
  let added = 0;
  let fetched = 0;
  for (const contact of contacts) {
    if (seen.has(contact)) continue;
    added += (await syncContact(contact, { force: true, full: true })) ?? 0;
    fetched += 1;
  }
  const last = page.at(-1);
  return { next: page.length < 4 || !last ? null : last.lastMessageDate, contacts: fetched, added };
}
