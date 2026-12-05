"use client";

import { usePathname } from "next/navigation";

/** Each area's line above the page title, by the sidebar section it sits in. */
const CRUMBS: readonly [string, string][] = [
  ["/clinic/patients", "Patients"],
  ["/clinic/diary", "Diary"],
  ["/clinic/follow-up", "Follow-up"],
  ["/clinic/letters", "Clinical / Letters"],
  ["/clinic/ask", "Clinical / Ask"],
  ["/clinic/library", "Clinical / Library"],
  ["/clinic/research", "Clinical / Research"],
  ["/clinic/patient-messages", "Inbox / Patient messages"],
  ["/clinic/messages", "Inbox / Team messages"],
  ["/clinic/questions", "Inbox / Questions"],
  ["/clinic/results", "Clinical / Results"],
  ["/clinic/orders", "Clinical / Lab orders"],
  ["/clinic/prescriptions", "Clinical / Prescriptions"],
  ["/clinic/safeguarding", "Clinical / Safeguarding"],
  ["/clinic/feedback", "Clinical / Feedback"],
  ["/clinic/team", "Admin / Team and settings"],
  ["/clinic/booking", "Admin / Booking settings"],
  ["/clinic/calendar", "Admin / Booking settings / My calendar"],
  ["/clinic/late-fees", "Admin / Booking settings / Late cancellations"],
  ["/clinic/panels", "Admin / Panels and fees"],
  ["/clinic/signoffs", "Admin / Results sign-offs"],
  ["/clinic/education", "Admin / Education"],
  ["/clinic/activity", "Admin / Activity"],
  ["/clinic/hr", "Admin / BrightHR"],
  ["/portal/results", "My health / My results"],
  ["/portal/bloods", "My health / Lab orders"],
  ["/portal/wearables", "My health / Wearables"],
  ["/portal/education", "My health / Education"],
  ["/portal/appointments", "Care / Appointments"],
  ["/portal/prescriptions", "Care / Prescriptions"],
  ["/portal/questions", "Care / Ask the clinic"],
  ["/portal/forms", "Documents / Forms"],
  ["/portal/documents", "Documents / Letters and documents"],
  ["/portal/privacy", "Documents / Privacy and consent"],
  ["/portal/feedback", "Feedback"],
  ["/portal/card", "Payment card"],
];

/** The line above the page title. The profile screens say where they are; the rest keep their layout's line. */
export function Crumb({ crumb, profileHref }: { crumb: string; profileHref: string }) {
  const pathname = usePathname();
  const found = CRUMBS.find(([path]) => pathname === path || pathname.startsWith(`${path}/`));
  const text = pathname === profileHref ? "Account / Profile" : (found?.[1] ?? crumb);
  return <div className="type-eyebrow min-w-0 flex-1 truncate text-content-muted">{text}</div>;
}
