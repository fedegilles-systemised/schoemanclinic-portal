import Link from "next/link";
import * as React from "react";

import { cn } from "@/lib/utils";

const URL_PATTERN = /https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/;
const REF_PATTERN = /\bSC-\d{6}\b/;

/**
 * A message's text: mentions of colleagues in bold, web addresses as links, and clinic references
 * linked to the patient for those who can open them. Everything else is plain text.
 */
function MessageBody({
  body,
  memberNames,
  patientLinks,
  className,
}: {
  body: string;
  memberNames: string[];
  patientLinks: Record<string, string>;
  className?: string;
}) {
  const names = [...memberNames].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = [URL_PATTERN.source, REF_PATTERN.source, ...(names.length ? [`@(?:${names.join("|")})`] : [])];
  const pattern = new RegExp(parts.map((p) => `(${p})`).join("|"), "g");

  const out: React.ReactNode[] = [];
  let last = 0;
  for (const match of body.matchAll(pattern)) {
    const [token] = match;
    const at = match.index ?? 0;
    if (at > last) out.push(body.slice(last, at));
    if (token.startsWith("http")) {
      out.push(
        <a key={at} href={token} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2">
          {token}
        </a>,
      );
    } else if (token.startsWith("@")) {
      out.push(
        <span key={at} className="font-medium text-secondary">
          {token}
        </span>,
      );
    } else {
      const patientId = patientLinks[token];
      out.push(
        patientId ? (
          <Link key={at} href={`/clinic/patients/${patientId}`} prefetch={false} className="font-medium underline underline-offset-2">
            {token}
          </Link>
        ) : (
          token
        ),
      );
    }
    last = at + token.length;
  }
  if (last < body.length) out.push(body.slice(last));

  return <p className={cn("type-body break-words whitespace-pre-wrap", className)}>{out}</p>;
}

export { MessageBody };
