"use client";

import { useActionState } from "react";

import { FormMessage } from "@/components/profile/form-message";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { signDocument, type SignatureFormState } from "@/lib/signatures/actions";

const initial: SignatureFormState = {};

/** Signing: the full name typed, and a confirmation that the document was read. */
export function SignDocumentForm({ requestId }: { requestId: string }) {
  const [state, action, pending] = useActionState(signDocument, initial);
  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
      <input type="hidden" name="requestId" value={requestId} />
      <Field id="sign-name" label="Your full name">
        <Input id="sign-name" name="name" autoComplete="name" maxLength={200} required />
      </Field>
      <label className="type-body flex items-start gap-3">
        <input type="checkbox" name="agreed" required className="mt-1 size-4 shrink-0 accent-secondary" />
        I have read the document, and I agree that typing my name here is my signature.
      </label>
      <FormMessage state={state} />
      <div>
        <Button type="submit" loading={pending}>
          Sign
        </Button>
      </div>
    </form>
  );
}
