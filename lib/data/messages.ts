import "server-only";

import { cache } from "react";
import { z } from "zod";

import { CLINIC_REF_PATTERN, REACTIONS, type ReactionKey } from "@/lib/messages/constants";
import { createClient } from "@/lib/supabase/server";

/** Team messages, read through the signed-in person's session: row-level security decides what they see. */

export type Conversation = {
  id: string;
  kind: "channel" | "dm";
  /** "#name" for a channel; the other people for a direct message. */
  label: string;
  topic: string | null;
  isPrivate: boolean;
  unread: number;
  lastMessageAt: string | null;
};

export type ChatFile = { id: string; name: string; type: string; size: number };
export type ChatReaction = { key: ReactionKey; count: number; mine: boolean; names: string[] };

export type ChatMessage = {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  edited: boolean;
  removed: boolean;
  parentId: string | null;
  replyCount: number;
  lastReplyAt: string | null;
  files: ChatFile[];
  reactions: ChatReaction[];
  /** Clinic references in the text that this person can open, to their patient ids. */
  patientLinks: Record<string, string>;
};

export type ChatPerson = { id: string; name: string };

export type ChannelDetail = {
  id: string;
  kind: "channel" | "dm";
  label: string;
  name: string | null;
  topic: string | null;
  isPrivate: boolean;
  archived: boolean;
  isMember: boolean;
  members: ChatPerson[];
  /** When the person last read it, before this visit marks it read. */
  lastReadAt: string | null;
};

const REACTION_KEYS = new Set<string>(REACTIONS.map((r) => r.key));

/** Every current staff member, for names and the people pickers. */
export const getStaffPeople = cache(async (): Promise<ChatPerson[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_staff_directory");
  if (error) throw new Error("Could not load the team.");
  const seen = new Map<string, string>();
  for (const row of data) if (row.profile_id && !seen.has(row.profile_id)) seen.set(row.profile_id, row.full_name);
  return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
});

async function nameLookup(): Promise<Map<string, string>> {
  return new Map((await getStaffPeople()).map((p) => [p.id, p.name]));
}

/** The signed-in person's channels and direct messages, channels by name and conversations by latest. */
export const getConversations = cache(async (): Promise<Conversation[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_chat_conversations");
  if (error) throw new Error("Could not load your conversations.");
  return data
    .map((row) => ({
      id: row.channel_id,
      kind: row.kind === "dm" ? ("dm" as const) : ("channel" as const),
      label: row.kind === "dm" ? row.people || "Just you" : `#${row.name ?? ""}`,
      topic: row.topic,
      isPrivate: row.is_private,
      unread: row.unread,
      lastMessageAt: row.last_message_at,
    }))
    .sort((a, b) =>
      a.kind !== b.kind ? (a.kind === "channel" ? -1 : 1) : a.kind === "channel" ? a.label.localeCompare(b.label) : (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? ""),
    );
});

/** Unread messages across every conversation, for the sidebar count. */
export async function getUnreadMessageCount(): Promise<number> {
  try {
    return (await getConversations()).reduce((sum, c) => sum + c.unread, 0);
  } catch {
    return 0;
  }
}

export async function getChannel(id: string, userId: string): Promise<ChannelDetail | null> {
  const supabase = await createClient();
  const [{ data: channel }, { data: members }, names] = await Promise.all([
    supabase.from("chat_channels").select("id, kind, name, topic, is_private, archived_at").eq("id", id).maybeSingle(),
    supabase.from("chat_members").select("user_id, last_read_at").eq("channel_id", id).is("left_at", null),
    nameLookup(),
  ]);
  if (!channel) return null;
  const people = (members ?? []).map((m) => ({ id: m.user_id, name: names.get(m.user_id) ?? "Former colleague" })).sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
  const others = people.filter((p) => p.id !== userId).map((p) => p.name);
  return {
    id: channel.id,
    kind: channel.kind === "dm" ? "dm" : "channel",
    label: channel.kind === "dm" ? others.join(", ") || "Just you" : `#${channel.name ?? ""}`,
    name: channel.name,
    topic: channel.topic,
    isPrivate: channel.is_private,
    archived: Boolean(channel.archived_at),
    isMember: people.some((p) => p.id === userId),
    members: people,
    lastReadAt: (members ?? []).find((m) => m.user_id === userId)?.last_read_at ?? null,
  };
}

/** Open channels anyone on the team can join. */
export async function getOpenChannels(): Promise<{ id: string; name: string; topic: string | null }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("chat_channels").select("id, name, topic").eq("kind", "channel").eq("is_private", false).is("archived_at", null).order("name");
  if (error) throw new Error("Could not load the channels.");
  return data.map((c) => ({ id: c.id, name: c.name ?? "", topic: c.topic }));
}

const MESSAGE_COLUMNS =
  "id, author_id, body, created_at, edited_at, removed_at, parent_id, chat_files(id, file_name, content_type, size_bytes), chat_reactions(reaction, user_id, removed_at)";

type MessageRow = {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
  edited_at: string | null;
  removed_at: string | null;
  parent_id: string | null;
  chat_files: { id: string; file_name: string; content_type: string; size_bytes: number }[];
  chat_reactions: { reaction: string; user_id: string; removed_at: string | null }[];
};

