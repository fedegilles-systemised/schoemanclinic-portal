"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { allowAuthAttempt } from "@/lib/auth/throttle";
import { getMessages, getThread, type ChatMessage } from "@/lib/data/messages";
import { extensionFor, fileKind } from "@/lib/files";
import { stripImageMetadata } from "@/lib/image-metadata";
import { MAX_FILES_PER_MESSAGE, MAX_MESSAGE_LENGTH, REACTIONS } from "@/lib/messages/constants";
import { createClient } from "@/lib/supabase/server";

export type MessageFormState = { error?: string; sentAt?: number };

const TOO_MANY = "Too many messages at once. Please wait a moment and try again.";
const GENERIC = "That did not go through. Please try again.";
const MAX_CHAT_FILE_BYTES = 10 * 1024 * 1024;

const uuid = z.uuid();
const uuidList = z.array(uuid).max(50);

async function requireStaff() {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.isStaff) redirect("/clinic");
  return user;
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function ids(formData: FormData, name: string): string[] {
  return formData.getAll(name).filter((v): v is string => typeof v === "string" && v.length > 0);
}

/** Database messages written for people pass through; anything else becomes the generic line. */
function readable(message: string | undefined): string {
  if (!message) return GENERIC;
  return /^[A-Z][^\n]{3,160}[.?]$/.test(message) && !/violates|constraint|relation|column|function|syntax/i.test(message) ? message : GENERIC;
}

export async function createChannel(_state: MessageFormState, formData: FormData): Promise<MessageFormState> {
  const user = await requireStaff();
  const parsed = z
    .object({ name: z.string().trim().min(1, "Give the channel a name.").max(40), topic: z.string().trim().max(250), isPrivate: z.boolean(), members: uuidList })
    .safeParse({ name: text(formData, "name"), topic: text(formData, "topic"), isPrivate: formData.get("private") === "on", members: ids(formData, "members") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC };
  if (!(await allowAuthAttempt("team-message", user.email))) return { error: TOO_MANY };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_chat_channel", {
    _name: parsed.data.name,
    // No topic goes to the database as null; the generated types cannot say so.
    _topic: (parsed.data.topic || null) as string,
    _private: parsed.data.isPrivate,
    _members: parsed.data.members,
  });
  if (error || !data) return { error: readable(error?.message) };
  revalidatePath("/clinic/messages", "layout");
  redirect(`/clinic/messages/${data}`);
}

