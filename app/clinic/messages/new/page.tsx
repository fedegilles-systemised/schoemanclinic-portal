import type { Metadata } from "next";

import { NewChannelForm } from "@/components/messages/forms";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getStaffPeople } from "@/lib/data/messages";

export const metadata: Metadata = { title: "New channel · The Schoeman Clinic" };

export default async function NewChannelPage() {
  const [user, people] = await Promise.all([getCurrentUser(), getStaffPeople()]);
  return (
    <>
      <PageHeader eyebrow="Messages" title="New channel" description="An open channel is visible to the whole team, who can join it. A private channel is for the people you add." />
      <NewChannelForm people={people.filter((p) => p.id !== user?.id)} />
    </>
  );
}
