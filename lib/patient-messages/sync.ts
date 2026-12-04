import "server-only";

import { isGhlConfigured } from "@/lib/env";
import type { Channel } from "@/lib/patient-messages/channels";
import { defaultFor } from "@/lib/profile/notification-options";
import { contactConversations, conversationMessages, emailMessage, findContact, getContact, listConversations, upsertContact, type GhlMessage } from "@/lib/ghl/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { pendingAdmin, pendingClient } from "@/lib/supabase/pending";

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

/** Turns a page of GoHighLevel messages into stored ones, fetching each new email's full text. */
async function prepare(contactId: string, page: GhlMessage[], patientKnown: boolean, from: () => Promise<string | null>): Promise<StoredMessage[]> {
  const admin = createAdminClient();
  const wanted = page.filter((m) => channelOf(m.messageType));
  if (wanted.length === 0) return [];
  const { data: known } = await admin.rpc("known_ghl_messages", { _ids: wanted.map((m) => m.id) });
  const already = new Set(known ?? []);
  const out: StoredMessage[] = [];
  for (const m of wanted) {
    if (already.has(m.id)) continue;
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
    out.push({
      id: m.id,
      conversation: m.conversationId,
      channel,
      direction: m.direction,
      subject,
      body: channel === "email" ? htmlToText(body) : body.trim(),
      from: patientKnown ? null : await from(),
      sent_at: m.dateAdded,
    });
  }
  return out;
}

/**
 * Fetches a contact's conversations from GoHighLevel and stores what is new, page by page. Each run
 * takes the newest page of every conversation, then carries on through older history from where
 * the last run stopped, until `deadline`; how far it got is saved, so a long history is fetched over
 * several runs and never started again. Skipped if fetched in the last few seconds, unless `force`.
 * Returns how many messages were new, or null if GoHighLevel is not connected or could not be reached.
 */
