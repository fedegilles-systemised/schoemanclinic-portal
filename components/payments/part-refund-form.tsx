"use client";

import { useActionState, useState } from "react";

import { FormMessage } from "@/components/profile/form-message";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { partRefund, type RefundFormState } from "@/lib/payments/refund-actions";

const initial: RefundFormState = {};

/** An admin returns part of a card payment. Folded away until asked for, and asks before sending. */
export function PartRefundForm({ target, id, left, label }: { target: "order" | "request"; id: string; left: string; label: string }) {
  const [state, action, pending] = useActionState(partRefund, initial);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  // Cleared once a refund goes through, so the same one is not sent twice by a second press.
  const [cleared, setCleared] = useState<number>();
  if (state.sentAt && state.sentAt !== cleared) {
    setCleared(state.sentAt);
    setAmount("");
    setReason("");
  }
  return (
    <details className="max-w-xs">
      <summary className="type-button-label cursor-pointer text-content" aria-label={`Part refund ${label}`}>
        Part refund
      </summary>
      <form action={action} className="mt-3 flex flex-col gap-3">
        <input type="hidden" name="target" value={target} />
        <input type="hidden" name="id" value={id} />
        <Field id={`part-amount-${id}`} label="Amount in pounds" hint={`Less than ${left}.`}>
          <Input id={`part-amount-${id}`} name="amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </Field>
        <Field id={`part-reason-${id}`} label="Why (for the team)">
          <Input id={`part-reason-${id}`} name="reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} required />
        </Field>
        <FormMessage state={state} />
        <div>
          <ConfirmButton
            variant="outline"
            loading={pending}
            disabled={!amount || !reason.trim()}
            confirmVariant="destructive"
            confirmTitle={`Refund £${amount || "0"}?`}
            confirmText="The money goes back to the patient's card. This cannot be undone. The patient is told."
          >
            Send part refund
          </ConfirmButton>
        </div>
      </form>
    </details>
  );
}
