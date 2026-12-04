"use client";

import { ChevronsLeft, ChevronsRight } from "lucide-react";

import { Wordmark } from "@/components/ui/wordmark";
import type { AppRole } from "@/lib/invitations/constants";
import { cn } from "@/lib/utils";

import { NavRows, type NavCounts, type PortalKind } from "./nav";
import { useSidebar } from "./sidebar-state";

export type ShellUser = { name: string; roleLabel: string };

/**
 * Wordmark, portal label and navigation. On wide screens it folds to a strip of icons; in the
 * small-screen sheet (`inSheet`) it is always shown in full. The signed-in person is in the account menu.
 */
function SidebarContent({
  kind,
  counts,
  roles,
  inSheet = false,
}: {
  kind: PortalKind;
  counts?: NavCounts;
  roles: readonly AppRole[];
  inSheet?: boolean;
}) {
  const sidebar = useSidebar();
  const collapsed = !inSheet && sidebar.collapsed;
  return (
    <div className={cn("flex min-h-full flex-col bg-surface-inverse pt-7 pb-5 text-content-inverse", collapsed ? "px-2.5" : "px-4")}>
      <div className={cn("pb-6", collapsed ? "flex justify-center" : "px-3")}>
        <Wordmark inverse className={collapsed ? "w-[52px]" : undefined} />
        {collapsed ? null : (
          <div className="type-eyebrow mt-2.5 text-content-inverse-muted">{kind === "patient" ? "Patient portal" : "Clinic portal"}</div>
        )}
      </div>
      <NavRows kind={kind} counts={counts} roles={roles} collapsed={collapsed} foldable={!collapsed} />
      {inSheet ? null : (
        <button
          type="button"
          onClick={sidebar.toggle}
          aria-label={collapsed ? "Expand the sidebar" : "Collapse the sidebar"}
          aria-expanded={!collapsed}
          className={cn(
            "type-table mt-auto flex h-nav-row items-center gap-3 rounded-control pt-0 text-content-inverse-muted transition-colors duration-150 ease-out hover:bg-surface-inverse-raised hover:text-content-inverse",
            collapsed ? "justify-center" : "px-3",
          )}
        >
          {collapsed ? <ChevronsRight aria-hidden /> : <ChevronsLeft aria-hidden />}
          {collapsed ? null : <span>Collapse</span>}
        </button>
      )}
    </div>
  );
}

export { SidebarContent };
