import "server-only";

import { getStaffPeople } from "@/lib/data/messages";
import type { Channel } from "@/lib/patient-messages/channels";
import { pendingClient } from "@/lib/supabase/pending";
import { createClient } from "@/lib/supabase/server";

/** Patient messages, read through the signed-in person's session: row-level security decides. */

export type InboxRow = {
  patientId: string;
  patientName: string;
  clinicRef: string;
  lastAt: string;
  lastChannel: Channel;
  lastDirection: "inbound" | "outbound";
  preview: string;
  unread: number;
};

export type PatientMessage = {
  id: string;
  channel: Channel;
  direction: "inbound" | "outbound";
  subject: string | null;
  body: string;
  sentAt: string;
  sentByName: string | null;
};

export type PatientForMessages = {
  id: string;
  name: string;
  clinicRef: string;
  email: string | null;
  phone: string | null;
  archived: boolean;
};

export async function getPatientInbox(): Promise<InboxRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("patient_message_inbox");
  if (error) throw new Error("Could not load patient messages.");
  return data.map((r) => ({
    patientId: r.patient_id,
    patientName: r.patient_name,
    clinicRef: r.clinic_ref,
    lastAt: r.last_at,
    lastChannel: r.last_channel as Channel,
    lastDirection: r.last_direction === "outbound" ? "outbound" : "inbound",
    preview: r.preview,
    unread: r.unread,
  }));
}

export async function getUnreadPatientMessageCount(): Promise<number> {
  try {
    const [patients, contacts] = await Promise.all([
      getPatientInbox(),
      // Contacts who are not patients, for PAs and admins: the database answers 0 for anyone else.
      pendingClient().then((supabase) => supabase.rpc("contact_unread_count", {} as Record<PropertyKey, never>)),
    ]);
    // Conversations with something unread, as the Unread button counts them.
    return patients.filter((r) => r.unread > 0).length + (contacts.data ?? 0);
  } catch {
    return 0;
  }
}

export async function getPatientForMessages(patientId: string): Promise<PatientForMessages | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("patient_profiles")
    .select("id, first_name, last_name, clinic_ref, contact_email, contact_phone, archived_at")
    .eq("id", patientId)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    name: `${data.first_name} ${data.last_name}`,
    clinicRef: data.clinic_ref,
    email: data.contact_email,
    phone: data.contact_phone,
    archived: Boolean(data.archived_at),
  };
}

/** The latest 300 messages with a patient, oldest first. */
export async function getPatientMessages(patientId: string): Promise<PatientMessage[]> {
  const supabase = await createClient();
  const [{ data, error }, people] = await Promise.all([
    supabase
      .from("patient_messages")
      .select("id, channel, direction, subject, body, sent_at, sent_by")
      .eq("patient_id", patientId)
      .order("sent_at", { ascending: false })
      .limit(300),
    getStaffPeople(),
  ]);
  if (error) throw new Error("Could not load the messages.");
  const names = new Map(people.map((p) => [p.id, p.name]));
  return data.reverse().map((m) => ({
    id: m.id,
    channel: m.channel as Channel,
    direction: m.direction === "outbound" ? "outbound" : "inbound",
    subject: m.subject,
    body: m.body,
    sentAt: m.sent_at,
    sentByName: m.sent_by ? (names.get(m.sent_by) ?? "Former colleague") : null,
  }));
}

/** Contacts a PA or admin dismissed, for restoring one dismissed by mistake. */
export async function getDismissedSenders(): Promise<{ contactId: string; label: string; lastAt: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patient_messages")
    .select("ghl_contact_id, sender_label, sent_at")
    .is("patient_id", null)
    .not("archived_at", "is", null)
    .order("sent_at", { ascending: false })
    .limit(500);
  if (error) return [];
  const seen = new Map<string, { contactId: string; label: string; lastAt: string }>();
  for (const m of data) {
    const row = seen.get(m.ghl_contact_id);
    if (!row) seen.set(m.ghl_contact_id, { contactId: m.ghl_contact_id, label: m.sender_label ?? "Unknown contact", lastAt: m.sent_at });
    else if (row.label === "Unknown contact" && m.sender_label) row.label = m.sender_label;
  }
  return [...seen.values()];
}

