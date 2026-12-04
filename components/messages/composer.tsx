"use client";

import * as React from "react";
import { Paperclip, SendHorizontal, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { ChatPerson } from "@/lib/data/messages";
import { postMessage, type MessageFormState } from "@/lib/messages/actions";
import { MAX_FILES_PER_MESSAGE, MAX_MESSAGE_LENGTH } from "@/lib/messages/constants";
import { cn } from "@/lib/utils";

/**
 * Writing a message: Enter sends, Shift and Enter starts a new line. Typing @ offers the people in
 * the conversation; a chosen name is sent as a mention, which tells them in the bell.
 */
function Composer({
  channelId,
  parentId,
  members,
  meId,
  placeholder,
  onSent,
}: {
  channelId: string;
  parentId?: string;
  members: ChatPerson[];
  meId: string;
  placeholder: string;
  onSent: () => void;
}) {
  const [state, action, pending] = React.useActionState<MessageFormState, FormData>(postMessage, {});
  const [body, setBody] = React.useState("");
  const [files, setFiles] = React.useState<File[]>([]);
  const [mentioned, setMentioned] = React.useState<ChatPerson[]>([]);
  const [query, setQuery] = React.useState<string | null>(null);
  const [highlight, setHighlight] = React.useState(0);
  const formRef = React.useRef<HTMLFormElement>(null);
  const textRef = React.useRef<HTMLTextAreaElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const lastSent = React.useRef<number | undefined>(undefined);
  const hintId = React.useId();

  React.useEffect(() => {
    if (state.sentAt && state.sentAt !== lastSent.current) {
      lastSent.current = state.sentAt;
      setBody("");
      setFiles([]);
      setMentioned([]);
      onSent();
      textRef.current?.focus();
    }
  }, [state.sentAt, onSent]);

  const others = members.filter((m) => m.id !== meId);
  const suggestions =
    query === null ? [] : others.filter((m) => m.name.toLowerCase().split(/\s+/).some((part) => part.startsWith(query.toLowerCase())) || m.name.toLowerCase().startsWith(query.toLowerCase())).slice(0, 6);

  const updateQuery = (value: string, caret: number) => {
    const match = /(^|\s)@([A-Za-z'-]{0,30})$/.exec(value.slice(0, caret));
    setQuery(match ? (match[2] ?? "") : null);
    setHighlight(0);
  };

  const choose = (person: ChatPerson) => {
    const el = textRef.current;
    const caret = el?.selectionStart ?? body.length;
    const before = body.slice(0, caret).replace(/@([A-Za-z'-]{0,30})$/, `@${person.name} `);
    const next = before + body.slice(caret);
    setBody(next);
    setMentioned((list) => (list.some((p) => p.id === person.id) ? list : [...list, person]));
    setQuery(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  };

  // One message carries up to 10 MB of files in all, the most a form can send.
  const tooBig = files.reduce((sum, f) => sum + f.size, 0) > 10 * 1024 * 1024;

  // Only names still in the text count as mentions.
  const mentionIds = mentioned.filter((p) => body.includes(`@${p.name}`)).map((p) => p.id);

  return (
    <form
      ref={formRef}
      action={(formData) => {
        formData.delete("files");
        for (const file of files) formData.append("files", file);
        action(formData);
      }}
      className="relative rounded-card border border-surface-border bg-surface-raised focus-within:border-secondary-border"
    >
      <input type="hidden" name="channel" value={channelId} />
      {parentId ? <input type="hidden" name="parent" value={parentId} /> : null}
      {mentionIds.map((id) => (
        <input key={id} type="hidden" name="mentions" value={id} />
      ))}

      {suggestions.length > 0 ? (
        <ul role="listbox" aria-label="People to mention" className="absolute bottom-full left-2 mb-1 w-64 overflow-hidden rounded-card border border-surface-border bg-surface-raised py-1">
          {suggestions.map((person, index) => (
            <li key={person.id} role="option" aria-selected={index === highlight}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(person)}
                className={cn("type-table w-full px-3 py-1.5 text-left text-content", index === highlight ? "bg-surface-selected" : "hover:bg-surface-sunken")}
              >
                {person.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {files.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5 px-3 pt-2">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="type-small inline-flex items-center gap-1 rounded-pill bg-surface-sunken py-0.5 pr-1 pl-2.5 text-content">
              <span className="max-w-48 truncate">{file.name}</span>
              <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles((list) => list.filter((_, i) => i !== index))} className="grid size-5 place-items-center text-content-muted hover:text-content">
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {/* One line that grows as you write: attach, the text, send. */}
      <div className="flex items-end gap-1 p-1.5">
        <input
          ref={fileRef}
          type="file"
          multiple
          accept="application/pdf,image/png,image/jpeg"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const chosen = Array.from(e.target.files ?? []);
            setFiles((list) => [...list, ...chosen].slice(0, MAX_FILES_PER_MESSAGE));
            e.target.value = "";
          }}
        />
        <Button type="button" size="icon" variant="ghost" aria-label="Attach a PDF or image" className="size-control-sm shrink-0" onClick={() => fileRef.current?.click()}>
          <Paperclip aria-hidden />
        </Button>
        <textarea
          ref={textRef}
          name="body"
          aria-label={placeholder}
          aria-describedby={hintId}
          placeholder={placeholder}
          value={body}
          maxLength={MAX_MESSAGE_LENGTH}
          rows={1}
          onChange={(e) => {
            setBody(e.target.value);
            updateQuery(e.target.value, e.target.selectionStart);
          }}
          onKeyDown={(e) => {
            if (suggestions.length > 0) {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setHighlight((h) => (h + (e.key === "ArrowDown" ? 1 : suggestions.length - 1)) % suggestions.length);
                return;
              }
              if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault();
                const person = suggestions[highlight];
                if (person) choose(person);
                return;
              }
              if (e.key === "Escape") {
                setQuery(null);
                return;
              }
            }
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (!pending && !tooBig && (body.trim() || files.length > 0)) formRef.current?.requestSubmit();
            }
          }}
          className="type-body block field-sizing-content max-h-48 min-h-control-sm flex-1 resize-none bg-transparent px-1.5 py-1.5 text-content placeholder:text-content-muted"
        />
        <Button type="submit" size="icon" aria-label={pending ? "Sending" : "Send"} className="size-control-sm shrink-0" disabled={pending || tooBig || (!body.trim() && files.length === 0)}>
          <SendHorizontal aria-hidden />
        </Button>
      </div>
      <p id={hintId} className="sr-only">
        Enter sends. Shift and Enter starts a new line. Type @ to mention someone.
      </p>
      {tooBig || state.error ? (
        <p role="alert" className="type-small px-3.5 pb-2 text-status-danger">
          {tooBig ? "The files come to more than 10 MB. Send them in more than one message." : state.error}
        </p>
      ) : null}
    </form>
  );
}

export { Composer };
