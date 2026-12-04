"use client";

import * as React from "react";
import { Mail, MessageCircle, NotebookPen, SendHorizontal } from "lucide-react";

import { CHANNEL_ICONS } from "@/components/patient-messages/channel-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { PatientMessage } from "@/lib/data/patient-messages";
import { formatLongDate, formatTime } from "@/lib/format";
import { addMessageToNotes } from "@/lib/notes/actions";
import { sendContactMessage, sendPatientMessage, type PatientMessageState } from "@/lib/patient-messages/actions";
import { CHANNEL_LABELS } from "@/lib/patient-messages/channels";
import { cn } from "@/lib/utils";

const POLL_MS = 15_000;

function dayOf(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date(iso));
}

function AddToNotes({ patientId, messageId }: { patientId: string; messageId: string }) {
  const [result, setResult] = React.useState<{ error?: string; saved?: string } | null>(null);
  const [pending, start] = React.useTransition();
  if (result?.saved) {
    return (
      <p role="status" className="type-small mt-2 text-status-success">
        {result.saved}
      </p>
    );
  }
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="ghost" loading={pending} onClick={() => start(async () => setResult(await addMessageToNotes(patientId, messageId)))}>
        <NotebookPen aria-hidden />
        Add to notes
      </Button>
      {result?.error ? (
        <span role="alert" className="type-small text-status-danger">
          {result.error}
        </span>
      ) : null}
    </div>
  );
}

function Bubble({ message, them, notesFor }: { message: PatientMessage; them: string; notesFor: string | null }) {
  const outbound = message.direction === "outbound";
  const Icon = CHANNEL_ICONS[message.channel];
  return (
    <div className={cn("flex", outbound ? "justify-end" : "justify-start")}>
      <article
        className={cn(
          "max-w-[min(36rem,85%)] rounded-card border px-4 py-3",
          outbound ? "border-secondary-border bg-surface-selected" : "border-surface-border bg-surface-raised",
        )}
      >
        <div className="type-small mb-1 flex flex-wrap items-center gap-x-2 text-content-muted">
          <Icon aria-hidden className="size-3.5" />
          <span>{CHANNEL_LABELS[message.channel]}</span>
          <span>{outbound ? (message.sentByName ? `from ${message.sentByName}` : "from the clinic") : `from ${them}`}</span>
          <time dateTime={message.sentAt}>{formatTime(message.sentAt)}</time>
        </div>
        {message.subject ? <p className="type-value mb-1 text-content">{message.subject}</p> : null}
        <p className="type-body break-words whitespace-pre-wrap text-content">{message.body || (message.channel === "call" ? (outbound ? "Call from the clinic" : `Call from ${them}`) : "(no text)")}</p>
        {notesFor && !outbound && message.channel !== "call" && message.body.trim() ? <AddToNotes patientId={notesFor} messageId={message.id} /> : null}
      </article>
    </div>
  );
}

/**
 * A patient's emails and WhatsApps with the clinic, oldest first, and the box to write in. It
 * fetches from GoHighLevel when opened and every few seconds while the tab is in view.
 */