export type ContactInboxRow = {
  contactId: string;
  label: string;
  lastAt: string;
  lastChannel: Channel;
  lastDirection: "inbound" | "outbound";
  preview: string;
  /** Written messages from them since this person last opened the conversation. */
  unread: number;
};

/**
 * GoHighLevel contacts who are not linked to a patient (leads and others), one row each, newest
 * first, for PAs and admins: row-level security returns nothing to anyone else. Dismissed ones are left out.
 */
export async function getContactInbox(): Promise<ContactInboxRow[]> {
  const supabase = await pendingClient();
  const [{ data, error }, reads] = await Promise.all([
    supabase
      .from("patient_messages")
      .select("ghl_contact_id, channel, direction, subject, body, sent_at, sender_label")
      .is("patient_id", null)
      .is("archived_at", null)
      .order("sent_at", { ascending: false })
      .limit(3000),
    supabase.from("contact_message_reads").select("ghl_contact_id, read_at"),
  ]);
  if (error) return [];
  const readAt = new Map((reads.data ?? []).map((r) => [r.ghl_contact_id, Date.parse(r.read_at)]));
  const rows = new Map<string, ContactInboxRow>();
  for (const m of data) {
    // Written messages from them since this person last opened the conversation.
    // Only the last 30 days count, so the imported history is not thousands of unread conversations.
    const isUnread =
      m.direction === "inbound" && m.channel !== "call" && Date.parse(m.sent_at) > Math.max(readAt.get(m.ghl_contact_id) ?? 0, Date.now() - 30 * 86_400_000);
    const row = rows.get(m.ghl_contact_id);
    if (row) {
      if (row.label === "Unknown contact" && m.sender_label) row.label = m.sender_label;
      if (isUnread) row.unread += 1;
      continue;
    }
    const text = m.body.replace(/\s+/g, " ").trim().slice(0, 140) || m.subject || (m.channel === "call" ? "Phone call" : "");
    rows.set(m.ghl_contact_id, {
      contactId: m.ghl_contact_id,
      label: m.sender_label ?? "Unknown contact",
      lastAt: m.sent_at,
      lastChannel: m.channel as Channel,
      lastDirection: m.direction === "outbound" ? "outbound" : "inbound",
      preview: text,
      unread: isUnread ? 1 : 0,
    });
  }
  return [...rows.values()];
}

/** The latest 300 messages with a contact who is not linked to a patient, oldest first, with their label. */
export async function getContactMessages(contactId: string): Promise<{ label: string | null; dismissed: boolean; messages: PatientMessage[] }> {
  const supabase = await createClient();
  const [{ data, error }, people] = await Promise.all([
    supabase
      .from("patient_messages")
      .select("id, channel, direction, subject, body, sent_at, sent_by, sender_label, archived_at")
      .eq("ghl_contact_id", contactId)
      .is("patient_id", null)
      .order("sent_at", { ascending: false })
      .limit(300),
    getStaffPeople(),
  ]);
  if (error) throw new Error("Could not load the messages.");
  const names = new Map(people.map((p) => [p.id, p.name]));
  return {
    label: data.find((m) => m.sender_label)?.sender_label ?? null,
    dismissed: data.length > 0 && data.every((m) => m.archived_at),
    messages: data.reverse().map((m) => ({
      id: m.id,
      channel: m.channel as Channel,
      direction: m.direction === "outbound" ? "outbound" : "inbound",
      subject: m.subject,
      body: m.body,
      sentAt: m.sent_at,
      sentByName: m.sent_by ? (names.get(m.sent_by) ?? "Former colleague") : null,
    })),
  };
}
