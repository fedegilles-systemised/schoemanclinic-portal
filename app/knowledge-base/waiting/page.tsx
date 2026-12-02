import { readFile } from "node:fs/promises";
import path from "node:path";

import type { Metadata } from "next";

import { KnowledgeBaseShell, requireKnowledgeBaseReader } from "@/components/knowledge-base/page-shell";

export const metadata: Metadata = {
  title: "Waiting for you · The Schoeman Clinic",
  description: "What the clinic needs to answer or send, in order of priority.",
  robots: { index: false, follow: false },
};

export default async function WaitingPage() {
  await requireKnowledgeBaseReader("/knowledge-base/waiting");
  const source = await readFile(path.join(process.cwd(), "content", "waiting.md"), "utf8");

  return (
    <KnowledgeBaseShell
      activePath="/knowledge-base/waiting"
      source={source}
      titleBefore="Waiting for "
      titleAccent="you"
      intro="The one list of what we need from you, in order of priority. Everything else in the knowledge base is information."
    />
  );
}
