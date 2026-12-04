import type { Metadata } from "next";
import Link from "next/link";
import { Hash } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getConversations, getOpenChannels } from "@/lib/data/messages";
import { joinChannel } from "@/lib/messages/actions";

export const metadata: Metadata = { title: "Channels · The Schoeman Clinic" };

/** Every open channel. Private channels are not listed: only their members know of them. */
export default async function BrowseChannelsPage() {
  const [channels, mine] = await Promise.all([getOpenChannels(), getConversations()]);
  const joined = new Set(mine.map((c) => c.id));

  return (
    <>
      <PageHeader eyebrow="Messages" title="Channels" description="Open channels the whole team can join.">
        <Button asChild variant="outline" size="sm">
          <Link href="/clinic/messages/new">New channel</Link>
        </Button>
      </PageHeader>
      {channels.length === 0 ? (
        <EmptyState>No open channels yet. Create the first one.</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-border rounded-card border border-surface-border bg-surface-raised">
          {channels.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <div className="type-value flex items-center gap-1.5 text-content">
                  <Hash aria-hidden className="size-4 text-content-muted" />
                  {c.name}
                </div>
                {c.topic ? <p className="type-small text-content-muted">{c.topic}</p> : null}
              </div>
              {joined.has(c.id) ? (
                <Button asChild size="sm" variant="ghost">
                  <Link href={`/clinic/messages/${c.id}`}>Open</Link>
                </Button>
              ) : (
                <form action={joinChannel}>
                  <input type="hidden" name="channel" value={c.id} />
                  <Button type="submit" size="sm" variant="outline">
                    Join
                  </Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
