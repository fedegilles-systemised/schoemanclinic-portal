"use client";

import { useActionState, useState } from "react";

import { FormMessage } from "@/components/profile/form-message";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { chargeLateFee, removeCard, saveCard, waiveLateFee, type CardFormState } from "@/lib/cards/actions";
import { CARD_CONSENT_TEXT } from "@/lib/cards/consent";

const initial: CardFormState = {};

export function SaveCardForm({ replacing }: { replacing: boolean }) {
  const [state, action, pending] = useActionState(saveCard, initial);
  const [agreed, setAgreed] = useState(false);
  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
      <label className="type-body flex items-start gap-3">
        <input type="checkbox" name="consent" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-4 shrink-0 accent-secondary" required />
        {CARD_CONSENT_TEXT}
      </label>
      <p className="type-small text-content-muted">You type your card on Stripe&apos;s page. Nothing is charged now.</p>
      <FormMessage state={state} />
      <div>
        <Button type="submit" loading={pending}>
          {replacing ? "Replace card" : "Save a card"}
        </Button>
      </div>
    </form>
  );
}

export function RemoveCardForm() {
  const [state, action, pending] = useActionState(removeCard, initial);
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <ConfirmButton variant="outline" loading={pending} confirmVariant="destructive" confirmTitle="Remove this card?" confirmText="The clinic can no longer charge it. A new card can be saved at any time." confirmLabel="Remove">
        Remove card
      </ConfirmButton>
      <FormMessage state={state} />
    </form>
  );
}

export function LateFeeForms({ changeId, amount, canCharge, started, label }: { changeId: string; amount: string; canCharge: boolean; started: boolean; label: string }) {
  const [charge, chargeAction, charging] = useActionState(chargeLateFee, initial);
  const [waive, waiveAction, waiving] = useActionState(waiveLateFee, initial);
  const [note, setNote] = useState("");
  return (
    <div className="flex flex-col items-start gap-3">
      {canCharge ? (
        <form action={chargeAction} className="flex flex-col gap-2">
          <input type="hidden" name="changeId" value={changeId} />
          <ConfirmButton variant="outline" loading={charging} confirmVariant="destructive" confirmTitle={`Charge ${amount}?`} confirmText="The fee is taken from the patient's saved card now and a receipt is sent." aria-label={`Charge the fee: ${label}`}>
            Charge {amount}
          </ConfirmButton>
          <FormMessage state={charge} />
        </form>
      ) : null}
      {started ? null : (
        <details className="max-w-xs">
          <summary className="type-button-label cursor-pointer text-content" aria-label={`Waive: ${label}`}>
            Waive
          </summary>
          <form action={waiveAction} className="mt-3 flex flex-col gap-3">
            <input type="hidden" name="changeId" value={changeId} />
            <Field id={`waive-${changeId}`} label="Why">
              <Input id={`waive-${changeId}`} name="note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} required />
            </Field>
            <FormMessage state={waive} />
            <div>
              <Button type="submit" variant="outline" loading={waiving}>
                Waive the fee
              </Button>
            </div>
          </form>
        </details>
      )}
    </div>
  );
}
