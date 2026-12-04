import type { Metadata } from "next";

import { NewDirectMessageForm } from "@/components/messages/forms";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getStaffPeople } from "@/lib/data/messages";

export const metadata: Metadata = { title: "New direct message · The Schoeman Clinic" };

export default async function NewDirectMessagePage() {
  const [user, people] = await Promise.all([getCurrentUser(), getStaffPeople()]);
  return (
    <>
      <PageHeader eyebrow="Messages" title="Message a colleague" description="Choose one colleague, or a few for a small group." />
      <NewDirectMessageForm people={people.filter((p) => p.id !== user?.id)} />
    </>
  );
}
