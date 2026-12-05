import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AskBox } from "@/components/ai/ask-box";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { isAssistantOn } from "@/lib/ai/claude";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Ask · Clinic Hub" };
export const maxDuration = 120;

/** Questions across the clinic's patients, answered from fixed lookups the person may make. */
export default async function AskPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.roles.some((r) => r === "doctor" || r === "nurse" || r === "health_coach")) redirect("/clinic");
  return (
    <>
      <PageHeader
        eyebrow="Clinical"
        title="Ask across "
        accent="patients"
        description="Find patients by their latest results, current medicines and supplements, diagnoses, or bloods still missing before an appointment. For one patient, ask on their record."
      />
      {isAssistantOn() ? (
        <AskBox mode="panel" placeholder="Which patients on HRT have a ferritin under 30?" />
      ) : (
        <EmptyState>The assistant is switched off until the clinic&apos;s Anthropic account is set up.</EmptyState>
      )}
    </>
  );
}
