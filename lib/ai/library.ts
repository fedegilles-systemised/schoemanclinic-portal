import "server-only";

import { pendingClient } from "@/lib/supabase/pending";

export type LibraryKind = "protocol" | "guide" | "example_letter" | "research" | "other";

export const LIBRARY_KINDS: Record<LibraryKind, string> = {
  protocol: "Protocol",
  guide: "Guide",
  example_letter: "Example letter",
  research: "Research",
  other: "Other",
};

/** Library documents marked for the assistant, newest first, read through the person's session. */
export async function libraryForAi(kinds?: LibraryKind[], budgetChars = 400_000): Promise<{ id: string; title: string; kind: string; body: string; source: string | null }[]> {
  const supabase = await pendingClient();
  let query = supabase
    .from("library_documents")
    .select("id, title, kind, body, source")
    .eq("use_for_ai", true)
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (kinds?.length) query = query.in("kind", kinds);
  const { data } = await query;
  const out: { id: string; title: string; kind: string; body: string; source: string | null }[] = [];
  let used = 0;
  for (const d of data ?? []) {
    if (used + d.body.length > budgetChars) continue;
    used += d.body.length;
    out.push(d);
  }
  return out;
}

/** The library as one block of text for the model, each document tagged so answers can cite it. */
export function libraryBlock(docs: { id: string; title: string; kind: string; body: string; source: string | null }[], prefix = "K"): { text: string; ids: Map<string, string> } {
  const ids = new Map<string, string>();
  const text = docs
    .map((d, i) => {
      const tag = `${prefix}${i + 1}`;
      ids.set(tag, d.id);
      return `<document id="${tag}" kind="${d.kind}" title="${d.title.replace(/"/g, "'")}"${d.source ? ` source="${d.source.replace(/"/g, "'")}"` : ""}>\n${d.body}\n</document>`;
    })
    .join("\n\n");
  return { text, ids };
}
