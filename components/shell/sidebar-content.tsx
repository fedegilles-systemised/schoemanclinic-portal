import { Wordmark } from "@/components/ui/wordmark";

import type { AppRole } from "@/lib/invitations/constants";

import { NavRows, type NavCounts, type PortalKind } from "./nav";

export type ShellUser = { name: string; roleLabel: string };

/** Wordmark, portal label and navigation. The signed-in person is in the account menu. */
function SidebarContent({
  kind,
  counts,
  roles,
}: {
  kind: PortalKind;
  counts?: NavCounts;
  roles: readonly AppRole[];
}) {
  return (
    <div className="flex min-h-full flex-col bg-surface-inverse px-4 pt-7 pb-5 text-content-inverse">
      <div className="px-3 pb-6">
        <Wordmark inverse />
        <div className="type-eyebrow mt-2.5 text-content-inverse-muted">
          {kind === "patient" ? "Patient portal" : "Clinic portal"}
        </div>
      </div>
      <NavRows kind={kind} counts={counts} roles={roles} />
    </div>
  );
}

export { SidebarContent };