export async function syncContact(contactId: string, options: { force?: boolean; deadline?: number } = {}): Promise<number | null> {
  if (!isGhlConfigured() || !/^[A-Za-z0-9_-]{1,100}$/.test(contactId)) return null;
  const admin = createAdminClient();
  const deadline = options.deadline ?? Date.now() + 20_000;
  try {
    const { data: state } = await admin.rpc("ghl_sync_times", { _contacts: [contactId] });
    const row = state?.[0];
    if (!options.force && row && Date.now() - Date.parse(row.synced_at) < SYNC_GAP_MS) return 0;
    const backfill: Record<string, string> = row?.backfill && typeof row.backfill === "object" && !Array.isArray(row.backfill) ? { ...(row.backfill as Record<string, string>) } : {};

    const { data: patient } = await admin.from("patient_profiles").select("id").eq("ghl_contact_id", contactId).maybeSingle();
    let label: string | null | undefined;
    const from = async () => {
      if (label === undefined) {
        const contact = await getContact(contactId).catch(() => null);
        label = contact ? [contact.name, contact.email ?? contact.phone].filter(Boolean).join(", ") || null : null;
      }
      return label;
    };

    let added = 0;
    const conversations = await contactConversations(contactId);
    for (const conversationId of conversations) {
      // The newest page every time, for what arrived since the last run.
      const first = await conversationMessages(conversationId);
      added += await storeMessages(contactId, await prepare(contactId, first.messages, Boolean(patient), from));
      if (!(conversationId in backfill)) backfill[conversationId] = first.nextPage ?? "done";
    }
    // Then older history, from where the last run stopped, while there is time.
    for (const conversationId of conversations) {
      let cursor = backfill[conversationId];
      for (let page = 0; cursor && cursor !== "done" && page < FIRST_SYNC_PAGES && Date.now() < deadline; page += 1) {
        const result = await conversationMessages(conversationId, cursor);
        added += await storeMessages(contactId, await prepare(contactId, result.messages, Boolean(patient), from));
        cursor = result.nextPage ?? "done";
        backfill[conversationId] = cursor;
        await admin.rpc("save_ghl_backfill", { _contact: contactId, _backfill: backfill, _complete: false });
      }
    }
    const complete = conversations.every((id) => backfill[id] === "done");
    await admin.rpc("save_ghl_backfill", { _contact: contactId, _backfill: backfill, _complete: complete });
    return added;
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
 * The regular check, one at a time for the whole clinic: the most recently active GoHighLevel
 * conversations, every contact, fetched only where GoHighLevel has something newer than Clinic
 * Hub, or where a history is still being fetched. Stops at `budgetMs`; the rest are taken next
 * time. Returns how many messages were new, or 0 if another check ran in the last 90 seconds.
 */
export async function mirrorRecent(options: { scan?: number; budgetMs?: number } = {}): Promise<number> {
  if (!isGhlConfigured()) return 0;
  const admin = createAdminClient();
  const { data: mine } = await admin.rpc("claim_ghl_mirror_run", { _gap_seconds: 90 });
  if (!mine) return 0;
  const deadline = Date.now() + (options.budgetMs ?? 30_000);
  const conversations = await listConversations({ limit: options.scan ?? 50 });
  const latest = new Map<string, number>();
  for (const c of conversations) latest.set(c.contactId, Math.max(latest.get(c.contactId) ?? 0, c.lastMessageDate));
  const { data: times } = await admin.rpc("ghl_sync_times", { _contacts: [...latest.keys()] });
  const state = new Map((times ?? []).map((t) => [t.ghl_contact_id, t]));
  const due = [...latest].filter(([contact, at]) => {
    const row = state.get(contact);
    return !row || !row.complete || at > Date.parse(row.synced_at);
  });
  let added = 0;
  for (const [contact] of due) {
    if (Date.now() >= deadline) break;
    added += (await syncContact(contact, { force: true, deadline })) ?? 0;
  }
  return added;
}

/**
 * One step of the full import, for an admin: a page of conversations, newest first, each contact's
 * history fetched until the step's time runs out. Returns where to carry on from (the same page
 * again if a history is still being fetched), or null when it reached the end.
 */
export async function importStep(before: number | null, deadline = Date.now() + 40_000): Promise<{ next: number | null; contacts: number; added: number }> {
  if (!isGhlConfigured()) return { next: null, contacts: 0, added: 0 };
  const page = await listConversations({ limit: 10, before: before ?? undefined });
  const admin = createAdminClient();
  const contacts = [...new Set(page.map((c) => c.contactId))];
  const { data: times } = await admin.rpc("ghl_sync_times", { _contacts: contacts });
  const done = new Set((times ?? []).filter((t) => t.complete).map((t) => t.ghl_contact_id));
  let added = 0;
  let fetched = 0;
  for (const contact of contacts) {
    if (done.has(contact)) continue;
    if (Date.now() >= deadline) break;
    const result = await syncContact(contact, { force: true, deadline });
    if (result !== null) fetched += 1;
    added += result ?? 0;
  }
  const { data: after } = await admin.rpc("ghl_sync_times", { _contacts: contacts });
  const unfinished = contacts.some((c) => !(after ?? []).some((t) => t.ghl_contact_id === c && t.complete));
  const last = page.at(-1);
  // Stay on this page while its histories are still coming in, but never on a contact that only fails:
  // the regular check tries those again later.
  if (unfinished && fetched > 0) return { next: before ?? 0, contacts: fetched, added };
  return { next: page.length < 10 || !last ? null : last.lastMessageDate, contacts: fetched, added };
}

/**
 * Carries the full history import on by itself: from where it last stopped, one page at a time until
 * `budgetMs` runs out or the oldest conversation is reached. Run after the regular check and in the
 * daily job; once finished it does nothing. Returns how many messages were new.
 */
export async function continueImport(budgetMs: number): Promise<number> {
  if (!isGhlConfigured()) return 0;
  const admin = pendingAdmin(createAdminClient());
  const { data } = await admin.rpc("ghl_import_state", {} as Record<PropertyKey, never>);
  const state = data?.[0];
  if (!state || state.finished_at) return 0;
  // One step at a time for the whole clinic, however many tabs are open.
  const { data: mine } = await admin.rpc("claim_ghl_import_run", { _gap_seconds: 90 });
  if (!mine) return 0;
  const deadline = Date.now() + budgetMs;
  let cursor: number | null = state.cursor_ms;
  let added = 0;
  while (Date.now() < deadline - 5_000) {
    const step = await importStep(cursor, deadline - 2_000);
    added += step.added;
    if (step.next === null) {
      await admin.rpc("save_ghl_import", { _cursor_ms: null, _finished: true });
      return added;
    }
    // The same page again means a history is still coming in: leave it for the next run.
    const stuck = step.next === (cursor ?? 0) && step.contacts === 0;
    cursor = step.next === 0 ? cursor : step.next;
    await admin.rpc("save_ghl_import", { _cursor_ms: cursor, _finished: false });
    if (stuck) break;
  }
  return added;
}

/** How far the automatic import has come, for an admin's inbox, read through their own session. */
export async function importProgress(): Promise<{ finished: boolean; reachedMs: number | null } | null> {
  if (!isGhlConfigured()) return null;
  const { data } = await (await pendingClient()).rpc("ghl_import_progress_for_admin", {} as Record<PropertyKey, never>);
  const state = data?.[0];
  return state ? { finished: Boolean(state.finished_at), reachedMs: state.cursor_ms } : null;
}
