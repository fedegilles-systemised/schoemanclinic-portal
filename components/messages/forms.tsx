"use client";

import * as React from "react";
import { UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ChatPerson } from "@/lib/data/messages";
import { addMembers, createChannel, openDirectMessage, updateChannel, type MessageFormState } from "@/lib/messages/actions";

/** A filterable list of colleagues to tick. */
function PeoplePicker({ people, name, legend }: { people: ChatPerson[]; name: string; legend: string }) {
  const [filter, setFilter] = React.useState("");
  const shown = people.filter((p) => p.name.toLowerCase().includes(filter.trim().toLowerCase()));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="type-value mb-1.5 text-content">{legend}</legend>
      <Input type="search" aria-label="Find a colleague" placeholder="Find a colleague" value={filter} onChange={(e) => setFilter(e.target.value)} />
      <div className="max-h-64 overflow-y-auto rounded-card border border-surface-border">
        {people.length === 0 ? <p className="type-small px-3 py-3 text-content-muted">There is nobody else to add.</p> : null}
        {people.map((person) => (
          <label
            key={person.id}
            className="type-table flex cursor-pointer items-center gap-3 border-b border-surface-border px-3 py-2.5 text-content last:border-b-0 hover:bg-surface-sunken"
            hidden={!shown.includes(person)}
          >
            <input type="checkbox" name={name} value={person.id} className="size-4 accent-secondary" />
            {person.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function FormError({ state }: { state: MessageFormState }) {
  return state.error ? (
    <p role="alert" className="type-small text-status-danger">
      {state.error}
    </p>
  ) : null;
}

function NewChannelForm({ people }: { people: ChatPerson[] }) {
  const [state, action, pending] = React.useActionState<MessageFormState, FormData>(createChannel, {});
  return (
    <form action={action} className="flex max-w-xl flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="channel-name">Name</Label>
        <Input id="channel-name" name="name" required maxLength={40} placeholder="front-desk" autoComplete="off" />
        <p className="type-small text-content-muted">Lower case, numbers and dashes. Spaces become dashes.</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="channel-topic">What it is for (optional)</Label>
        <Input id="channel-topic" name="topic" maxLength={250} />
      </div>
      <label className="type-table flex items-start gap-3 text-content">
        <input type="checkbox" name="private" className="mt-1 size-4 accent-secondary" />
        <span>
          Private channel
          <span className="type-small block text-content-muted">Only the people in it can see it or read it. Admins included.</span>
        </span>
      </label>
      <PeoplePicker people={people} name="members" legend="Add people now (optional)" />
      <FormError state={state} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Creating" : "Create channel"}
        </Button>
      </div>
    </form>
  );
}

function NewDirectMessageForm({ people }: { people: ChatPerson[] }) {
  const [state, action, pending] = React.useActionState<MessageFormState, FormData>(openDirectMessage, {});
  return (
    <form action={action} className="flex max-w-xl flex-col gap-5">
      <PeoplePicker people={people} name="people" legend="Who is it with? Up to eight colleagues." />
      <p className="type-small text-content-muted">Only the people in a direct message can read it. Nobody can be added later: a different group is a new conversation.</p>
      <FormError state={state} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Opening" : "Open conversation"}
        </Button>
      </div>
    </form>
  );
}

function AddMembersDialog({ channelId, people }: { channelId: string; people: ChatPerson[] }) {
  const [open, setOpen] = React.useState(false);
  const [state, action, pending] = React.useActionState<MessageFormState, FormData>(addMembers, {});
  const done = React.useRef<number | undefined>(undefined);
  React.useEffect(() => {
    if (state.sentAt && state.sentAt !== done.current) {
      done.current = state.sentAt;
      setOpen(false);
    }
  }, [state.sentAt]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <UserPlus aria-hidden />
          Add people
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add people</DialogTitle>
          <DialogDescription>They will see the channel and its earlier messages.</DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="channel" value={channelId} />
          <PeoplePicker people={people} name="people" legend="Colleagues" />
          <FormError state={state} />
          <div>
            <Button type="submit" disabled={pending}>
              {pending ? "Adding" : "Add"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ChannelSettingsDialog({ channelId, topic }: { channelId: string; topic: string | null }) {
  const [open, setOpen] = React.useState(false);
  const [state, action, pending] = React.useActionState<MessageFormState, FormData>(updateChannel, {});
  const done = React.useRef<number | undefined>(undefined);
  React.useEffect(() => {
    if (state.sentAt && state.sentAt !== done.current) {
      done.current = state.sentAt;
      setOpen(false);
    }
  }, [state.sentAt]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          Settings
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Channel settings</DialogTitle>
          <DialogDescription>Any member can change the topic or archive the channel. Archived channels and their messages are kept.</DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="channel" value={channelId} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settings-topic">What it is for</Label>
            <Input id="settings-topic" name="topic" defaultValue={topic ?? ""} maxLength={250} />
          </div>
          <FormError state={state} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              Save
            </Button>
            <Button
              type="submit"
              name="archive"
              value="yes"
              variant="outline"
              disabled={pending}
              onClick={(e) => {
                if (!window.confirm("Archive this channel for everyone? It leaves the list; nothing is deleted.")) e.preventDefault();
              }}
            >
              Archive channel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export { AddMembersDialog, ChannelSettingsDialog, NewChannelForm, NewDirectMessageForm, PeoplePicker };
