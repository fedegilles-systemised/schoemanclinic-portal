import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AskBox } from "@/components/ai/ask-box";
import { LibraryForm } from "@/components/library/library-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { isAssistantOn } from "@/lib/ai/claude";
import { LIBRARY_KINDS, type LibraryKind } from "@/lib/ai/library";
import { getCurrentUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { pendingClient } from "@/lib/supabase/pending";

export const metadata: Metadata = { title: "Library · Clinic Hub" };
export const maxDuration = 120;

/** The clinic's own knowledge: protocols, guides, example letters and research, which the assistant draws on. */
export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ kind?: string; q?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.isStaff) redirect("/clinic");
  const query = await searchParams;
  const kind = query.kind && query.kind in LIBRARY_KINDS ? (query.kind as LibraryKind) : null;
  const term = (query.q ?? "").trim().slice(0, 80);
  const supabase = await pendingClient();
  let select = supabase.from("library_documents").select("id, title, kind, tags, use_for_ai, updated_at").is("archived_at", null).order("updated_at", { ascending: false }).limit(300);
  if (kind) select = select.eq("kind", kind);
  if (term) select = select.ilike("title", `%${term.replace(/[%_]/g, "")}%`);
  const { data } = await select;
  const docs = data ?? [];
  const keeps = user.roles.some((r) => r === "doctor" || r === "admin");

  return (
    <>
      <PageHeader eyebrow="Clinical" title="Clinic " accent="library" description="The clinic's protocols, guides, example letters and research. The assistant uses what is marked for it in letter drafts and answers, and cites it." />

      {isAssistantOn() ? (
        <section aria-labelledby="ask-library" className="mb-10 flex flex-col gap-3">
          <SectionHeader id="ask-library" title="Ask the " accent="library" />
          <AskBox mode="library" placeholder="What does our protocol say about starting oestradiol after 60?" />
        </section>
      ) : null}

      <nav aria-label="Kind" className="mb-4 flex flex-wrap items-center gap-2">
        <Link href="/clinic/library" aria-current={kind ? undefined : "page"} className="type-small">
          All
        </Link>
        {(Object.keys(LIBRARY_KINDS) as LibraryKind[]).map((k) => (
          <Link key={k} href={`/clinic/library?kind=${k}`} aria-current={kind === k ? "page" : undefined} className="type-small">
            {LIBRARY_KINDS[k]}
          </Link>
        ))}
        <form action="/clinic/library" className="ml-auto">
          {kind ? <input type="hidden" name="kind" value={kind} /> : null}
          <input type="search" name="q" defaultValue={term} aria-label="Search titles" placeholder="Search titles" className="type-table h-control-sm rounded-control border border-surface-border bg-surface-raised px-3" />
        </form>
      </nav>

      {docs.length === 0 ? (
        <EmptyState>{term || kind ? "Nothing matches." : "The library is empty. Add the clinic's protocols, guides and example letters so the assistant writes and answers the clinic's way."}</EmptyState>
      ) : (
        <ul className="mb-10 flex flex-col divide-y divide-surface-border overflow-hidden rounded-card border border-surface-border bg-surface-raised">
          {docs.map((d) => (
            <li key={d.id}>
              <Link href={`/clinic/library/${d.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-content no-underline hover:bg-surface-sunken">
                <span className="min-w-0">
                  <span className="type-value block">{d.title}</span>
                  <span className="type-small block text-content-muted">
                    {LIBRARY_KINDS[d.kind as LibraryKind] ?? d.kind} · updated {formatDate(d.updated_at)}
                    {d.tags.length ? ` · ${d.tags.join(", ")}` : ""}
                  </span>
                </span>
                {d.use_for_ai ? null : <Badge variant="outline">Not used by the assistant</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {keeps ? (
        <Card>
          <CardHeader>
            <CardTitle>Add to the library</CardTitle>
          </CardHeader>
          <CardContent>
            <LibraryForm />
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}
