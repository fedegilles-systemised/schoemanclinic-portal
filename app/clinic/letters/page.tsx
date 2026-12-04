import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { listClinicLetters } from "@/lib/data/letters";
import { getMyStaffId } from "@/lib/data/patient-record";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Letters · Clinic Hub" };

type Show = "drafts" | "signed" | "all";

/** Every letter the person may open, newest change first. A new letter starts from the patient's record. */
export default async function LettersPage({ searchParams }: { searchParams: Promise<{ show?: string; mine?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.isStaff) redirect("/clinic");
  const query = await searchParams;
  const show: Show = query.show === "signed" || query.show === "all" ? query.show : "drafts";
  const isDoctor = user.roles.includes("doctor");
  const mine = isDoctor && query.mine !== "0";

  const myStaffId = await getMyStaffId(user.id);
  const all = await listClinicLetters(myStaffId);
  const letters = all.filter((l) => (show === "all" || (show === "drafts" ? l.status === "draft" : l.status === "signed")) && (!mine || l.mine));
  const href = (changes: Partial<{ show: Show; mine: string }>) => {
    const params = new URLSearchParams({ show, ...(isDoctor ? { mine: mine ? "1" : "0" } : {}), ...changes });
    return `/clinic/letters?${params.toString()}`;
  };

  return (
    <>
      <PageHeader eyebrow="Clinical" title="Letters " description="Drafts to finish and signed letters, across every patient. To start a letter, open the patient's record or the day's follow-up list." />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav aria-label="Show" className="flex gap-1">
          {(["drafts", "signed", "all"] as const).map((s) => (
            <Link
              key={s}
              href={href({ show: s })}
              aria-current={s === show ? "page" : undefined}
              className={cn("type-button-label border px-3 py-2 no-underline", s === show ? "border-primary bg-primary text-primary-content" : "border-surface-border text-content hover:border-secondary-border")}
            >
              {s === "drafts" ? "Drafts" : s === "signed" ? "Signed" : "All"}
            </Link>
          ))}
        </nav>
        {isDoctor ? (
          <Link href={href({ mine: mine ? "0" : "1" })} className="type-small">
            {mine ? "Show everyone's letters" : "Show only mine"}
          </Link>
        ) : null}
      </div>

      {letters.length === 0 ? (
        <EmptyState>{show === "drafts" ? "No drafts waiting." : "No letters yet."}</EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-border border border-surface-border bg-surface-raised">
          {letters.map((letter) => (
            <li key={letter.id}>
              <Link
                href={`/clinic/patients/${letter.patientId}/letters/${letter.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-content no-underline hover:bg-surface-sunken"
              >
                <span className="min-w-0">
                  <span className="type-value block">{letter.patientName}</span>
                  <span className="type-small block text-content-muted">
                    {formatDate(letter.letterDate)} · {letter.title} · {letter.clinicRef}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="type-small text-content-muted">{letter.authorName}</span>
                  {letter.status === "signed" ? (
                    <Badge variant="neutral">
                      <Lock className="size-3" aria-hidden /> Signed
                    </Badge>
                  ) : (
                    <Badge variant="outline">Draft</Badge>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
