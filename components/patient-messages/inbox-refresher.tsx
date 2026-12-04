"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { refreshPatientInbox } from "@/lib/patient-messages/actions";

/** Fetches recent GoHighLevel activity when the inbox opens and every minute while it is in view. */
function InboxRefresher() {
  const router = useRouter();
  React.useEffect(() => {
    let stopped = false;
    const run = async () => {
      if (document.visibilityState !== "visible") return;
      const added = await refreshPatientInbox();
      if (!stopped && added > 0) router.refresh();
    };
    void run();
    const timer = window.setInterval(run, 60_000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [router]);
  return null;
}

export { InboxRefresher };
