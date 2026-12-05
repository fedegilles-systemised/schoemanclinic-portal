"use client";

import { useActionState } from "react";

import { FormMessage } from "@/components/profile/form-message";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { addLibraryDocument, archiveLibraryDocument, updateLibraryDocument, type LibraryFormState } from "@/lib/library/actions";

const initial: LibraryFormState = {};
const KINDS: [string, string][] = [
  ["protocol", "Protocol"],
  ["guide", "Guide or handout"],
  ["example_letter", "Example letter (patient details removed)"],
  ["research", "Research or paper summary"],
  ["other", "Other"],
];

type Doc = { id: string; title: string; kind: string; body: string; tags: string[]; source: string | null; useForAi: boolean };

/** Add a document to the library, or change one. Doctors and admins. */
export function LibraryForm({ doc }: { doc?: Doc }) {
  const [state, action, pending] = useActionState(doc ? updateLibraryDocument : addLibraryDocument, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      {doc ? <input type="hidden" name="id" value={doc.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="lib-title" label="Title">
          <Input id="lib-title" name="title" defaultValue={doc?.title} maxLength={200} required />
        </Field>
        <Field id="lib-kind" label="Kind">
          <Select id="lib-kind" name="kind" defaultValue={doc?.kind ?? "protocol"}>
            {KINDS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="lib-tags" label="Tags, separated by commas">
          <Input id="lib-tags" name="tags" defaultValue={doc?.tags.join(", ")} maxLength={400} placeholder="menopause, HRT, thyroid" />
        </Field>
        <Field id="lib-source" label="Source (a reference, link or author)">
          <Input id="lib-source" name="source" defaultValue={doc?.source ?? ""} maxLength={500} />
        </Field>
      </div>
      <Field id="lib-body" label="Text">
        <Textarea id="lib-body" name="body" defaultValue={doc?.body} rows={14} maxLength={200000} required />
      </Field>
      <label className="type-body flex items-start gap-3">
        <input type="checkbox" name="useForAi" defaultChecked={doc?.useForAi ?? true} className="mt-1 size-4 shrink-0 accent-secondary" />
        The assistant may use this in letter drafts and answers.
      </label>
      <label className="type-body flex items-start gap-3">
        <input type="checkbox" name="deidentified" required className="mt-1 size-4 shrink-0 accent-secondary" />
        No patient can be identified from this: names, dates of birth, addresses, contact details and clinic references are removed. The whole team can read it.
      </label>
      <FormMessage state={state} />
      <div>
        <Button type="submit" loading={pending}>
          {doc ? "Save" : "Add to the library"}
        </Button>
      </div>
    </form>
  );
}

export function ArchiveLibraryButton({ id, title }: { id: string; title: string }) {
  const [state, action, pending] = useActionState(archiveLibraryDocument, initial);
  return (
    <form action={action} className="flex flex-col gap-1">
      <input type="hidden" name="id" value={id} />
      <div>
        <ConfirmButton variant="destructive" size="sm" loading={pending} confirmTitle={`Archive ${title}?`} confirmText="It leaves the library and the assistant stops using it. It is kept in the history." confirmLabel="Archive" confirmVariant="destructive">
          Archive
        </ConfirmButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
