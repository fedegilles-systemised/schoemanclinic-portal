import { redirect } from "next/navigation";

import { ConversationList } from "@/components/messages/conversation-list";
import { getCurrentUser } from "@/lib/auth/session";
import { getConversations } from "@/lib/data/messages";

/** Team messages: the conversation list beside whichever conversation or form is open. Staff only. */
export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.isStaff) redirect("/clinic");
  const conversations = await getConversations();

  return (
    <div className="grid gap-6 shell:grid-cols-[15rem_minmax(0,1fr)]">
      <ConversationList conversations={conversations} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
