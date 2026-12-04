import type { Metadata } from "next";
import Link from "next/link";
import { Hash, Lock, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getConversations } from "@/lib/data/messages";
import { formatDate, formatTime } from "@/lib/format";
import { todayInLondon, londonParts } from "@/lib/calendar/time";

export const metadata: Metadata = { title: "Messages · The Schoeman Clinic" };

function when(iso: string): string {
  return londonParts(iso).day === todayInLondon() ? formatTime(iso) : formatDate(iso);
}

/** The start of messages: what is unread, then the latest conversations, and ways to start one. */
export default async function MessagesPage() {
  const conversations = await getConversations();
  const unread = conversations.filter((c) => c.unread > 0).sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? ""));
  const recent = conversations
    .filter((c) => c.unread === 0 && c.lastMessageAt)
    .sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? ""))
    .slice(0, 6);

  const row = (c: (typeof conversations)[number]) => {
    const Icon = c.kind === "dm" ? Users : c.isPrivate ? Lock : Hash;
    return (
      <li key={c.id}>
        <Link
          href={`/clinic/messages/${c.id}`}
          prefetch={false}
          className="flex items-center gap-3 px-4 py-3 text-content no-underline hover:bg-surface-sunken"
        >
          <Icon aria-hidden className="size-4 shrink-0 text-content-muted" />
          <span className="min-w-0 flex-1">
            <span className={c.unread > 0 ? "type-value block truncate" : "type-body block truncate"}>{c.kind === "dm" ? c.label : c.label.replace(/^#/, "")}</span>
            {c.topic ? <span className="type-small block truncate text-content-muted">{c.topic}</span> : null}
          </span>
          {c.lastMessageAt ? <span className="type-small shrink-0 text-content-muted">{when(c.lastMessageAt)}</span> : null}
          {c.unread > 0 ? (
            <Badge>
              {c.unread}
              <span className="sr-only"> unread</span>
            </Badge>
          ) : null}
        </Link>
      </li>
    );
  };

  return (
    <>
      <PageHeader
        eyebrow="Inbox"
        title="Team messages"
        description="Talk to the team in channels, or one to one. Only staff can see messages; private channels and direct messages are for the people in them."
      >
        <Button asChild size="sm" variant="outline">
          <Link href="/clinic/messages/direct">Message a colleague</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href="/clinic/messages/new">New channel</Link>
        </Button>
      </PageHeader>

      <section aria-labelledby="unread-heading" className="mb-8">
        <h2 id="unread-heading" className="type-eyebrow mb-2 text-content-muted">
          Unread
        </h2>
        {unread.length > 0 ? (
          <ul className="divide-y divide-surface-border overflow-hidden rounded-card border border-surface-border bg-surface-raised">{unread.map(row)}</ul>
        ) : (
          <EmptyState>{conversations.length === 0 ? "No conversations yet." : "You are up to date."}</EmptyState>
        )}
      </section>

      {recent.length > 0 ? (
        <section aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="type-eyebrow mb-2 text-content-muted">
            Recent
          </h2>
          <ul className="divide-y divide-surface-border overflow-hidden rounded-card border border-surface-border bg-surface-raised">{recent.map(row)}</ul>
        </section>
      ) : conversations.length === 0 ? (
        <Button asChild>
          <Link href="/clinic/messages/browse">Browse channels</Link>
        </Button>
      ) : null}
    </>
  );
}
