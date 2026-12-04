"use client";

import { useActionState } from "react";

import { FormMessage } from "@/components/profile/form-message";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { setTeamMemberSuspended, type GmcFormState } from "@/lib/team/actions";

const initial: GmcFormState = {};

/** Switch a team member's account off when they leave, or back on. */
export function MemberSwitch({ userId, name, suspended }: { userId: string; name: string; suspended: boolean }) {
  const [state, action, pending] = useActionState(setTeamMemberSuspended, initial);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="suspend" value={suspended ? "no" : "yes"} />
      <ConfirmButton
        size="sm"
        variant={suspended ? "outline" : "ghost"}
        loading={pending}
        aria-label={`${suspended ? "Switch back on" : "Switch off"}: ${name}`}
        confirmTitle={suspended ? `Switch ${name} back on?` : `Switch ${name} off?`}
        confirmText={
          suspended
            ? "They can sign in again with their own password."
            : "They can no longer sign in, and their Google Calendar access is withdrawn. Everything they wrote stays on the records, in their name."
        }
        confirmLabel={suspended ? "Switch on" : "Switch off"}
        confirmVariant={suspended ? "primary" : "destructive"}
      >
        {suspended ? "Switch back on" : "Switch off"}
      </ConfirmButton>
      {state.error || state.saved ? <FormMessage state={state} /> : null}
    </form>
  );
}
