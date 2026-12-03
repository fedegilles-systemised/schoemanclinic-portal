"use client";

import { useActionState, useState } from "react";

import { FormMessage } from "@/components/profile/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveGmcNumber, type GmcFormState } from "@/lib/team/actions";

const initial: GmcFormState = {};

/** One doctor's GMC number. The field is held here so a refused save keeps what was typed. */
export function GmcForm({ staffId, name, gmcNumber }: { staffId: string; name: string; gmcNumber: string }) {
  const [state, action, pending] = useActionState(saveGmcNumber, initial);
  const [value, setValue] = useState(gmcNumber);
  return (
    <form action={action} className="flex flex-col gap-2 px-4 py-3">
      <input type="hidden" name="staffId" value={staffId} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`gmc-${staffId}`}>{name}</Label>
          <Input
            id={`gmc-${staffId}`}
            name="gmcNumber"
            inputMode="numeric"
            maxLength={7}
            placeholder="Seven digits"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <Button type="submit" variant="outline" loading={pending} aria-label={`Save GMC number for ${name}`}>
          Save
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
