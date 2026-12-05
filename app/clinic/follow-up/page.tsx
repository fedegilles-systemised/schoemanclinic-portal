import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { FollowUpList } from "@/components/follow-up/follow-up-list";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { addDays, dayHeading, isDay, todayInLondon } from "@/lib/calendar/time";
import { getDiaryPeople } from "@/lib/data/diary";
import { getFollowUpDay, getFollowUpOutstanding } from "@/lib/data/follow-up";
import { isAssistantOn } from "@/lib/ai/claude";
import { getMyStaffId } from "@/lib/data/patient-record";

export const metadata: Metadata = { title: "Follow-up · Clinic Hub" };
// A suggestion from the note can take up to a minute.
export const maxDuration = 120;

/**
 * After the consultation: each day's appointments and the five things to finish for each (letter,
 * tasks, prescription, referral, special investigations). Replaces the clinic's separate tracker.
 */
export default async function FollowUpPage({ searchParams }: { searchParams: Promise<{ date?: string; show?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.isStaff) redirect("/clinic");
  const query = await searchParams;
  const today = todayInLondon();
  const date = isDay(query.date) ? query.date : today;

  const outstanding = query.show === "outstanding";
  const [appointments, people, myStaffId] = await Promise.all([outstanding ? getFollowUpOutstanding(today) : getFollowUpDay(date), getDiaryPeople(), getMyStaffId(user.id)]);
  const clinicianNames = Object.fromEntries(people.clinicians.map((c) => [c.staffId, c.name]));
  const isClinician = user.roles.some((r) => r === "doctor" || r === "nurse" || r === "health_coach");

  return (
    <>
      <PageHeader
        eyebrow="Follow-up"
        title={outstanding ? "Still to " : `${dayHeading(date)} `}
        accent={outstanding ? "do" : undefined}
        description={outstanding ? "Appointments in the last two weeks with a step not yet done. Changes save as you go." : "What is left to do after each appointment. Changes save as you go."}
      >
        <Button asChild size="sm" variant="outline">
          <Link href={outstanding ? "/clinic/follow-up" : "/clinic/follow-up?show=outstanding"}>{outstanding ? "Back to today" : "Everything still to do"}</Link>
        </Button>
      </PageHeader>

      {outstanding ? null : (
      <nav aria-label="Day" className="mb-4 flex items-center gap-1">
        <Link href={`/clinic/follow-up?date=${addDays(date, -1)}`} className="flex size-control-sm items-center justify-center text-content hover:bg-surface-selected" aria-label="Previous day">
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
        <Link href="/clinic/follow-up" aria-current={date === today ? "date" : undefined} className="type-button-label px-3 py-2 text-content no-underline hover:bg-surface-selected">
          Today
        </Link>
        <Link href={`/clinic/follow-up?date=${addDays(date, 1)}`} className="flex size-control-sm items-center justify-center text-content hover:bg-surface-selected" aria-label="Next day">
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </nav>

      )}

      <FollowUpList key={outstanding ? "outstanding" : date} showDate={outstanding} canSuggest={isAssistantOn() && isClinician} appointments={appointments} clinicianNames={clinicianNames} myStaffId={isClinician ? myStaffId : null} />
    </>
  );
}
