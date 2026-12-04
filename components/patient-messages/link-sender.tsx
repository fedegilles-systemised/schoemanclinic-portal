"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchPatients, type PatientSearchState } from "@/lib/diary/actions";
import { formatDate } from "@/lib/format";
import { linkUnmatchedSender, type LinkState } from "@/lib/patient-messages/actions";

/** Find the patient an unknown sender is, then link them: their messages join the patient's. */
function LinkSender({ contactId }: { contactId: string }) {
  const [search, searchAction, searching] = React.useActionState<PatientSearchState, FormData>(searchPatients, {});
  const [link, linkAction, linking] = React.useActionState<LinkState, FormData>(linkUnmatchedSender, {});
  const id = React.useId();

  return (
    <div className="flex flex-col gap-3">
      <form action={searchAction} className="flex flex-wrap items-end gap-2">
        <Input name="q" aria-label="Find the patient by name or clinic reference" placeholder="Name or clinic reference" defaultValue={search.query} className="max-w-72" />
        <Button type="submit" size="sm" variant="outline" disabled={searching}>
          {searching ? "Finding" : "Find patient"}
        </Button>
      </form>
      {search.error ? <p className="type-small text-status-danger">{search.error}</p> : null}
      {search.results ? (
        search.results.length === 0 ? (
          <p className="type-small text-content-muted">No patient found.</p>
        ) : (
          <form action={linkAction} className="flex flex-col gap-2">
            <input type="hidden" name="contact" value={contactId} />
            <fieldset className="flex flex-col gap-1">
              <legend className="sr-only">Choose the patient</legend>
              {search.results.map((p) => (
                <label key={p.id} className="type-table flex cursor-pointer items-center gap-3 rounded-control px-2 py-1.5 text-content hover:bg-surface-sunken">
                  <input type="radio" name="patient" value={p.id} required className="size-4 accent-secondary" aria-describedby={`${id}-${p.id}`} />
                  <span>
                    {p.name}
                    <span id={`${id}-${p.id}`} className="type-small ml-2 text-content-muted">
                      {p.clinicRef}, born {formatDate(p.dateOfBirth)}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            {link.error ? (
              <p role="alert" className="type-small text-status-danger">
                {link.error}
              </p>
            ) : null}
            <div>
              <Button type="submit" size="sm" disabled={linking}>
                {linking ? "Linking" : "Link to this patient"}
              </Button>
            </div>
          </form>
        )
      ) : null}
    </div>
  );
}

export { LinkSender };
