import { readFile } from "node:fs/promises";
import path from "node:path";

import type { Metadata } from "next";

import { KnowledgeBaseShell, requireKnowledgeBaseReader } from "@/components/knowledge-base/page-shell";

export const metadata: Metadata = {
  title: "Messages · The Schoeman Clinic",
  description: "Every email and WhatsApp message Clinic Hub sends, when, and the wording.",
  robots: { index: false, follow: false },
};

export default async function MessagesPage() {
  await requireKnowledgeBaseReader("/knowledge-base/messages");
  const source = await readFile(path.join(process.cwd(), "content", "messages.md"), "utf8");

  return (
    <KnowledgeBaseShell
      activePath="/knowledge-base/messages"
      source={source}
      titleBefore="Every message, "
      titleAccent="when and what"
      intro="When each email and WhatsApp message is sent, to whom, and the exact wording, so you can change any of it."
    />
  );
}