export async function openDirectMessage(_state: MessageFormState, formData: FormData): Promise<MessageFormState> {
  const user = await requireStaff();
  const parsed = uuidList.min(1, "Choose at least one colleague.").max(8, "Choose up to eight colleagues.").safeParse(ids(formData, "people"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC };
  if (!(await allowAuthAttempt("team-message", user.email))) return { error: TOO_MANY };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_direct_message", { _people: parsed.data });
  if (error || !data) return { error: readable(error?.message) };
  revalidatePath("/clinic/messages", "layout");
  redirect(`/clinic/messages/${data}`);
}

export async function joinChannel(formData: FormData): Promise<void> {
  await requireStaff();
  const channel = uuid.safeParse(text(formData, "channel"));
  if (!channel.success) return;
  const supabase = await createClient();
  await supabase.rpc("join_chat_channel", { _channel: channel.data });
  revalidatePath("/clinic/messages", "layout");
  redirect(`/clinic/messages/${channel.data}`);
}

export async function leaveChannel(formData: FormData): Promise<void> {
  await requireStaff();
  const channel = uuid.safeParse(text(formData, "channel"));
  if (!channel.success) return;
  const supabase = await createClient();
  await supabase.rpc("leave_chat_channel", { _channel: channel.data });
  revalidatePath("/clinic/messages", "layout");
  redirect("/clinic/messages");
}

export async function addMembers(_state: MessageFormState, formData: FormData): Promise<MessageFormState> {
  const user = await requireStaff();
  const channel = uuid.safeParse(text(formData, "channel"));
  const people = uuidList.min(1, "Choose at least one colleague.").safeParse(ids(formData, "people"));
  if (!channel.success) return { error: GENERIC };
  if (!people.success) return { error: people.error.issues[0]?.message ?? GENERIC };
  if (!(await allowAuthAttempt("team-message", user.email))) return { error: TOO_MANY };
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_chat_members", { _channel: channel.data, _people: people.data });
  if (error) return { error: readable(error.message) };
  revalidatePath(`/clinic/messages/${channel.data}`);
  return { sentAt: Date.now() };
}

export async function updateChannel(_state: MessageFormState, formData: FormData): Promise<MessageFormState> {
  await requireStaff();
  const channel = uuid.safeParse(text(formData, "channel"));
  if (!channel.success) return { error: GENERIC };
  const archive = formData.get("archive") === "yes";
  const topic = archive ? null : text(formData, "topic").trim().slice(0, 250);
  const supabase = await createClient();
  // A null topic leaves it unchanged; the generated types cannot say so.
  const { error } = await supabase.rpc("update_chat_channel", { _channel: channel.data, _topic: topic as string, _archive: archive });
  if (error) return { error: readable(error.message) };
  revalidatePath("/clinic/messages", "layout");
  if (archive) redirect("/clinic/messages");
  return { sentAt: Date.now() };
}

/** Sends a message, uploading any files into the conversation's folder first. */
export async function postMessage(_state: MessageFormState, formData: FormData): Promise<MessageFormState> {
  const user = await requireStaff();
  const channel = uuid.safeParse(text(formData, "channel"));
  const parentRaw = text(formData, "parent");
  const parent = parentRaw ? uuid.safeParse(parentRaw) : null;
  if (!channel.success || (parent && !parent.success)) return { error: GENERIC };
  const body = text(formData, "body").trim();
  if (body.length > MAX_MESSAGE_LENGTH) return { error: "Use 4,000 characters or fewer." };
  const mentions = uuidList.safeParse(ids(formData, "mentions"));
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!body && files.length === 0) return { error: "Write a message or attach a file." };
  if (files.length > MAX_FILES_PER_MESSAGE) return { error: "Attach up to ten files." };
  if (files.reduce((sum, f) => sum + f.size, 0) > MAX_CHAT_FILE_BYTES) return { error: "The files come to more than 10 MB. Send them in more than one message." };
  if (!(await allowAuthAttempt("team-message", user.email))) return { error: TOO_MANY };

  const supabase = await createClient();
  const uploaded: { path: string; name: string; type: string; size: number }[] = [];
  for (const file of files) {
    if (file.size > MAX_CHAT_FILE_BYTES) return { error: `${file.name} is over 10 MB.` };
    let bytes = new Uint8Array(await file.arrayBuffer());
    const kind = fileKind(bytes);
    if (!kind) return { error: `${file.name} is not a PDF, JPEG or PNG.` };
    if (kind !== "application/pdf") {
      const clean = stripImageMetadata(bytes, kind);
      if (!clean) return { error: `${file.name} could not be read.` };
      bytes = new Uint8Array(clean);
    }
    const path = `${channel.data}/${randomUUID()}.${extensionFor(kind)}`;
    const { error } = await supabase.storage.from("chat").upload(path, bytes, { contentType: kind, upsert: false });
    if (error) return { error: "A file did not upload. Please try again." };
    uploaded.push({ path, name: file.name.slice(0, 200) || `file.${extensionFor(kind)}`, type: kind, size: bytes.byteLength });
  }

  const { error } = await supabase.rpc("post_chat_message", {
    _channel: channel.data,
    _body: body,
    // A message that is not a reply goes to the database with no parent; the generated types cannot say so.
    _parent: (parent?.success ? parent.data : null) as string,
    _mentions: mentions.success ? mentions.data : [],
    _files: uploaded,
  });
  if (error) return { error: readable(error.message) };
  revalidatePath(`/clinic/messages/${channel.data}`);
  return { sentAt: Date.now() };
}

export async function editMessage(messageId: string, body: string): Promise<{ error?: string }> {
  await requireStaff();
  const id = uuid.safeParse(messageId);
  const clean = body.trim();
  if (!id.success) return { error: GENERIC };
  if (!clean || clean.length > MAX_MESSAGE_LENGTH) return { error: "Write between 1 and 4,000 characters." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("edit_chat_message", { _message: id.data, _body: clean });
  return error ? { error: readable(error.message) } : {};
}

export async function removeMessage(messageId: string): Promise<{ error?: string }> {
  await requireStaff();
  const id = uuid.safeParse(messageId);
  if (!id.success) return { error: GENERIC };
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_chat_message", { _message: id.data });
  return error ? { error: readable(error.message) } : {};
}

const reactionKey = z.enum(REACTIONS.map((r) => r.key) as [string, ...string[]]);

export async function toggleReaction(messageId: string, reaction: string): Promise<{ error?: string }> {
  await requireStaff();
  const id = uuid.safeParse(messageId);
  const key = reactionKey.safeParse(reaction);
  if (!id.success || !key.success) return { error: GENERIC };
  const supabase = await createClient();
  const { error } = await supabase.rpc("toggle_chat_reaction", { _message: id.data, _reaction: key.data });
  return error ? { error: readable(error.message) } : {};
}

/**
 * The live view: the open conversation (or thread) as it is now. Called every few seconds while the
 * tab is visible; marks the conversation read, as the person is looking at it.
 */
export async function refreshConversation(channelId: string, threadId: string | null): Promise<{ messages: ChatMessage[]; thread: ChatMessage[] | null } | null> {
  const user = await requireStaff();
  const channel = uuid.safeParse(channelId);
  const thread = threadId ? uuid.safeParse(threadId) : null;
  if (!channel.success || (thread && !thread.success)) return null;
  const supabase = await createClient();
  try {
    const [messages, threadMessages] = await Promise.all([
      getMessages(channel.data, user.id),
      thread?.success ? getThread(channel.data, thread.data, user.id) : Promise.resolve(null),
    ]);
    await supabase.rpc("mark_chat_read", { _channel: channel.data });
    return { messages, thread: threadMessages };
  } catch {
    return null;
  }
}
