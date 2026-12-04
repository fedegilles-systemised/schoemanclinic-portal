import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { FollowUpList } from "@/components/follow-up/follow-up-list";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { addDays, dayHeading, isDay, todayInLondon } from "@/lib/calendar/time";
import { getDiaryPeople } from "@/lib/data/diary";
import { getFollowUpDay } from "@/lib/data/follow-up";
import { getMyStaffId } from "@/lib/data/patient-record";

export const metadata: Metadata = { title: "Follow-up · Clinic Hub" };

/**
 * After the consultation: each day's appointments and the five things to finish for each (letter,
 * tasks, prescription, referral, special investigations). Replaces the clinic's separate tracker.
 */
export default async function FollowUpPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.isStaff) redirect("/clinic");
  const query = await searchParams;
  const today = todayInLondon();
  const date = isDay(query.date) ? query.date : today;

  const [appointments, people, myStaffId] = await Promise.all([getFollowUpDay(date), getDiaryPeople(), getMyStaffId(user.id)]);
  const clinicianNames = Object.fromEntries(people.clinicians.map((c) => [c.staffId, c.name]));
  const isClinician = user.roles.some((r) => r === "doctor" || r === "nurse" || r === "health_coach");

  return (
    <>
      <PageHeader eyebrow="Follow-up" title={`${dayHeading(date)} `} description="What is left to do after each appointment. Changes save as you go." />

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

      <FollowUpList key={date} appointments={appointments} clinicianNames={clinicianNames} myStaffId={isClinician ? myStaffId : null} />
    </>
  );
}