function PatientConversation({
  target,
  initialMessages,
  canSend,
  hasEmail,
  hasPhone,
  mayWhatsApp,
  canAddToNotes = false,
}: {
  /** Doctors, nurses and longevity coaches can file a patient's message as a draft note. */
  canAddToNotes?: boolean;
  /** A patient's conversation, or that of a GoHighLevel contact who is not linked to a patient. */
  target: { kind: "patient" | "contact"; id: string };
  initialMessages: PatientMessage[];
  canSend: boolean;
  hasEmail: boolean;
  hasPhone: boolean;
  /** The patient agreed to WhatsApp, by their saved choice or on the registration form. */
  mayWhatsApp: boolean;
}) {
  const [fetched, setFetched] = React.useState<{ base: PatientMessage[]; messages: PatientMessage[] } | null>(null);
  const messages = fetched && fetched.base === initialMessages ? fetched.messages : initialMessages;
  const [channel, setChannel] = React.useState<"whatsapp" | "email">(hasPhone && mayWhatsApp ? "whatsapp" : "email");
  const [state, action, pending] = React.useActionState<PatientMessageState, FormData>(target.kind === "patient" ? sendPatientMessage : sendContactMessage, {});
  const them = target.kind === "patient" ? "the patient" : "the contact";
  const formRef = React.useRef<HTMLFormElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const lastSent = React.useRef<number | undefined>(undefined);
  const busy = React.useRef(false);

  const refresh = React.useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const response = await fetch(target.kind === "patient" ? `/api/clinic/patient-messages/${target.id}` : `/api/clinic/contacts/${target.id}`, { method: "POST", cache: "no-store" });
      // Signed out or timed out: reload, so the person is sent to sign in rather than left looking at the page.
      if (response.status === 401 || response.redirected) {
        window.location.reload();
        return;
      }
      const next = response.ok ? ((await response.json()) as { messages: PatientMessage[] | null }).messages : null;
      if (next) setFetched({ base: initialMessages, messages: next });
    } catch {
      // A dropped request is tried again on the next tick.
    } finally {
      busy.current = false;
    }
  }, [target.kind, target.id, initialMessages]);

  React.useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    // Once straight after opening, to pick up anything GoHighLevel has that the page did not.
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  React.useEffect(() => {
    if (state.sentAt && state.sentAt !== lastSent.current) {
      lastSent.current = state.sentAt;
      formRef.current?.reset();
      void refresh();
    }
  }, [state.sentAt, refresh]);

  React.useLayoutEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto rounded-card border border-surface-border bg-surface-sunken p-4">
        {messages.length === 0 ? (
          <p className="type-small text-content-muted">No messages yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((message, index) => {
              const previous = messages[index - 1];
              return (
                <React.Fragment key={message.id}>
                  {!previous || dayOf(previous.sentAt) !== dayOf(message.sentAt) ? (
                    <div className="type-eyebrow py-1 text-center text-content-muted" role="separator">
                      {formatLongDate(message.sentAt)}
                    </div>
                  ) : null}
                  <Bubble message={message} them={them} notesFor={canAddToNotes && target.kind === "patient" ? target.id : null} />
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      {canSend ? (
        <form ref={formRef} action={action} className="flex flex-col gap-2 rounded-card border border-surface-border bg-surface-raised p-3">
          <input type="hidden" name={target.kind === "patient" ? "patientId" : "contact"} value={target.id} />
          <input type="hidden" name="channel" value={channel} />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <div role="radiogroup" aria-label="Send as" className="flex gap-1.5">
              {(
                [
                  ["whatsapp", "WhatsApp", MessageCircle, hasPhone && mayWhatsApp],
                  ["email", "Email", Mail, hasEmail],
                ] as const
              ).map(([value, label, Icon, available]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={channel === value}
                  disabled={!available}
                  onClick={() => setChannel(value)}
                  className={cn(
                    "type-button-label inline-flex h-control-sm items-center gap-1.5 rounded-control border px-2.5 transition-colors duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-45",
                    channel === value ? "border-primary bg-primary text-primary-content" : "border-surface-border text-content hover:border-secondary-border",
                  )}
                >
                  <Icon aria-hidden className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>
            {!mayWhatsApp ? (
              <p className="type-small text-content-muted">
                {target.kind === "patient" ? "No WhatsApp: this patient has not agreed to it." : "No WhatsApp: they have not written in on WhatsApp."}
              </p>
            ) : !hasPhone ? (
              <p className="type-small text-content-muted">No WhatsApp: there is no mobile number.</p>
            ) : (
              <p className="type-small text-content-muted">Sent through GoHighLevel as the clinic; they see exactly what you write.</p>
            )}
          </div>
          {channel === "email" ? <Input name="subject" aria-label="Subject" placeholder="Subject" required maxLength={200} /> : null}
          <div className="flex items-end gap-2">
            <Textarea
              name="body"
              aria-label="Message"
              placeholder={channel === "email" ? "Write an email" : "Write a WhatsApp"}
              required
              rows={1}
              maxLength={channel === "email" ? 10000 : 1500}
              className="field-sizing-content max-h-48 min-h-control flex-1 resize-none"
            />
            <Button type="submit" disabled={pending}>
              <SendHorizontal aria-hidden />
              {pending ? "Sending" : "Send"}
            </Button>
          </div>
          {state.error ? (
            <p role="alert" className="type-small text-status-danger">
              {state.error}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}

export { PatientConversation };
