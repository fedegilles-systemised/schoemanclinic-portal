import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { DemoBanner } from "@/components/ui/demo-banner";
import type { ShellLocation, ShellNotification } from "@/lib/data/shell";
import { getPublicEnv } from "@/lib/env";
import type { AppRole } from "@/lib/invitations/constants";
import type { SessionKind } from "@/lib/supabase/session-limits";

import { LocationSwitcher } from "./location-switcher";
import { MobileNav } from "./mobile-nav";
import type { NavCounts, PortalKind } from "./nav";
import { NotificationsBell } from "./notifications-bell";
import { PatientSwitcher, type SwitcherPatient } from "./patient-switcher";
import { SidebarContent, type ShellUser } from "./sidebar-content";
import { CLOSED_GROUPS_COOKIE, SIDEBAR_COOKIE } from "./sidebar-cookies";
import { ShellGrid, SidebarProvider } from "./sidebar-state";
import { Crumb } from "./crumb";
import { SessionGuard } from "./session-guard";
import { UserMenu } from "./user-menu";

type AppShellProps = {
  kind: PortalKind;
  crumb: string;
  user: ShellUser;
  notifications: ShellNotification[];
  counts?: NavCounts;
  /** Clinic only. */
  locations?: ShellLocation[];
  /** Portal only, when the person can see more than one patient. */
  patients?: { list: SwitcherPatient[]; currentId: string };
  /** The other area, for a person with both a staff role and a patient view. */
  switchTo?: { href: string; label: string };
  /** Which session limits apply: staff, or a patient or guardian with no staff role. */
  sessionKind: SessionKind;
  /** The person's roles, for the menu: some items are for PAs and admins only. */
  roles: readonly AppRole[];
  /** A short-lived address for the person's photo, if they have one. */
  avatarUrl?: string | null;
  children: React.ReactNode;
};

async function AppShell({ kind, crumb, user, notifications, counts, locations, patients, switchTo, sessionKind, roles, avatarUrl, children }: AppShellProps) {
  const demo = getPublicEnv().NEXT_PUBLIC_DEMO === "true";
  const profileHref = kind === "patient" ? "/portal/profile" : "/clinic/profile";
  const jar = await cookies();
  const collapsed = jar.get(SIDEBAR_COOKIE)?.value === "collapsed";
  let closedGroups: string[] = [];
  try {
    closedGroups = decodeURIComponent(jar.get(CLOSED_GROUPS_COOKIE)?.value ?? "").split(",").filter(Boolean).slice(0, 10);
  } catch {
    // A damaged cookie only loses which sections were folded.
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SessionGuard kind={sessionKind} />
      {demo ? <DemoBanner className="sticky top-0 z-40" /> : null}
      <SidebarProvider initialCollapsed={collapsed} initialClosedGroups={closedGroups}>
        <ShellGrid>
          <aside className="sticky top-0 hidden h-dvh overflow-y-auto bg-surface-inverse shell:block">
            <SidebarContent kind={kind} counts={counts} roles={roles} />
          </aside>
          <div className="min-w-0 px-5 pb-16 shell:px-10">
            <header className="mb-9 flex h-topbar items-center gap-3 border-b border-surface-border">
              <MobileNav>
                <SidebarContent kind={kind} counts={counts} roles={roles} inSheet />
              </MobileNav>
              <Crumb crumb={crumb} profileHref={profileHref} />
              {switchTo ? (
                <Button asChild variant="ghost" className="hidden phone:inline-flex">
                  <Link href={switchTo.href}>{switchTo.label}</Link>
                </Button>
              ) : null}
              {patients && patients.list.length > 1 ? <PatientSwitcher patients={patients.list} currentId={patients.currentId} /> : null}
              {locations ? (
                <Suspense>
                  <LocationSwitcher locations={locations} />
                </Suspense>
              ) : null}
              <NotificationsBell notifications={notifications} />
              <UserMenu name={user.name} roleLabel={user.roleLabel} avatarUrl={avatarUrl ?? null} profileHref={profileHref} switchTo={switchTo} />
            </header>
            <main className="max-w-content">{children}</main>
          </div>
        </ShellGrid>
      </SidebarProvider>
    </div>
  );
}

export { AppShell };
