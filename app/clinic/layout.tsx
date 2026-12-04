import { redirect } from "next/navigation";

import { GhlMirror } from "@/components/patient-messages/ghl-mirror";
import { AppShell } from "@/components/shell/app-shell";
import { getCurrentUser, homePathFor } from "@/lib/auth/session";
import { getClinicNavCounts } from "@/lib/data/clinic";
import { getAvatarUrl } from "@/lib/data/profile";
import { getLocations, getNotifications } from "@/lib/data/shell";

// Keeping in step with GoHighLevel (GhlMirror) can take most of a minute on a first fetch.
export const maxDuration = 60;

const ROLE_LABELS = { doctor: "Doctor", pa: "PA", health_coach: "Longevity coach", nurse: "Nurse", admin: "Admin", patient: "Patient" } as const;

export default async function ClinicLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended) redirect("/login?error=no-access");
  if (!user.isStaff) redirect(homePathFor(user) ?? "/login?error=no-access");

  const [notifications, locations, counts, avatarUrl] = await Promise.all([
    getNotifications(user.id),
    getLocations(),
    getClinicNavCounts(),
    getAvatarUrl(user.avatarPath),
  ]);
  const staffRole = user.roles.find((role) => role !== "patient") ?? "admin";

  return (
    <AppShell
      kind="clinic"
      crumb="Today / Dashboard"
      user={{ name: user.fullName, roleLabel: ROLE_LABELS[staffRole] }}
      notifications={notifications}
      avatarUrl={avatarUrl}
      counts={counts}
      sessionKind="staff"
      roles={user.roles}
      locations={locations}
      switchTo={user.hasPatientView ? { href: "/portal", label: "Patient view" } : undefined}
    >
      <GhlMirror />
      {children}
    </AppShell>
  );
}
