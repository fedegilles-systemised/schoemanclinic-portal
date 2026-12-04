"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { formatSections, SECTIONS_COOKIE, SIDEBAR_COOKIE, type SectionChoices } from "./sidebar-cookies";

type SidebarState = {
  collapsed: boolean;
  toggle: () => void;
  /** Sections opened or closed by hand. The rest start closed, except the one holding the current page. */
  sections: SectionChoices;
  setSection: (eyebrow: string, open: boolean) => void;
};

const SidebarContext = React.createContext<SidebarState>({ collapsed: false, toggle: () => {}, sections: {}, setSection: () => {} });

function remember(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}

/** Whether the sidebar is a slim strip of icons, and which sections are open. */
function SidebarProvider({ initialCollapsed, initialSections, children }: { initialCollapsed: boolean; initialSections: SectionChoices; children: React.ReactNode }) {
  const [collapsed, setCollapsed] = React.useState(initialCollapsed);
  const [sections, setSections] = React.useState(initialSections);
  const value = React.useMemo<SidebarState>(
    () => ({
      collapsed,
      toggle: () =>
        setCollapsed((was) => {
          remember(SIDEBAR_COOKIE, was ? "open" : "collapsed");
          return !was;
        }),
      sections,
      setSection: (eyebrow, open) =>
        setSections((was) => {
          const next = { ...was, [eyebrow]: open };
          remember(SECTIONS_COOKIE, formatSections(next));
          return next;
        }),
    }),
    [collapsed, sections],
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