async function shape(rows: MessageRow[], userId: string, replies: Map<string, { count: number; last: string }>): Promise<ChatMessage[]> {
  const names = await nameLookup();
  const refs = new Set<string>();
  for (const row of rows) for (const ref of row.body.match(CLINIC_REF_PATTERN) ?? []) refs.add(ref);
  const patientLinks = new Map<string, string>();
  if (refs.size > 0) {
    const supabase = await createClient();
    const { data } = await supabase.from("patient_profiles").select("id, clinic_ref").in("clinic_ref", [...refs]);
    for (const p of data ?? []) patientLinks.set(p.clinic_ref, p.id);
  }
  return rows.map((row) => {
    const live = row.chat_reactions.filter((r) => !r.removed_at && REACTION_KEYS.has(r.reaction));
    const reactions = REACTIONS.map((r) => {
      const given = live.filter((x) => x.reaction === r.key);
      return { key: r.key, count: given.length, mine: given.some((x) => x.user_id === userId), names: given.map((x) => names.get(x.user_id) ?? "Former colleague") };
    }).filter((r) => r.count > 0);
    const links: Record<string, string> = {};
    for (const ref of row.body.match(CLINIC_REF_PATTERN) ?? []) {
      const id = patientLinks.get(ref);
      if (id) links[ref] = id;
    }
    const thread = replies.get(row.id);
    return {
      id: row.id,
      authorId: row.author_id,
      authorName: names.get(row.author_id) ?? "Former colleague",
      body: row.removed_at ? "" : row.body,
      createdAt: row.created_at,
      edited: Boolean(row.edited_at),
      removed: Boolean(row.removed_at),
      parentId: row.parent_id,
      replyCount: thread?.count ?? 0,
      lastReplyAt: thread?.last ?? null,
      files: row.removed_at ? [] : row.chat_files.map((f) => ({ id: f.id, name: f.file_name, type: f.content_type, size: f.size_bytes })),
      reactions: row.removed_at ? [] : reactions,
      patientLinks: links,
    };
  });
}

/** The latest messages in a conversation (not thread replies), oldest first. */
export async function getMessages(channelId: string, userId: string, limit = 100): Promise<ChatMessage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .select(MESSAGE_COLUMNS)
    .eq("channel_id", channelId)
    .is("parent_id", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error("Could not load the messages.");
  const rows = (data as MessageRow[]).reverse();
  const replies = new Map<string, { count: number; last: string }>();
  if (rows.length > 0) {
    const { data: threadRows } = await supabase
      .from("chat_messages")
      .select("parent_id, created_at")
      .in("parent_id", rows.map((r) => r.id))
      .is("removed_at", null);
    for (const r of threadRows ?? []) {
      if (!r.parent_id) continue;
      const now = replies.get(r.parent_id);
      replies.set(r.parent_id, { count: (now?.count ?? 0) + 1, last: now && now.last > r.created_at ? now.last : r.created_at });
    }
  }
  return shape(rows, userId, replies);
}

/** A thread: its first message and the replies, oldest first. */
export async function getThread(channelId: string, parentId: string, userId: string): Promise<ChatMessage[]> {
  // The ids go into a filter string, so they must be UUIDs.
  if (!z.uuid().safeParse(channelId).success || !z.uuid().safeParse(parentId).success) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .select(MESSAGE_COLUMNS)
    .eq("channel_id", channelId)
    .or(`id.eq.${parentId},parent_id.eq.${parentId}`)
    .order("created_at", { ascending: true })
    .limit(300);
  if (error) throw new Error("Could not load the thread.");
  return shape(data as MessageRow[], userId, new Map());
}

export type SearchHit = { id: string; channelId: string; parentId: string | null; authorName: string; body: string; createdAt: string; where: string };

/** Messages containing the words, in the conversations this person can see. */
export async function searchMessages(query: string): Promise<SearchHit[]> {
  const words = query.trim().replace(/[%_,()\\]/g, " ").split(/\s+/).filter(Boolean).slice(0, 6);
  if (words.length === 0) return [];
  const supabase = await createClient();
  let request = supabase.from("chat_messages").select("id, channel_id, parent_id, author_id, body, created_at").is("removed_at", null);
  for (const word of words) request = request.ilike("body", `%${word}%`);
  const { data, error } = await request.order("created_at", { ascending: false }).limit(50);
  if (error) throw new Error("Could not search the messages.");
  const [names, conversations] = await Promise.all([nameLookup(), getConversations()]);
  const where = new Map(conversations.map((c) => [c.id, c.label]));
  const missing = [...new Set(data.map((m) => m.channel_id).filter((id) => !where.has(id)))];
  if (missing.length > 0) {
    const { data: open } = await supabase.from("chat_channels").select("id, name").in("id", missing);
    for (const c of open ?? []) where.set(c.id, `#${c.name ?? ""}`);
  }
  return data.map((m) => ({
    id: m.id,
    channelId: m.channel_id,
    parentId: m.parent_id,
    authorName: names.get(m.author_id) ?? "Former colleague",
    body: m.body,
    createdAt: m.created_at,
    where: where.get(m.channel_id) ?? "A conversation",
  }));
}
