"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { CLOSED_GROUPS_COOKIE, SIDEBAR_COOKIE } from "./sidebar-cookies";


type SidebarState = {
  collapsed: boolean;
  toggle: () => void;
  closedGroups: string[];
  toggleGroup: (eyebrow: string) => void;
};

const SidebarContext = React.createContext<SidebarState>({ collapsed: false, toggle: () => {}, closedGroups: [], toggleGroup: () => {} });

function remember(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}

/** Whether the sidebar is a slim strip of icons, and which sections are folded away. */
function SidebarProvider({ initialCollapsed, initialClosedGroups, children }: { initialCollapsed: boolean; initialClosedGroups: string[]; children: React.ReactNode }) {
  const [collapsed, setCollapsed] = React.useState(initialCollapsed);
  const [closedGroups, setClosedGroups] = React.useState(initialClosedGroups);
  const value = React.useMemo<SidebarState>(
    () => ({
      collapsed,
      toggle: () =>
        setCollapsed((was) => {
          remember(SIDEBAR_COOKIE, was ? "open" : "collapsed");
          return !was;
        }),
      closedGroups,
      toggleGroup: (eyebrow) =>
        setClosedGroups((list) => {
          const next = list.includes(eyebrow) ? list.filter((g) => g !== eyebrow) : [...list, eyebrow];
          remember(CLOSED_GROUPS_COOKIE, next.join(","));
          return next;
        }),
    }),
    [collapsed, closedGroups],
  );
  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
}

function useSidebar(): SidebarState {
  return React.useContext(SidebarContext);
}

/** The two columns: the sidebar at full width or as a strip of icons, and the page. */
function ShellGrid({ children }: { children: React.ReactNode }) {
  const { collapsed } = useSidebar();
  return (
    <div
      className={cn(
        "grid flex-1 grid-cols-1 transition-[grid-template-columns] duration-200 ease-out",
        collapsed ? "shell:grid-cols-[var(--spacing-sidebar-rail)_minmax(0,1fr)]" : "shell:grid-cols-[var(--spacing-sidebar)_minmax(0,1fr)]",
      )}
    >
      {children}
    </div>
  );
}

export { ShellGrid, SidebarProvider, useSidebar };
