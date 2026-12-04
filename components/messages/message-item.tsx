"use client";

import * as React from "react";
import { Check, CircleHelp, Eye, FileText, HandHeart, Heart, MoreHorizontal, Pencil, Reply, SmilePlus, ThumbsUp, Trash2, type LucideIcon } from "lucide-react";

import { MessageBody } from "@/components/messages/message-body";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import type { ChatMessage } from "@/lib/data/messages";
import { formatDate, formatTime, initials } from "@/lib/format";
import { editMessage, removeMessage, toggleReaction } from "@/lib/messages/actions";
import { MAX_MESSAGE_LENGTH, REACTIONS, type ReactionKey } from "@/lib/messages/constants";
import { cn } from "@/lib/utils";

export const REACTION_ICONS: Record<ReactionKey, LucideIcon> = {
  "thumbs-up": ThumbsUp,
  done: Check,
  seen: Eye,
  thanks: HandHeart,
  heart: Heart,
  question: CircleHelp,
};

function fileSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** One message: who and when, the text, its files and reactions, and what the reader can do with it. */
function MessageItem({
  message,
  meId,
  memberNames,
  canAct,
  onReply,
  onChanged,
  compact = false,
  grouped = false,
}: {
  message: ChatMessage;
  meId: string;
  memberNames: string[];
  canAct: boolean;
  /** Opens the thread; absent inside a thread. */
  onReply?: () => void;
  /** Asks the conversation to fetch itself again after a change. */
  onChanged: () => void;
  compact?: boolean;
  /** Follows a message from the same person moments before: no name or picture, as in a chat app. */
  grouped?: boolean;
}) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(message.body);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const mine = message.authorId === meId;

  const run = (action: () => Promise<{ error?: string }>, after?: () => void) =>
    startTransition(async () => {
      const result = await action();
      setError(result.error ?? null);
      if (!result.error) {
        after?.();
        onChanged();
      }
    });

  return (
    <article
      aria-label={grouped ? `${message.authorName}, ${formatTime(message.createdAt)}` : undefined}
      className={cn("group relative flex gap-3 rounded-control px-3 py-1.5 transition-colors duration-150 ease-out hover:bg-surface-sunken", !grouped && "mt-1.5 pt-2", compact && "py-1")}
    >
      {grouped ? (
        <time
          dateTime={message.createdAt}
          title={`${formatDate(message.createdAt)}, ${formatTime(message.createdAt)}`}
          className="type-small w-8 shrink-0 pt-0.5 text-right text-content-muted tabular-nums opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
        >
          {formatTime(message.createdAt)}
        </time>
      ) : (
        <Avatar className="size-8">
          <AvatarFallback>{initials(message.authorName)}</AvatarFallback>
        </Avatar>
      )}
      <div className="min-w-0 flex-1">
        {grouped ? (
          message.edited && !message.removed ? <span className="type-small float-right text-content-muted">(edited)</span> : null
        ) : (
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="type-value text-content">{message.authorName}</span>
            <time dateTime={message.createdAt} title={`${formatDate(message.createdAt)}, ${formatTime(message.createdAt)}`} className="type-small text-content-muted">
              {formatTime(message.createdAt)}
            </time>
            {message.edited && !message.removed ? <span className="type-small text-content-muted">(edited)</span> : null}
          </div>
        )}

        {message.removed ? (
          <p className="type-body text-content-muted italic">This message was removed.</p>
        ) : editing ? (
          <form
            className="mt-1.5 flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              run(() => editMessage(message.id, draft), () => setEditing(false));
            }}
          >
            <Textarea aria-label="Edit message" value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={MAX_MESSAGE_LENGTH} />
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={pending}>
                Save
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => { setEditing(false); setDraft(message.body); }}>
                Cancel
              </Button>
            </div>
          </form>
        ) : message.body ? (
          <MessageBody body={message.body} memberNames={memberNames} patientLinks={message.patientLinks} />
        ) : null}

        {message.files.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {message.files.map((file) =>
              file.type.startsWith("image/") ? (
                <a key={file.id} href={`/clinic/messages/files/${file.id}`} target="_blank" rel="noopener" className="block overflow-hidden rounded-control border border-surface-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/clinic/messages/files/${file.id}`} alt={file.name} loading="lazy" className="max-h-56 max-w-72 object-contain" />
                </a>
              ) : (
                <a
                  key={file.id}
                  href={`/clinic/messages/files/${file.id}`}
                  target="_blank"
                  rel="noopener"
                  className="flex items-center gap-2 rounded-control border border-surface-border bg-surface-raised px-3 py-2 text-content no-underline hover:border-secondary-border"
                >
                  <FileText aria-hidden className="text-secondary" />
                  <span className="type-small max-w-56 truncate">{file.name}</span>
                  <span className="type-small text-content-muted">{fileSize(file.size)}</span>
                </a>
              ),
            )}
          </div>
        ) : null}

        {message.reactions.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {message.reactions.map((r) => {
              const Icon = REACTION_ICONS[r.key];
              const label = REACTIONS.find((x) => x.key === r.key)?.label ?? r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  disabled={!canAct || pending}
                  onClick={() => run(() => toggleReaction(message.id, r.key))}
                  title={`${label}: ${r.names.join(", ")}`}
                  aria-pressed={r.mine}
                  className={cn(
                    "type-small inline-flex h-pill items-center gap-1 rounded-pill border px-2 tabular-nums transition-colors duration-150 ease-out [&_svg]:size-3.5",
                    r.mine ? "border-secondary-border bg-surface-selected font-semibold text-content" : "border-surface-border bg-surface-raised text-content-muted hover:border-secondary-border",
                  )}
                >
                  <Icon aria-hidden />
                  <span className="sr-only">{label}</span>
                  {r.count}
                </button>
              );
            })}
          </div>
        ) : null}

        {onReply && message.replyCount > 0 ? (
          <button type="button" onClick={onReply} className="type-small mt-1.5 inline-flex items-center gap-1.5 text-secondary hover:underline">
            <Reply aria-hidden className="size-3.5" />
            <span>
              {`${message.replyCount} ${message.replyCount === 1 ? "reply" : "replies"}`}
              {message.lastReplyAt ? <span className="text-content-muted">{`, last at ${formatTime(message.lastReplyAt)}`}</span> : null}
            </span>
          </button>
        ) : null}
        {error ? <p role="alert" className="type-small mt-1 text-status-danger">{error}</p> : null}
      </div>

      {canAct && !message.removed && !editing ? (
        <div className="absolute top-1.5 right-2 flex items-center gap-0.5 rounded-control border border-surface-border bg-surface-raised opacity-0 transition-opacity duration-150 ease-out group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" aria-label="Add a reaction" className="size-control-sm">
                <SmilePlus aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {REACTIONS.map((r) => {
                const Icon = REACTION_ICONS[r.key];
                return (
                  <DropdownMenuItem key={r.key} onSelect={() => run(() => toggleReaction(message.id, r.key))}>
                    <Icon aria-hidden />
                    {r.label}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
          {onReply ? (
            <Button size="icon" variant="ghost" aria-label="Reply in a thread" className="size-control-sm" onClick={onReply}>
              <Reply aria-hidden />
            </Button>
          ) : null}
          {mine ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="ghost" aria-label="More" className="size-control-sm">
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => { setDraft(message.body); setEditing(true); }}>
                  <Pencil aria-hidden />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    if (window.confirm("Remove this message? It will show as removed to everyone.")) run(() => removeMessage(message.id));
                  }}
                >
                  <Trash2 aria-hidden />
                  Remove
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export { MessageItem };
