import Link from "next/link";
import { redirect } from "next/navigation";

import { Contents } from "@/components/knowledge-base/contents";
import { Markdown, slugify } from "@/components/knowledge-base/markdown";
import { UserFlowsMenu } from "@/components/knowledge-base/user-flows-menu";
import { SessionGuard } from "@/components/shell/session-guard";
import { AccentTitle } from "@/components/ui/page-header";
import { Wordmark } from "@/components/ui/wordmark";
import { getCurrentUser, homePathFor } from "@/lib/auth/session";
import { FLOW_GUIDES, flowHref } from "@/lib/knowledge-base/flows";
import { cn } from "@/lib/utils";

const WAITING = { href: "/knowledge-base/waiting", label: "Waiting for you" } as const;
const MESSAGES = { href: "/knowledge-base/messages", label: "Messages" } as const;
const HOW_IT_WORKS = { href: "/knowledge-base", label: "How it works" } as const;
const ROADMAP = { href: "/knowledge-base/roadmap", label: "Roadmap" } as const;

/** The step-by-step guides under the "User flows" tab. Add a guide in lib/knowledge-base/flows.ts. */
const USER_FLOWS = FLOW_GUIDES.map((flow) => ({ href: flowHref(flow.slug), label: flow.label }));

function TabLink({ tab, activePath }: { tab: { href: string; label: string }; activePath: string }) {
  const active = tab.href === activePath;
  return (
    <Link
      href={tab.href}
      aria-current={active ? "page" : undefined}
      className={cn("border-b pb-1", active ? "border-content text-content" : "border-transparent text-content-muted hover:text-content")}
    >
      {tab.label}
    </Link>
  );
}

/**
 * TEMPORARY (30 November 2026): open to every signed-in person, whatever their role, so the
 * clinic can review it without knowing which account they are using. To restore the admin-only
 * rule, redirect when `!user.isAdmin` to `homePathFor(user) ?? "/login?error=no-access"`.
 * It holds no patient or account data. The proxy sends signed-out visitors to sign in and
 * brings them back; this checks again, as the server layouts do.
 */
export async function requireKnowledgeBaseReader(returnPath: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${returnPath}`);
  if (user.isSuspended) redirect("/login?error=no-access");
}

const ROLE_LABELS: Record<string, string> = {
  admin: "admin",
  doctor: "doctor",
  pa: "PA",
  nurse: "nurse",
  health_coach: "longevity coach",
  patient: "patient",
};

export async function KnowledgeBaseShell({
  activePath,
  source,
  titleBefore,
  titleAccent,
  intro,
}: {
  activePath: string;
  source: string;
  titleBefore: string;
  titleAccent: string;
  intro: string;
}) {
  const user = await getCurrentUser();
  const home = user ? homePathFor(user) : null;
  const roles = user?.roles.map((role) => ROLE_LABELS[role] ?? role).join(", ") ?? "";
  const sections = Array.from(source.matchAll(/^## (.+)$/gm), (match) => ({ id: slugify(match[1]), title: match[1] }));

  return (
    <div className="min-h-dvh">
      <SessionGuard kind="staff" />
      <main className="mx-auto max-w-[1160px] px-5 pb-12 shell:pb-16">
        <div className="type-table flex flex-wrap items-center justify-end gap-x-6 gap-y-1 py-6 text-right">
          {user ? (
            <span className="text-content-muted">
              Signed in as {user.email}
              {roles ? ` · ${roles}` : ""}
            </span>
          ) : null}
          {home ? (
            <Link href={home} className="text-secondary underline underline-offset-4 hover:text-content">
              {home === "/clinic" ? "Back to the clinic" : "Back to your portal"}
            </Link>
          ) : null}
        </div>
        <header className="mb-10 flex flex-col items-center text-center shell:mb-14">
          <Wordmark />
          <div className="type-eyebrow mt-10 text-content-muted">Knowledge base</div>
          <h1 className="type-page-title mt-2">
            <AccentTitle title={titleBefore} accent={titleAccent} />
          </h1>
          <p className="type-body mt-4 max-w-[58ch] text-content-muted">{intro}</p>
          <nav aria-label="Knowledge base" className="type-eyebrow mt-8 flex flex-wrap justify-center gap-x-8 gap-y-3">
            <TabLink tab={WAITING} activePath={activePath} />
            <TabLink tab={HOW_IT_WORKS} activePath={activePath} />
            <UserFlowsMenu flows={USER_FLOWS} activePath={activePath} />
            <TabLink tab={MESSAGES} activePath={activePath} />
            <TabLink tab={ROADMAP} activePath={activePath} />
          </nav>
        </header>

        <div className="shell:grid shell:grid-cols-[220px_minmax(0,1fr)] shell:gap-12">
          <Contents items={sections} />
          <Markdown source={source} />
        </div>

        <footer className="type-small mt-20 border-t border-surface-border pt-6 text-center text-content-muted">
          The Schoeman Clinic · Clinic Hub
        </footer>
      </main>
    </div>
  );
}
