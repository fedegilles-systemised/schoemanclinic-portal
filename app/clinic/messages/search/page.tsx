import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { searchMessages } from "@/lib/data/messages";
import { formatDate, formatTime } from "@/lib/format";

export const metadata: Metadata = { title: "Search messages · The Schoeman Clinic" };

/** Messages with every word searched for, in the conversations this person can see. */
export default async function SearchMessagesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { q = "" } = await searchParams;
  const query = q.slice(0, 120);
  const hits = query.trim() ? await searchMessages(query) : [];

  return (
    <>
      <PageHeader eyebrow="Messages" title="Search" description={query.trim() ? `${hits.length === 50 ? "The latest 50" : hits.length} ${hits.length === 1 ? "message" : "messages"} for "${query.trim()}".` : "Type in the search box to find a message."} />
      {query.trim() && hits.length === 0 ? <EmptyState>Nothing found. Try fewer or different words.</EmptyState> : null}
      <ul className="flex flex-col gap-3">
        {hits.map((hit) => (
          <li key={hit.id}>
            <Link
              href={`/clinic/messages/${hit.channelId}${hit.parentId ? `?thread=${hit.parentId}` : ""}`}
              prefetch={false}
              className="block rounded-card border border-surface-border bg-surface-raised px-5 py-4 text-content no-underline hover:border-secondary-border"
            >
              <div className="type-small flex flex-wrap gap-x-2 text-content-muted">
                <span className="type-value text-content">{hit.authorName}</span>
                <span>in {hit.where}</span>
                <span>
                  {formatDate(hit.createdAt)}, {formatTime(hit.createdAt)}
                </span>
              </div>
              <p className="type-body mt-1 line-clamp-3 whitespace-pre-wrap">{hit.body}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
