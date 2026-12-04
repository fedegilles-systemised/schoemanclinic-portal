"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";


const EVERY_MS = 2 * 60_000;

/**
 * Keeps Clinic Hub in step with GoHighLevel while the team is using it: on opening and every two
 * minutes while a tab is in view. Patient messages pages refresh when something new arrived.
 */
function GhlMirror() {
  const router = useRouter();
  const pathname = usePathname();
  const onMessages = React.useRef(false);
  React.useEffect(() => {
    onMessages.current = pathname.startsWith("/clinic/patient-messages");
  }, [pathname]);

  React.useEffect(() => {
    let stopped = false;
    const run = async () => {
      if (document.visibilityState !== "visible") return;
      // A plain request, not a server action: the page's own buttons never wait behind it.
      const added = await fetch("/api/clinic/ghl/mirror", { method: "POST", cache: "no-store" })
        .then(async (r) => (r.ok ? ((await r.json()) as { added: number }).added : 0))
        .catch(() => 0);
      if (!stopped && added > 0 && onMessages.current) router.refresh();
    };
    void run();
    const timer = window.setInterval(run, EVERY_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [router]);
  return null;
}

export { GhlMirror };
