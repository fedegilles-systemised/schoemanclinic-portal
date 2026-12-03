import "server-only";

import { Resend } from "resend";

import { getEmailEnv } from "@/lib/env";

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: { filename: string; content: Buffer }[];
  /** The same key never sends twice, for a day. */
  idempotencyKey?: string;
};

export type SendEmailResult =
  | { ok: true; id: string }
  /** refused: Resend answered that it would not send. Otherwise the email may have gone. */
  | { ok: false; error: string; refused: boolean };

/**
 * Sends one email through Resend. Used by invitations and by result release. Build the content
 * with the templates in lib/email/templates/app.ts: `sendEmail({ to, ...invitationEmail({ ... }) })`.
 * Emails must never carry clinical values: link to the portal instead. The one exception, decided by
 * the clinic on 3 December 2026, is a prescription attached to an email to a pharmacy.
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const env = getEmailEnv();
  const resend = new Resend(env.RESEND_API_KEY);

  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
    replyTo: input.replyTo ?? env.EMAIL_REPLY_TO,
    attachments: input.attachments,
  }, input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined);

  if (error || !data) {
    const status = error?.statusCode ?? 0;
    return { ok: false, error: error?.message ?? "Email could not be sent.", refused: status >= 400 && status < 500 && ![408, 409, 429].includes(status) };
  }
  return { ok: true, id: data.id };
}
