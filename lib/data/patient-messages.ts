import "server-only";

import { getStaffPeople } from "@/lib/data/messages";
import type { Channel } from "@/lib/patient-messages/channels";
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

export type UnmatchedSender = {
  contactId: string;
  label: string;
  messages: { id: string; channel: Channel; subject: string | null; body: string; sentAt: string }[];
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
    return (await getPatientInbox()).reduce((sum, r) => sum + r.unread, 0);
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

/** Replies from people who are not patients yet, by sender, for PAs and admins. */
export async function getUnmatchedSenders(): Promise<UnmatchedSender[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patient_messages")
    .select("id, ghl_contact_id, channel, subject, body, sent_at, sender_label")
    .is("patient_id", null)
    .is("archived_at", null)
    .order("sent_at", { ascending: false })
    .limit(300);
  if (error) throw new Error("Could not load unmatched messages.");
  const senders = new Map<string, UnmatchedSender>();
  for (const m of data) {
    const sender = senders.get(m.ghl_contact_id) ?? { contactId: m.ghl_contact_id, label: m.sender_label ?? "Unknown sender", messages: [] };
    if (sender.label === "Unknown sender" && m.sender_label) sender.label = m.sender_label;
    sender.messages.push({ id: m.id, channel: m.channel as Channel, subject: m.subject, body: m.body, sentAt: m.sent_at });
    senders.set(m.ghl_contact_id, sender);
  }
  return [...senders.values()];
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
    if (!row) seen.set(m.ghl_contact_id, { contactId: m.ghl_contact_id, label: m.sender_label ?? "Unknown sender", lastAt: m.sent_at });
    else if (row.label === "Unknown sender" && m.sender_label) row.label = m.sender_label;
  }
  return [...seen.values()];
}
