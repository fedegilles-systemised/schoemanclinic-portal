"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import type { ImportStep } from "@/lib/patient-messages/import-step";

/** For an admin: copies everything GoHighLevel holds, a few conversations at a time, showing progress. */
function ImportGhl() {
  const router = useRouter();
  const [running, setRunning] = React.useState(false);
  const [progress, setProgress] = React.useState<{ contacts: number; added: number; done: boolean; error?: string } | null>(null);
  const stop = React.useRef(false);

  const start = async () => {
    stop.current = false;
    setRunning(true);
    let before: number | null = null;
    let contacts = 0;
    let added = 0;
    for (;;) {
      if (stop.current) break;
      const dropped: ImportStep = { next: before, contacts: 0, added: 0, error: "The connection dropped. Press import again; it carries on where it stopped." };
      const step: ImportStep = await fetch("/api/clinic/ghl/import", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ before }),
      })
        .then(async (r) => (r.headers.get("content-type")?.includes("application/json") ? ((await r.json()) as ImportStep) : dropped))
        .catch(() => dropped);
      contacts += step.contacts;
      added += step.added;
      if (step.error) {
        setProgress({ contacts, added, done: false, error: step.error });
        break;
      }
      setProgress({ contacts, added, done: step.next === null });
      // The inbox behind the button shows what has arrived so far.
      if (step.added > 0) router.refresh();
      if (step.next === null) break;
      before = step.next;
    }
    setRunning(false);
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="type-small text-content-muted">
        Copies every conversation GoHighLevel holds, on every channel, as far back as it goes. It takes a while for a full inbox; keep this page open, and click in Clinic Hub at least every 30 minutes, as you are signed out after 30 minutes without activity. Run it again any time: what is already here is skipped.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {running ? (
          <Button type="button" size="sm" variant="outline" onClick={() => (stop.current = true)}>
            Stop
          </Button>
        ) : (
          <Button type="button" size="sm" onClick={() => void start()}>
            Import everything from GoHighLevel
          </Button>
        )}
        {progress ? (
          <p role="status" className="type-small text-content-muted">
            {progress.done ? "Finished. " : running ? "Importing. " : "Stopped. "}
            {progress.contacts} {progress.contacts === 1 ? "contact" : "contacts"} fetched, {progress.added} {progress.added === 1 ? "message" : "messages"} added.
            {progress.error ? ` ${progress.error}` : ""}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export { ImportGhl };
