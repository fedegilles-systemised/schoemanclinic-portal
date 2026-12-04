import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getConversations } from "@/lib/data/messages";

export const metadata: Metadata = { title: "Messages · The Schoeman Clinic" };

/** The start of messages: choose a conversation from the list, or start one. */
export default async function MessagesPage() {
  const conversations = await getConversations();

  return (
    <>
      <PageHeader eyebrow="Messages" title="Team messages" description={
          conversations.length > 0
            ? "Choose a conversation, or start a new one. Only staff can see messages; private channels and direct messages are for the people in them."
            : "Talk to the team in channels, or one to one. Only staff can see messages; private channels and direct messages are for the people in them."
        }
      />
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/clinic/messages/browse">Browse channels</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/clinic/messages/new">New channel</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/clinic/messages/direct">Message a colleague</Link>
        </Button>
      </div>
    </>
  );
}
