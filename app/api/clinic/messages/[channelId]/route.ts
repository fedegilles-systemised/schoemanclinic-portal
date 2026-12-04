import { type NextRequest } from "next/server";
import { z } from "zod";

import { getMessages, getThread } from "@/lib/data/messages";
import { json, staffFromOwnPage } from "@/lib/http/clinic-route";
import { createClient } from "@/lib/supabase/server";

const uuid = z.uuid();

/**
 * The live view of a team conversation (and its open thread, `?thread=`), as it is now. Called every
 * few seconds while the tab is in view; marks the conversation read, as the person is looking at it.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ channelId: string }> }) {
  const user = await staffFromOwnPage(request);
  if (!("id" in user)) return user;
  const channel = uuid.safeParse((await params).channelId);
  const threadRaw = request.nextUrl.searchParams.get("thread");
  const thread = threadRaw ? uuid.safeParse(threadRaw) : null;
  if (!channel.success || (thread && !thread.success)) return json(null, 400);
  try {
    const [messages, threadMessages] = await Promise.all([
      getMessages(channel.data, user.id),
      thread?.success ? getThread(channel.data, thread.data, user.id) : Promise.resolve(null),
    ]);
    const supabase = await createClient();
    await supabase.rpc("mark_chat_read", { _channel: channel.data });
    return json({ messages, thread: threadMessages });
  } catch {
    return json(null, 500);
  }
}
