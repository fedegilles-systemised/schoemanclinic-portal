"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";

import { Composer } from "@/components/messages/composer";
import { MessageItem } from "@/components/messages/message-item";
import { Button } from "@/components/ui/button";
import type { ChatMessage, ChatPerson } from "@/lib/data/messages";
import { formatLongDate } from "@/lib/format";
import { POLL_MS } from "@/lib/messages/constants";
import { cn } from "@/lib/utils";

function dayOf(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date(iso));
}

function MessageList({
  messages,
  meId,
  members,
  canAct,
  onReply,
  onChanged,
  emptyText,
  newAfter = null,
}: {
  /** Messages from others after this moment are new to the reader: a line marks where they start. */
  newAfter?: string | null;
  messages: ChatMessage[];
  meId: string;
  members: ChatPerson[];
  canAct: boolean;
  onReply?: (id: string) => void;
  onChanged: () => void;
  emptyText: string;
}) {
  const names = members.map((m) => m.name);
  if (messages.length === 0) return <p className="type-small px-3 py-6 text-content-muted">{emptyText}</p>;
  const firstNew = newAfter ? messages.findIndex((m) => m.authorId !== meId && Date.parse(m.createdAt) > Date.parse(newAfter)) : -1;
  return (
    <div className="flex flex-col">
      {messages.map((message, index) => {
        const previous = messages[index - 1];
        const newDay = !previous || dayOf(previous.createdAt) !== dayOf(message.createdAt);
        const isFirstNew = index === firstNew;
        // Same person, within five minutes, nothing between: shown as one block, as chat apps do.
        const grouped =
          !newDay &&
          !isFirstNew &&
          previous !== undefined &&
          previous.authorId === message.authorId &&
          !previous.removed &&
          previous.replyCount === 0 &&
          Date.parse(message.createdAt) - Date.parse(previous.createdAt) < 5 * 60_000;
        return (
          <React.Fragment key={message.id}>
            {isFirstNew ? (
              <div className="my-2 flex items-center gap-3 px-3" role="separator" aria-label="New messages">
                <span className="h-px flex-1 bg-status-danger" />
                <span className="type-eyebrow text-status-danger">New</span>
              </div>
            ) : null}
            {newDay ? (
              <div className="my-3 flex items-center gap-3 px-3" role="separator">
                <span className="h-px flex-1 bg-surface-border" />
                <span className="type-eyebrow text-content-muted">{formatLongDate(message.createdAt)}</span>
                <span className="h-px flex-1 bg-surface-border" />
              </div>
            ) : null}
            <MessageItem
              message={message}
              meId={meId}
              memberNames={names}
              canAct={canAct}
              onReply={onReply ? () => onReply(message.id) : undefined}
              onChanged={onChanged}
              grouped={grouped}
            />
          </React.Fragment>
        );
      })}
    </div>
  );
}

/**
 * An open conversation: its messages, the thread beside it when one is open, and the box to write
 * in. It checks for changes every few seconds while the tab is in view.
 */
function Conversation({
  channelId,
  label,
  meId,
  members,
  canPost,
  initialMessages,
  initialThread,
  threadId,
  lastReadAt = null,
}: {
  lastReadAt?: string | null;
  channelId: string;
  label: string;
  meId: string;
  members: ChatPerson[];
  canPost: boolean;
  initialMessages: ChatMessage[];
  initialThread: ChatMessage[] | null;
  threadId: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  // The latest fetch counts only while the page's own data is unchanged; a navigation brings new data.
  const [fetched, setFetched] = React.useState<{
    base: ChatMessage[];
    baseThread: ChatMessage[] | null;
    messages: ChatMessage[];
    thread: ChatMessage[] | null;
  } | null>(null);
  const live = fetched && fetched.base === initialMessages && fetched.baseThread === initialThread ? fetched : null;
  const messages = live?.messages ?? initialMessages;
  const thread = live ? live.thread : initialThread;
  const listRef = React.useRef<HTMLDivElement>(null);
  const atBottom = React.useRef(true);
  const busy = React.useRef(false);

  const refresh = React.useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const response = await fetch(`/api/clinic/messages/${channelId}${threadId ? `?thread=${threadId}` : ""}`, { method: "POST", cache: "no-store" });
      // Signed out or timed out: reload, so the person is sent to sign in rather than left looking at the page.
      if (response.status === 401 || response.redirected) {
        window.location.reload();
        return;
      }
      const next = response.ok ? ((await response.json()) as { messages: ChatMessage[]; thread: ChatMessage[] | null } | null) : null;
      if (next) setFetched({ base: initialMessages, baseThread: initialThread, messages: next.messages, thread: next.thread });
    } catch {
      // A dropped request is tried again on the next tick.
    } finally {
      busy.current = false;
    }
  }, [channelId, threadId, initialMessages, initialThread]);

  React.useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  // Stay at the newest message unless the reader has scrolled up to read earlier ones.
  React.useLayoutEffect(() => {
    const el = listRef.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const openThread = (id: string) => router.push(`${pathname}?thread=${id}`, { scroll: false });
  const closeThread = () => router.push(pathname, { scroll: false });
  const parent = thread?.[0];

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <section aria-label={`Messages in ${label}`} className={cn("flex min-w-0 flex-1 flex-col", thread && "hidden xl:flex")}>
        <div
          ref={listRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="min-h-0 flex-1 overflow-y-auto py-2"
        >
          <MessageList
            messages={messages}
            meId={meId}
            members={members}
            canAct={canPost}
            onReply={openThread}
            onChanged={refresh}
            newAfter={lastReadAt}
            emptyText="No messages yet. Say hello."
          />
        </div>
        {canPost ? (
          <div className="pt-3">
            <Composer channelId={channelId} members={members} meId={meId} placeholder={`Message ${label}`} onSent={refresh} />
          </div>
        ) : null}
      </section>

      {thread ? (
        <aside aria-label="Thread" className="flex min-w-0 flex-1 flex-col border-surface-border xl:max-w-md xl:flex-none xl:basis-[26rem] xl:border-l xl:pl-4">
          <div className="flex items-center justify-between pb-2">
            <h2 className="type-card-title">Thread</h2>
            <Button size="icon" variant="ghost" aria-label="Close the thread" className="size-control-sm" onClick={closeThread}>
              <X aria-hidden />
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {parent ? (
              <>
                <MessageItem message={parent} meId={meId} memberNames={members.map((m) => m.name)} canAct={canPost} onChanged={refresh} />
                <div className="type-eyebrow my-2 px-3 text-content-muted">
                  {thread.length - 1} {thread.length - 1 === 1 ? "reply" : "replies"}
                </div>
                <MessageList messages={thread.slice(1)} meId={meId} members={members} canAct={canPost} onChanged={refresh} emptyText="No replies yet." />
              </>
            ) : (
              <p className="type-small px-3 text-content-muted">That thread could not be found.</p>
            )}
          </div>
          {canPost && parent && !parent.removed ? (
            <div className="pt-3">
              <Composer channelId={channelId} parentId={parent.id} members={members} meId={meId} placeholder="Reply in the thread" onSent={refresh} />
            </div>
          ) : null}
        </aside>
      ) : null}
    </div>
  );
}

export { Conversation };
