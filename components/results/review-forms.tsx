"use client";

import { useActionState, useState } from "react";

import { FormMessage } from "@/components/profile/form-message";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { releaseReport, saveComments, signReport, type ResultsFormState } from "@/lib/results/actions";

const initial: ResultsFormState = {};

export function CommentsForm({
  reportId,
  fields,
}: {
  reportId: string;
  fields: { id: string; name: string; comment: string | null }[];
}) {
  const [state, action, pending] = useActionState(saveComments, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="reportId" value={reportId} />
      <p className="type-small text-content-muted">Optional. You can sign the report off without commenting on any marker.</p>
      {fields.map((field) => (
        <div key={field.id} className="flex flex-col gap-1.5">
          <label htmlFor={`comment_${field.id}`} className="type-eyebrow text-content-muted">
            Comment on {field.name} (optional)
          </label>
          <Textarea id={`comment_${field.id}`} name={`comment_${field.id}`} defaultValue={field.comment ?? ""} maxLength={1000} className="min-h-20" />
        </div>
      ))}
      <FormMessage state={state} />
      <div>
        <Button type="submit" variant="outline" loading={pending}>
          Save comments
        </Button>
      </div>
    </form>
  );
}

/**
 * Signing off records the CQC audit trail: action (described) or no action. Who ordered the tests is
 * shown, so signing off another doctor's order is a deliberate choice. Releasing is a separate step.
 */
export function SignForm({ reportId, orderedBy }: { reportId: string; orderedBy: { name: string; isYou: boolean } | null }) {
  const [state, action, pending] = useActionState(signReport, initial);
  const [outcome, setOutcome] = useState<"" | "action" | "no_action">("");
  const [actionNote, setActionNote] = useState("");
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="reportId" value={reportId} />
      <p className="type-small text-content-muted">
        {orderedBy
          ? orderedBy.isYou
            ? "You ordered these tests."
            : `Ordered by ${orderedBy.name}. Your sign-off will show that another doctor signed off.`
          : "No order: results from an outside lab or from the patient."}
      </p>
      <fieldset className="flex flex-col gap-2">
        <legend className="type-eyebrow mb-1 text-content-muted">Sign-off</legend>
        {(
          [
            ["no_action", "No action needed"],
            ["action", "Action needed"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="type-body flex items-center gap-2">
            <input
              type="radio"
              name="outcome"
              value={value}
              checked={outcome === value}
              onChange={() => setOutcome(value)}
              className="size-4 accent-secondary"
              required
            />
            {label}
          </label>
        ))}
      </fieldset>
      {outcome === "action" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="release-action">The action (for the team, not shown to the patient)</Label>
          <Textarea id="release-action" name="actionNote" maxLength={2000} value={actionNote} onChange={(event) => setActionNote(event.target.value)} required />
        </div>
      ) : null}
      <p className="type-small text-content-muted">
        Signing off does not show anything to the patient. The sign-off is recorded for audit and cannot be changed.
      </p>
      <FormMessage state={state} />
      <div>
        <ConfirmButton loading={pending} confirmTitle="Sign off this report?" confirmText="Your sign-off is recorded for audit and cannot be changed. The patient sees nothing until the report is released.">
          Sign off
        </ConfirmButton>
      </div>
    </form>
  );
}

/** Shows a signed report to the patient and tells them. Normally after they have been seen. */
export function ReleaseForm({ reportId }: { reportId: string }) {
  const [state, action, pending] = useActionState(releaseReport, initial);
  const [comment, setComment] = useState("");
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="reportId" value={reportId} />
      <p className="type-small text-content-muted">
        Results are normally released after the patient has been seen. Release earlier only if another appointment needs them.
      </p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="release-comment" className="type-eyebrow text-content-muted">
          A note for the patient (optional)
        </label>
        <Textarea id="release-comment" name="comment" maxLength={2000} value={comment} onChange={(event) => setComment(event.target.value)} />
      </div>
      <FormMessage state={state} />
      <div>
        <ConfirmButton loading={pending} confirmTitle="Release this report to the patient?" confirmText="The patient will see every result in this report and be told.">
          Release results
        </ConfirmButton>
      </div>
    </form>
  );
}
