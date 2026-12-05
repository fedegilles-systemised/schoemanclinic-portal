"use client";

import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { askLibrary, askPanel, askRecord, type AskResult } from "@/lib/ai/actions";

/** A question to the assistant: about one patient's record, across patients, or to the clinic library. */
export function AskBox({ mode, patientId, placeholder }: { mode: "record" | "panel" | "library"; patientId?: string; placeholder: string }) {
  const [question, setQuestion] = React.useState("");
  const [result, setResult] = React.useState<AskResult | null>(null);
  const [pending, start] = React.useTransition();
  const ask = () =>
    start(async () => {
      setResult(null);
      setResult(mode === "record" && patientId ? await askRecord(patientId, question) : mode === "panel" ? await askPanel(question) : await askLibrary(question));
    });
  const id = React.useId();
  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim().length >= 5) ask();
        }}
      >
        <label htmlFor={id} className="sr-only">
          Your question
        </label>
        <div className="flex items-end gap-2">
          <Textarea
            id={id}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (question.trim().length >= 5 && !pending) ask();
              }
            }}
            placeholder={placeholder}
            rows={1}
            maxLength={1000}
            className="field-sizing-content max-h-40 min-h-control flex-1 resize-none"
          />
          <Button type="submit" loading={pending} disabled={question.trim().length < 5}>
            <Sparkles aria-hidden />
            Ask
          </Button>
        </div>
        <p className="type-small text-content-muted">Answers come from Claude, with their sources. Check them before acting: the clinical decision is yours.</p>
      </form>
      <div aria-live="polite">
        {pending ? <p className="type-small text-content-muted">Reading{mode === "record" ? " the record" : mode === "panel" ? " across patients" : " the library"}…</p> : null}
        {result?.error ? (
          <p role="alert" className="type-small text-status-danger">
            {result.error}
          </p>
        ) : null}
        {result?.answer ? (
          <div className="flex flex-col gap-3 rounded-card border border-surface-border bg-surface-raised p-4">
            <p className="type-body whitespace-pre-wrap text-content">{result.answer}</p>
            {result.sources?.length ? (
              <div>
                <h3 className="type-eyebrow mb-1 text-content-muted">Sources</h3>
                <ul className="type-small flex flex-col gap-0.5">
                  {result.sources.map((s) => (
                    <li key={s.id}>
                      [{s.id}] <Link href={s.href}>{s.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {result.patients?.length ? (
              <div>
                <h3 className="type-eyebrow mb-1 text-content-muted">Patients found ({result.patients.length})</h3>
                <ul className="type-small flex flex-col gap-0.5">
                  {result.patients.map((p) => (
                    <li key={p.id}>
                      <Link href={`/clinic/patients/${p.id}`}>{p.name}</Link> <span className="text-content-muted">· {p.clinicRef} · {p.detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
