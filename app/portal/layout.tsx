import { redirect } from "next/navigation";

import { RegistrationGate } from "@/components/registration/registration-gate";
import { AppShell } from "@/components/shell/app-shell";
import { getCurrentUser, homePathFor } from "@/lib/auth/session";
import { getAvatarUrl } from "@/lib/data/profile";
import { getMyRegistration } from "@/lib/data/registration";
import { getNotifications } from "@/lib/data/shell";
import { getPortalPatient, getPortalPatients } from "@/lib/portal/patient";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended) redirect("/login?error=no-access");
  if (!user.hasPatientView) redirect(homePathFor(user) ?? "/login?error=no-access");

  const [notifications, avatarUrl, patients, current, registration] = await Promise.all([
    getNotifications(user.id),
    getAvatarUrl(user.avatarPath),
    getPortalPatients(),
    getPortalPatient(),
    getMyRegistration(),
  ]);

  // A child, or someone looked after, is registered by a guardian who can act: asked when their record is the one open.
  const other = !registration?.needed && current && !current.is_self ? await getMyRegistration(current.id) : null;
  const gate = registration?.needed ? registration : other?.needed && other.mayComplete ? other : null;

  return (
    <AppShell
      kind="patient"
      crumb="Home"
      user={{ name: user.fullName, roleLabel: user.roles.includes("patient") ? "Patient" : "Guardian" }}
      notifications={notifications}
      avatarUrl={avatarUrl}
      patients={current ? { list: patients.map((p) => ({ id: p.id, name: p.is_self ? `${p.first_name} ${p.last_name} (you)` : `${p.first_name} ${p.last_name}` })), currentId: current.id } : undefined}
      sessionKind={user.isStaff ? "staff" : "patient"}
      roles={user.roles}
      switchTo={user.isStaff ? { href: "/clinic", label: "Clinic view" } : undefined}
    >
      {gate ? <RegistrationGate me={gate} /> : children}
    </AppShell>
  );
}
