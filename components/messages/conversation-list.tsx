"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Hash, Lock, Plus, Search, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Conversation } from "@/lib/data/messages";
import { cn } from "@/lib/utils";

function Row({ conversation, current }: { conversation: Conversation; current: boolean }) {
  const Icon = conversation.kind === "dm" ? Users : conversation.isPrivate ? Lock : Hash;
  const label = conversation.kind === "dm" ? conversation.label : conversation.label.replace(/^#/, "");
  return (
    <Link
      href={`/clinic/messages/${conversation.id}`}
      prefetch={false}
      aria-current={current ? "page" : undefined}
      className={cn(
        "type-table flex h-nav-row items-center gap-2.5 rounded-control px-3 text-content-muted no-underline transition-colors duration-150 ease-out hover:bg-surface-sunken hover:text-content",
        current && "bg-surface-selected text-content",
        conversation.unread > 0 && "font-semibold text-content",
      )}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {conversation.unread > 0 ? (
        <Badge>
          {conversation.unread}
          <span className="sr-only"> unread</span>
        </Badge>
      ) : null}
    </Link>
  );
}

/** Channels and direct messages, beside the open conversation. */
function ConversationList({ conversations }: { conversations: Conversation[] }) {
  const pathname = usePathname();
  const [filter, setFilter] = React.useState("");
  const needle = filter.trim().toLowerCase();
  const shown = needle ? conversations.filter((c) => c.label.toLowerCase().includes(needle) || (c.topic ?? "").toLowerCase().includes(needle)) : conversations;
  const channels = shown.filter((c) => c.kind === "channel");
  const direct = shown.filter((c) => c.kind === "dm");
  const inConversation = /^\/clinic\/messages\/(?!new|direct|browse|search)[^/]+/.test(pathname);

  return (
    <nav aria-label="Conversations" className={cn("flex flex-col gap-5", inConversation && "hidden shell:flex")}>
      <form action="/clinic/messages/search" className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-content-muted" />
        <input
          type="search"
          name="q"
          aria-label="Find a conversation, or press Enter to search messages"
          placeholder="Find or search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="type-table h-control-sm w-full rounded-control border border-surface-border bg-surface-raised pr-3 pl-9 text-content placeholder:text-content-muted focus:border-secondary-border"
        />
        {needle ? (
          <p className="type-small px-3 pt-1.5 text-content-muted" aria-live="polite">
            {shown.length === 0 ? "No conversation matches. " : ""}Press Enter to search messages.
          </p>
        ) : null}
      </form>

      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between px-3 pb-1">
          <span className="type-eyebrow text-content-muted">Channels</span>
          <Link href="/clinic/messages/new" prefetch={false} aria-label="New channel" className="grid size-6 place-items-center text-content-muted hover:text-content">
            <Plus aria-hidden className="size-4" />
          </Link>
        </div>
        {channels.map((c) => (
          <Row key={c.id} conversation={c} current={pathname === `/clinic/messages/${c.id}`} />
        ))}
        {needle ? null : (
          <Link href="/clinic/messages/browse" prefetch={false} className="type-small px-3 py-1.5 text-secondary">
            Browse channels
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between px-3 pb-1">
          <span className="type-eyebrow text-content-muted">Direct messages</span>
          <Link href="/clinic/messages/direct" prefetch={false} aria-label="New direct message" className="grid size-6 place-items-center text-content-muted hover:text-content">
            <Plus aria-hidden className="size-4" />
          </Link>
        </div>
        {direct.map((c) => (
          <Row key={c.id} conversation={c} current={pathname === `/clinic/messages/${c.id}`} />
        ))}
        {direct.length === 0 && !needle ? (
          <Link href="/clinic/messages/direct" prefetch={false} className="type-small px-3 py-1.5 text-secondary">
            Message a colleague
          </Link>
        ) : null}
      </div>
    </nav>
  );
}

export { ConversationList };
