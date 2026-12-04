"use client";

import { useActionState, useState } from "react";

import { FormMessage } from "@/components/profile/form-message";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { sendLetterToGp, shareLetter, type ShareLetterState } from "@/lib/letters/share-actions";

const initial: ShareLetterState = {};

/** unreleased: a report of this patient still waits, so a doctor confirms the letter says nothing about it. */
export function ShareLetterForm({ patientId, letterId, unreleased }: { patientId: string; letterId: string; unreleased: boolean }) {
  const [state, action, pending] = useActionState(shareLetter, initial);
  const [confirmed, setConfirmed] = useState(false);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="letterId" value={letterId} />
      {unreleased ? (
        <label className="type-body flex max-w-xl items-start gap-3">
          <input type="checkbox" name="confirmed" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 size-4 shrink-0 accent-secondary" required />
          A report for this patient is not released yet. I have read this letter and it says nothing about it.
        </label>
      ) : null}
      <div>
        <ConfirmButton loading={pending} confirmTitle="Share this letter with the patient?" confirmText="They can read it in their portal and are told it is there. Check it is the right letter for them." confirmLabel="Share">
          Share with the patient
        </ConfirmButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/** Emails the signed letter to the patient's GP, once, with the patient's agreement. */
export function SendToGpForm({ patientId, letterId, gp }: { patientId: string; letterId: string; gp: string }) {
  const [state, action, pending] = useActionState(sendLetterToGp, initial);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="patientId" value={patientId} />
      <input type="hidden" name="letterId" value={letterId} />
      <div>
        <ConfirmButton variant="outline" loading={pending} confirmTitle="Send this letter to the GP?" confirmText={`It goes as a PDF to ${gp}. The patient agreed to letters going to their GP.`} confirmLabel="Send">
          Send to the GP
        </ConfirmButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
