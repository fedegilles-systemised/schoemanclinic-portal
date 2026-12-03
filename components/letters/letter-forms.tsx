"use client";

import { useActionState, useState, type ChangeEvent } from "react";

import { FormMessage } from "@/components/profile/form-message";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { archiveLetter, createLetter, signLetter, updateLetter, type LetterFormState } from "@/lib/letters/actions";
import { SECTION_MAX, SECTIONS, type LetterContent } from "@/lib/letters/sections";

const initial: LetterFormState = {};

type Choice = { id: string; label: string };

export function NewLetterForm({ patientId, notes, reports }: { patientId: string; notes: Choice[]; reports: Choice[] }) {
  const [state, action, pending] = useActionState(createLetter, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="patientId" value={patientId} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="new-letter-title">Title</Label>
        <Input id="new-letter-title" name="title" defaultValue="Your consultation" maxLength={200} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-letter-note">Written from a note (optional)</Label>
          <Select id="new-letter-note" name="noteId" defaultValue="">
            <option value="">No note</option>
            {notes.map((note) => (
              <option key={note.id} value={note.id}>
                {note.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-letter-report">Fill in blood results from (optional)</Label>
          <Select id="new-letter-report" name="reportId" defaultValue="">
            <option value="">No report</option>
            {reports.map((report) => (
              <option key={report.id} value={report.id}>
                {report.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <FormMessage state={state} />
      <div>
        <Button type="submit" loading={pending}>
          Start letter
        </Button>
      </div>
    </form>
  );
}

/** The author's own draft: edit, sign or discard. */
export function LetterEditor({
  patientId,
  letterId,
  title,
  letterDate,
  content,
}: {
  patientId: string;
  letterId: string;
  title: string;
  letterDate: string;
  content: LetterContent;
}) {
  // One state for the three actions, so the message shown is always the latest one.
  const [state, run, pending] = useActionState(
    (previous: LetterFormState, next: { action: typeof updateLetter; formData: FormData }) => next.action(previous, next.formData),
    initial,
  );
  // The fields are held here: React resets an uncontrolled form after every action, and a refused
  // save or signature must never lose what the doctor typed.
  const [fields, setFields] = useState<Record<string, string>>({ ...content, title, letterDate });
  const bind = (name: string) => ({
    name,
    value: fields[name] ?? "",
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = event.target;
      setFields((current) => ({ ...current, [name]: value }));
    },
  });
  return (
    <div className="flex flex-col gap-4">
      <form action={(formData) => run({ action: updateLetter, formData })} className="flex flex-col gap-4">
        <input type="hidden" name="patientId" value={patientId} />
        <input type="hidden" name="letterId" value={letterId} />
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="letter-title">Title (not printed in the letter)</Label>
            <Input id="letter-title" {...bind("title")} maxLength={200} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="letter-date">Date</Label>
            <Input id="letter-date" type="date" {...bind("letterDate")} required />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="letter-greeting">Greeting</Label>
          <Input id="letter-greeting" {...bind("greeting")} maxLength={200} />
        </div>
        {SECTIONS.map((section) => (
          <div key={section.key} className="flex flex-col gap-1.5">
            <Label htmlFor={`letter-${section.key}`}>{section.label}</Label>
            <Textarea id={`letter-${section.key}`} {...bind(section.key)} maxLength={SECTION_MAX} className={section.rows} />
          </div>
        ))}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="letter-qualifications">Your qualifications, under your name</Label>
          <Input id="letter-qualifications" {...bind("qualifications")} maxLength={300} />
        </div>
        <p className="type-small text-content-muted">
          Empty parts are left out. Signing saves what is on screen and makes the letter final. It adds your name, job title and GMC number. Signing does not send it to the patient.
        </p>
        <FormMessage state={state} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="outline" loading={pending}>
            Save draft
          </Button>
          <ConfirmButton
            formAction={(formData) => run({ action: signLetter, formData })}
            disabled={pending}
            confirmTitle="Sign this letter?"
            confirmText="Once signed it is final: nobody can change it."
          >
            Sign and lock
          </ConfirmButton>
        </div>
      </form>
      <form action={(formData) => run({ action: archiveLetter, formData })}>
        <input type="hidden" name="patientId" value={patientId} />
        <input type="hidden" name="letterId" value={letterId} />
        <ConfirmButton variant="destructive" disabled={pending} confirmTitle="Discard this draft?" confirmText="It is kept in the record's history but no longer shown.">
          Discard draft
        </ConfirmButton>
      </form>
    </div>
  );
}
