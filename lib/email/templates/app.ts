import { contactLineText } from "@/lib/email/contact";
import {
  button,
  escapeHtml,
  fineprint,
  linkFallback,
  paragraph,
  renderEmail,
  type EmailContent,
} from "@/lib/email/layout";

/**
 * The emails Clinic Hub sends itself, through Resend (lib/email/send.ts). Rules for every
 * one: never a result, a value, a diagnosis or a medicine. Say that something is ready and
 * link to the portal. Addresses come from the site's own address (SITE_URL), never from a
 * request, so a forged header cannot change where a link goes.
 */

type Base = { siteUrl: string };

/** Every email closes the same way: a sign-off, then phone, email and WhatsApp (added by the layout). */
const SIGN_OFF_HTML = "Regards,<br />The Schoeman Clinic team";
const SIGN_OFF_TEXT = "Regards,\nThe Schoeman Clinic team";

function textFooter(reason: string): string {
  return `${SIGN_OFF_TEXT}\n\n${contactLineText}\n\n${reason}\n\nThe Schoeman Clinic · A private Harley Street, Wimbledon and virtual clinic, London.\n`;
}

/** A person is invited to create an account. */
export function invitationEmail({
  siteUrl,
  firstName,
  inviterName,
  audience,
  acceptUrl,
  expiresInDays,
}: Base & {
  firstName?: string;
  inviterName?: string;
  audience: "patient" | "guardian" | "team";
  acceptUrl: string;
  expiresInDays: number;
}): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const who = inviterName ? `${inviterName} at The Schoeman Clinic` : "The Schoeman Clinic";
  const what =
    audience === "patient"
      ? "set up your account on the clinic's patient portal, where you can follow your appointments, tests and letters"
      : audience === "guardian"
        ? "set up your account on the clinic's patient portal, where you can see and manage the account of someone you look after"
        : "set up your account on the clinic's team portal";
  const dobNote =
    audience === "patient"
      ? " You will be asked for your date of birth."
      : audience === "guardian"
        ? " You will be asked for the patient's date of birth."
        : "";
  const expiry = `This link works once and expires in ${expiresInDays} ${expiresInDays === 1 ? "day" : "days"}.${dobNote}`;
  const reason = "You are receiving this email because the clinic invited this address to create an account.";

  return {
    subject: "Your invitation to The Schoeman Clinic",
    html: renderEmail({
      siteUrl,
      preheader: "Set up your account at The Schoeman Clinic.",
      eyebrow: "Invitation",
      title: { before: "Welcome to ", accent: "The Schoeman Clinic" },
      body:
        paragraph(escapeHtml(hello)) +
        paragraph(`${escapeHtml(who)} has invited you to ${what}. You will choose your own password.`) +
        button("Set up your account", acceptUrl) +
        linkFallback(acceptUrl) +
        paragraph(SIGN_OFF_HTML) +
        fineprint(`${escapeHtml(expiry)} If you were not expecting this, you can ignore this email.`),
      reason,
    }),
    text: `${hello}\n\n${who} has invited you to ${what}. You will choose your own password.\n\nSet up your account: ${acceptUrl}\n\n${expiry} If you were not expecting this, you can ignore this email.\n\n${textFooter(reason)}`,
  };
}

/** A guardian is told that the clinic has confirmed their access to a patient's account. */
export function guardianAccessEmail({
  siteUrl,
  guardianFirstName,
  patientFirstName,
  canAct,
  signInUrl,
}: Base & {
  guardianFirstName?: string;
  patientFirstName: string;
  canAct: boolean;
  signInUrl: string;
}): EmailContent {
  const hello = guardianFirstName ? `Dear ${guardianFirstName},` : "Hello,";
  const scope = canAct
    ? "view their portal, and ask the clinic questions, request repeat prescriptions and pay on their behalf"
    : "view their portal";
  const reason = "You are receiving this email because the clinic confirmed your access to a patient's account.";

  return {
    subject: `Your access to ${patientFirstName}'s account at The Schoeman Clinic`,
    html: renderEmail({
      siteUrl,
      preheader: `The clinic has confirmed your access to ${patientFirstName}'s account.`,
      eyebrow: "Guardian access",
      title: { before: "Your access is ", accent: "confirmed" },
      body:
        paragraph(escapeHtml(hello)) +
        paragraph(`The Schoeman Clinic has confirmed you as a guardian for ${escapeHtml(patientFirstName)}. You can ${scope}.`) +
        button("Sign in", signInUrl) +
        paragraph(SIGN_OFF_HTML) +
        fineprint("If you did not expect this, please contact the clinic."),
      reason,
    }),
    text: `${hello}\n\nThe Schoeman Clinic has confirmed you as a guardian for ${patientFirstName}. You can ${scope}.\n\nSign in: ${signInUrl}\n\nIf you did not expect this, please contact the clinic.\n\n${textFooter(reason)}`,
  };
}

/** The clinic's lead is told that a doctor or an admin has been invited. */
export function teamInviteAlertEmail({
  siteUrl,
  inviterName,
  invitedEmail,
  roleLabel,
  teamUrl,
}: Base & { inviterName: string; invitedEmail: string; roleLabel: string; teamUrl: string }): EmailContent {
  const reason = "You are receiving this email because the clinic asked to be told whenever a doctor or an admin is invited.";
  const line = `${inviterName} invited ${invitedEmail} to join the team as ${roleLabel === "Admin" ? "an admin" : "a doctor"}.`;

  return {
    subject: `${roleLabel} invitation sent: ${invitedEmail}`,
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Team",
      title: { before: "A new ", accent: roleLabel.toLowerCase(), after: " was invited" },
      body:
        paragraph("Hello,") +
        paragraph(escapeHtml(line)) +
        paragraph("If you did not expect this, cancel the invitation from Team and settings before it is accepted.") +
        button("Open Team and settings", teamUrl) +
        paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `Hello,\n\n${line}\n\nIf you did not expect this, cancel the invitation from Team and settings before it is accepted.\n\nOpen Team and settings: ${teamUrl}\n\n${textFooter(reason)}`,
  };
}

/** A patient's appointment is booked, or cancelled by the team. Time and clinician only: never the type, which may hint at a condition. */
export function appointmentEmail({
  siteUrl,
  firstName,
  when,
  clinicianName,
  cancelled,
  moved = false,
  portalUrl,
  bookedOnline = false,
}: Base & { firstName?: string; when: string; clinicianName: string; cancelled: boolean; moved?: boolean; portalUrl: string | null; bookedOnline?: boolean }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line = cancelled
    ? `Your appointment with ${clinicianName} on ${when} has been cancelled.`
    : moved
      ? `Your appointment has moved. It is now with ${clinicianName} on ${when}.`
      : `Your appointment with ${clinicianName} is booked for ${when}.`;
  const policy = cancelled
    ? "If you did not expect this, or would like a new time, please contact the clinic."
    : "If you need to change or cancel it, please contact the clinic at least 48 hours before.";
  const reason = "You are receiving this email because you have an appointment at The Schoeman Clinic.";
  const check = bookedOnline ? NOT_YOU : null;
  return {
    subject: cancelled ? "Your appointment has been cancelled" : moved ? "Your appointment has moved" : "Your appointment is booked",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Appointments",
      title: cancelled
        ? { before: "Appointment ", accent: "cancelled" }
        : moved
          ? { before: "Your appointment has ", accent: "moved" }
          : { before: "Your appointment is ", accent: "booked" },
      body:
        paragraph(escapeHtml(hello)) +
        paragraph(escapeHtml(line)) +
        paragraph(escapeHtml(policy)) +
        (check ? paragraph(escapeHtml(check)) : "") +
        (portalUrl ? button("View your appointments", portalUrl) : "") +
        paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\n${policy}\n\n${check ? `${check}\n\n` : ""}${portalUrl ? `View your appointments: ${portalUrl}\n\n` : ""}${textFooter(reason)}`,
  };
}

/** A patient is told that a result has been shared. It carries no value or verdict. */
export function resultReadyEmail({
  siteUrl,
  firstName,
  portalUrl,
}: Base & { firstName?: string; portalUrl: string }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const reason = "You are receiving this email because you have an account at The Schoeman Clinic.";

  return {
    subject: "A new result is ready in your portal",
    html: renderEmail({
      siteUrl,
      preheader: "Sign in to see it.",
      eyebrow: "Your results",
      title: { before: "A new result is ", accent: "ready" },
      body:
        paragraph(escapeHtml(hello)) +
        paragraph("A doctor at The Schoeman Clinic has reviewed one of your tests and shared it with you in your portal.") +
        button("View in your portal", portalUrl) +
        paragraph(SIGN_OFF_HTML) +
        fineprint("For your privacy, we never send results by email. You will be asked to sign in."),
      reason,
    }),
    text: `${hello}\n\nA doctor at The Schoeman Clinic has reviewed one of your tests and shared it with you in your portal.\n\nView in your portal: ${portalUrl}\n\nFor your privacy, we never send results by email. You will be asked to sign in.\n\n${textFooter(reason)}`,
  };
}

/** The clinic's inbox is told a question is waiting. It carries no name, subject or words of the question. */
export function questionAlertEmail({ siteUrl, questionsUrl }: Base & { questionsUrl: string }): EmailContent {
  const reason = "You are receiving this email because this address receives the clinic's portal questions.";
  const line = "A patient has asked a question in the portal. Sign in to Clinic Hub to read and reply.";
  return {
    subject: "A new question is waiting in Clinic Hub",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Ask the clinic",
      title: { before: "A new ", accent: "question" },
      body: paragraph("Hello,") + paragraph(escapeHtml(line)) + button("Open questions", questionsUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `Hello,\n\n${line}\n\nOpen questions: ${questionsUrl}\n\n${textFooter(reason)}`,
  };
}

/** A patient is told the clinic has replied. The reply itself stays in the portal. */
export function questionReplyEmail({
  siteUrl,
  firstName,
  portalUrl,
}: Base & { firstName?: string; portalUrl: string }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line = "The clinic has replied to your question. For your privacy, the reply is in your portal.";
  const reason = "You are receiving this email because you asked The Schoeman Clinic a question in your portal.";
  return {
    subject: "The clinic has replied to your question",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Ask the clinic",
      title: { before: "The clinic has ", accent: "replied" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + button("Read the reply", portalUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\nRead the reply: ${portalUrl}\n\n${textFooter(reason)}`,
  };
}

/** A patient is told a letter or document has been shared. Never its title, which may name a condition. */
export function documentSharedEmail({
  siteUrl,
  firstName,
  portalUrl,
}: Base & { firstName?: string; portalUrl: string }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line = "The clinic has shared a new letter or document with you in your portal.";
  const reason = "You are receiving this email because you have an account at The Schoeman Clinic.";
  return {
    subject: "A new document is in your portal",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Letters and documents",
      title: { before: "A new ", accent: "document" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + button("Open your documents", portalUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\nOpen your documents: ${portalUrl}\n\n${textFooter(reason)}`,
  };
}

/** The clinic's inbox is told a repeat prescription request needs the team. No name and no medicine. */
export function repeatPaidAlertEmail({ siteUrl, requestUrl, paid }: Base & { requestUrl: string; paid: boolean }): EmailContent {
  const reason = "You are receiving this email because this address receives the clinic's repeat prescription alerts.";
  const line = paid
    ? "A repeat prescription request has been paid for and is ready to be looked at. Sign in to Clinic Hub to see it."
    : "A patient has requested a repeat prescription. Online payment is not switched on, so please check the fee. Sign in to Clinic Hub to see it.";
  return {
    subject: paid ? "A paid repeat prescription request is waiting" : "A new repeat prescription request is waiting",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Prescriptions",
      title: paid ? { before: "A repeat request is ", accent: "paid" } : { before: "A new repeat ", accent: "request" },
      body: paragraph("Hello,") + paragraph(escapeHtml(line)) + button("Open the request", requestUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `Hello,\n\n${line}\n\nOpen the request: ${requestUrl}\n\n${textFooter(reason)}`,
  };
}

/** The clinic inbox is told that a lab file has arrived in the import queue. Links only: never a name. */
export function labFileAlertEmail({ siteUrl, queueUrl }: Base & { queueUrl: string }): EmailContent {
  const reason = "You are receiving this email because this address receives the clinic's lab file alerts.";
  const line = "A lab report has arrived and is waiting in the import queue. Sign in to Clinic Hub to enter its values or to match it to a patient.";
  return {
    subject: "A lab report is waiting in the import queue",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Results",
      title: { before: "A lab report has ", accent: "arrived" },
      body: paragraph("Hello,") + paragraph(escapeHtml(line)) + button("Open the import queue", queueUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `Hello,\n\n${line}\n\nOpen the import queue: ${queueUrl}\n\n${textFooter(reason)}`,
  };
}

/** A patient is told their repeat request and payment have reached the clinic. */
export function repeatReceivedEmail({
  siteUrl,
  firstName,
  portalUrl,
}: Base & { firstName?: string; portalUrl: string }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line = "Thank you. We have received your repeat prescription request and your payment. The clinic will review it, and you can follow its progress in your portal.";
  const reason = "You are receiving this email because you requested a repeat prescription in your portal.";
  return {
    subject: "We have received your repeat prescription request",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Prescriptions",
      title: { before: "Request ", accent: "received" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + button("Follow your request", portalUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\nFollow your request: ${portalUrl}\n\n${textFooter(reason)}`,
  };
}

const REPEAT_UPDATE_LINES = {
  approved: { subject: "Your repeat prescription request is approved", accent: "approved", line: "Your repeat prescription request has been approved. You can follow it in your portal until it goes to the pharmacy." },
  sent_to_pharmacy: { subject: "Your repeat prescription has gone to the pharmacy", accent: "sent", line: "Your repeat prescription has been sent to the pharmacy." },
  declined: { subject: "An update on your repeat prescription request", accent: "update", line: "There is an update on your repeat prescription request. For your privacy, the details are in your portal." },
} as const;

/** A patient is told their repeat request has moved on. The clinic's note stays in the portal. */
export function repeatUpdateEmail({
  siteUrl,
  firstName,
  portalUrl,
  status,
}: Base & { firstName?: string; portalUrl: string; status: keyof typeof REPEAT_UPDATE_LINES }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const { subject, accent, line } = REPEAT_UPDATE_LINES[status];
  const reason = "You are receiving this email because you requested a repeat prescription in your portal.";
  return {
    subject,
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Prescriptions",
      title: { before: "Your request: ", accent },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + button("View your request", portalUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\nView your request: ${portalUrl}\n\n${textFooter(reason)}`,
  };
}

/** A patient is reminded, three weeks ahead, that a prescription will run out. Never which one. */
export function runOutReminderEmail({
  siteUrl,
  firstName,
  portalUrl,
}: Base & { firstName?: string; portalUrl: string }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line =
    "One of your prescriptions runs out within the next three weeks. Please request a repeat in your portal now, so there is time to prepare it and send it to you.";
  const reason = "You are receiving this email because you have a prescription with The Schoeman Clinic.";
  return {
    subject: "Time to request your repeat prescription",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Prescriptions",
      title: { before: "Time to ", accent: "reorder" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + button("Request a repeat", portalUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\nRequest a repeat: ${portalUrl}\n\n${textFooter(reason)}`,
  };
}

/** A patient is asked for feedback after an appointment, or reminded once. */
export function feedbackRequestEmail({
  siteUrl,
  firstName,
  surveyUrl,
  reminder,
}: Base & { firstName?: string; surveyUrl: string; reminder: boolean }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line = reminder
    ? "A few days ago we asked how your recent appointment went. We would value your answer if you have a moment. It takes less than a minute, and every answer is read by the clinic."
    : "Thank you for your recent appointment. We would value a minute of your time to hear how it went. Every answer is read by the clinic.";
  const reason = "You are receiving this email because you recently had an appointment with The Schoeman Clinic.";
  return {
    subject: reminder ? "A reminder: how was your appointment?" : "How was your appointment?",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Your feedback",
      title: { before: "How did we ", accent: "do" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + button("Share your feedback", surveyUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\nShare your feedback: ${surveyUrl}\n\n${textFooter(reason)}`,
  };
}

/** The clinic inbox is told that feedback needs a follow-up. No name and nothing the patient wrote. */
export function feedbackAlertEmail({ siteUrl, feedbackUrl, urgent }: Base & { feedbackUrl: string; urgent: boolean }): EmailContent {
  const reason = "You are receiving this email because this address receives the clinic's patient feedback alerts.";
  const line = urgent
    ? "A patient's feedback needs a follow-up today. Sign in to Clinic Hub to read it and record the follow-up."
    : "A patient's feedback needs a follow-up within two working days. Sign in to Clinic Hub to read it and record the follow-up.";
  return {
    subject: urgent ? "Patient feedback to follow up today" : "Patient feedback to follow up",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Patient feedback",
      title: { before: "Feedback to ", accent: "follow up" },
      body: paragraph("Hello,") + paragraph(escapeHtml(line)) + button("Open the feedback", feedbackUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `Hello,\n\n${line}\n\nOpen the feedback: ${feedbackUrl}\n\n${textFooter(reason)}`,
  };
}

/** Online bookings need no account, so every confirmation asks the patient to report one they did not make (S-192). */
const NOT_YOU = "This appointment was booked on our website. If you did not book it, please contact the clinic so we can cancel it.";

/** A new patient who booked online is told it is booked and what happens next. No portal link yet. */
export function onlineBookingEmail({
  siteUrl,
  firstName,
  when,
  clinicianName,
}: Base & { firstName?: string; when: string; clinicianName: string }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line = `Your appointment with ${clinicianName} is booked for ${when}.`;
  const next =
    "Before your appointment the clinic will be in touch to confirm your details and invite you to your patient portal, where you will find forms to complete and, later, your results.";
  const policy = "If you need to change or cancel it, please contact the clinic at least 48 hours before.";
  const reason = "You are receiving this email because an appointment was booked with this email address on The Schoeman Clinic's website.";
  return {
    subject: "Your appointment is booked",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Appointments",
      title: { before: "Your appointment is ", accent: "booked" },
      body:
        paragraph(escapeHtml(hello)) +
        paragraph(escapeHtml(line)) +
        paragraph(escapeHtml(next)) +
        paragraph(escapeHtml(policy)) +
        paragraph(escapeHtml(NOT_YOU)) +
        paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\n${next}\n\n${policy}\n\n${NOT_YOU}\n\n${textFooter(reason)}`,
  };
}

/** A patient is told a blood test has been ordered and is waiting for payment. Never which panel. */
export function bloodsOrderedEmail({
  siteUrl,
  firstName,
  portalUrl,
  dueBy,
}: Base & { firstName?: string; portalUrl: string; dueBy?: string | null }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line = dueBy
    ? `Your clinician has ordered a blood test for you. Please pay for it and have your sample taken by ${dueBy}, so the results are ready for your appointment.`
    : "Your clinician has ordered a blood test for you. Please pay for it in your portal, and the sample details will follow.";
  const reason = "You are receiving this email because a blood test was ordered for you at The Schoeman Clinic.";
  return {
    subject: "Your blood test is ready to book",
    html: renderEmail({
      siteUrl,
      preheader: "Pay for your blood test in your portal.",
      eyebrow: "Blood tests",
      title: { before: "Your blood test is ", accent: "ready" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + button("View your order", portalUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\nView your order: ${portalUrl}\n\n${textFooter(reason)}`,
  };
}

/** The fee of a repeat prescription request has been refunded. Never which medicine. */
export function repeatRefundedEmail({ siteUrl, firstName, amount }: Base & { firstName?: string; amount: string }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line = `We have refunded ${amount}, the fee for your repeat prescription request, to the card you paid with. Your bank decides when it shows on your statement, usually within 10 working days. If you have any questions, please reply to this email.`;
  const reason = "You are receiving this email because a payment to The Schoeman Clinic was refunded.";
  return {
    subject: "Your repeat prescription fee has been refunded",
    html: renderEmail({
      siteUrl,
      preheader: "The refund is on its way to your card.",
      eyebrow: "Repeat prescriptions",
      title: { before: "Your fee has been ", accent: "refunded" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\n${textFooter(reason)}`,
  };
}

/** An unpaid blood test order: a reminder, or word that it has lapsed. Never which panel. */
export function bloodsReminderEmail({
  siteUrl,
  firstName,
  portalUrl,
  kind,
  dueBy,
}: Base & { firstName?: string; portalUrl: string; kind: "reminder" | "lapsed"; dueBy?: string | null }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line =
    kind === "reminder"
      ? `Your blood test is still waiting for payment${dueBy ? `, and is due by ${dueBy}` : ""}. Please open your order to pay and see how to prepare. If you no longer need it, you can ignore this email.`
      : "Your blood test order has now closed because it was not paid for within 30 days. If you still need the test, please contact the clinic and we will set up a new order.";
  const reason = "You are receiving this email because a blood test was ordered for you at The Schoeman Clinic.";
  return {
    subject: kind === "reminder" ? "Your blood test is waiting for payment" : "Your blood test order has closed",
    html: renderEmail({
      siteUrl,
      preheader: kind === "reminder" ? "Open your order to pay and see how to prepare." : "Contact the clinic if you still need the test.",
      eyebrow: "Blood tests",
      title: kind === "reminder" ? { before: "Your blood test is ", accent: "waiting" } : { before: "Your order has ", accent: "closed" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + (kind === "reminder" ? button("Open your order", portalUrl) : "") + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\n${kind === "reminder" ? `Open your order: ${portalUrl}\n\n` : ""}${textFooter(reason)}`,
  };
}

/** The clinic has refunded a blood test. Never which panel. */
export function bloodsRefundedEmail({
  siteUrl,
  firstName,
  amount,
}: Base & { firstName?: string; amount: string }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line = `We have refunded ${amount} for your blood test, to the card you paid with. Your bank decides when it shows on your statement, usually within 10 working days. If you have any questions, please reply to this email.`;
  const reason = "You are receiving this email because a payment for a blood test at The Schoeman Clinic was refunded.";
  return {
    subject: "Your blood test has been refunded",
    html: renderEmail({
      siteUrl,
      preheader: "The refund is on its way to your card.",
      eyebrow: "Blood tests",
      title: { before: "Your payment has been ", accent: "refunded" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\n${textFooter(reason)}`,
  };
}

/** The receipt, and where to find the barcode and the preparation. Never which panel. */
export function bloodsPaidEmail({
  siteUrl,
  firstName,
  portalUrl,
  amount,
}: Base & { firstName?: string; portalUrl: string; amount: string }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line = `Thank you. We have received your payment of ${amount} for your blood test. Your request form and barcode, and how to prepare, are in your portal.`;
  const reason = "You are receiving this email because you paid for a blood test at The Schoeman Clinic.";
  return {
    subject: "We have received your payment",
    html: renderEmail({
      siteUrl,
      preheader: "Your barcode and preparation are in your portal.",
      eyebrow: "Blood tests",
      title: { before: "Payment ", accent: "received" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + button("Open your order", portalUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\nOpen your order: ${portalUrl}\n\n${textFooter(reason)}`,
  };
}

/** Bloods for a coming appointment are not in. Never which tests. */
export function appointmentBloodsReminderEmail({
  siteUrl,
  firstName,
  weeks,
  clinicianName,
  takeBy,
  portalUrl,
  hasOrder,
}: Base & { firstName?: string; weeks: number; clinicianName: string; takeBy: string | null; portalUrl: string; hasOrder: boolean }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const when = takeBy ? `by ${takeBy}` : "as soon as possible";
  const line = `Your appointment with ${clinicianName} is in about ${weeks === 1 ? "a week" : `${weeks} weeks`}. Please have your blood test taken ${when}, so your doctor has your results at your appointment.`;
  const next = hasOrder ? "Your order is in your portal." : "If you have not received your blood test order, please contact the clinic.";
  const reason = "You are receiving this email because you have an appointment at The Schoeman Clinic.";
  return {
    subject: "A reminder to have your blood test",
    html: renderEmail({
      siteUrl,
      preheader: "Please have your blood test taken before your appointment.",
      eyebrow: "Blood tests",
      title: { before: "A reminder about your ", accent: "blood test" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + paragraph(escapeHtml(next)) + button("Open your portal", portalUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\n${next}\n\nOpen your portal: ${portalUrl}\n\n${textFooter(reason)}`,
  };
}

/** Three days before an appointment, in Dr Schoeman's words of 2 December 2026. Never the type. */
export function threeDayReminderEmail({
  siteUrl,
  firstName,
  clinicianName,
  day,
  time,
  where,
  fee,
}: Base & { firstName?: string; clinicianName: string; day: string; time: string; where: string; /** Set once cards are saved at booking. */ fee?: string | null }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const lines = [
    `We are looking forward to welcoming you for your appointment with ${clinicianName} on ${day} at ${time} UK time. Your appointment will be ${where}.`,
    "If you are joining us from outside the UK, please check the time where you are. London is on Greenwich Mean Time (GMT) from late October to late March, and British Summer Time (BST, GMT+1) for the rest of the year.",
    "Before your appointment: if we asked you to complete blood tests or questionnaires before your visit, please make sure these are done so your doctor can review everything with you in full. For appointments in clinic, please arrive a few minutes early. For virtual appointments, join from somewhere quiet and private, with a good internet connection.",
    "If your plans change: we understand that life does not always go to plan, and we would always rather hear from you than not. Each consultation is time set aside especially for you. We keep a waiting list of patients hoping for an earlier appointment, so when we have enough notice we can offer your time to someone else.",
    "We ask for at least 48 hours' notice to cancel or reschedule, not counting weekends and UK bank holidays. Our team is available Monday to Friday, 9am to 5pm UK time. A message that reaches us outside these hours is treated as received when the clinic next opens.",
    ...(fee
      ? [
          `If we receive less than 48 hours' notice, or you are unable to attend, a late cancellation fee equal to your consultation fee (${fee}) will be taken from the card you registered when booking. This is the only charge for a late cancellation or a missed appointment, and we will send a receipt. If something unexpected or serious happens, please talk to us.`,
          "Your card is held securely by our payment provider, Stripe, and is never stored by the clinic. It is only used for charges described in our booking terms.",
        ]
      : []),
    "To make changes, reply to this email, email info@theschoemanclinic.com, or call +44 (0)20 3006 3224.",
  ];
  const reason = "You are receiving this email because you have an appointment at The Schoeman Clinic.";
  return {
    subject: `Looking forward to seeing you on ${day}`,
    html: renderEmail({
      siteUrl,
      preheader: `Your appointment is on ${day} at ${time} UK time.`,
      eyebrow: "Appointments",
      title: { before: "We look forward to ", accent: "seeing you" },
      body: paragraph(escapeHtml(hello)) + lines.map((line) => paragraph(escapeHtml(line))).join("") + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${lines.join("\n\n")}\n\n${textFooter(reason)}`,
  };
}

/** The clinic inbox is told that bloods are missing a week before appointments. No name or result. */
export function missingBloodsAlertEmail({ siteUrl, dashboardUrl, count }: Base & { dashboardUrl: string; count: number }): EmailContent {
  const reason = "You are receiving this email because this address receives the clinic's missing blood test alerts.";
  const line = `${count === 1 ? "A patient has" : `${count} patients have`} no blood results a week before an appointment. Open the dashboard to follow up or move the appointment.`;
  return {
    subject: "Bloods still missing for an appointment",
    html: renderEmail({
      siteUrl,
      preheader: line,
      eyebrow: "Blood tests",
      title: { before: "Bloods still ", accent: "missing" },
      body: paragraph("Hello,") + paragraph(escapeHtml(line)) + button("Open the dashboard", dashboardUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `Hello,\n\n${line}\n\nOpen the dashboard: ${dashboardUrl}\n\n${textFooter(reason)}`,
  };
}

/** Part of a payment returned. Never what it paid for. */
export function partRefundedEmail({ siteUrl, firstName, amount }: Base & { firstName?: string; amount: string }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const line = `We have refunded ${amount}, part of a payment you made, to the card you paid with. Your bank decides when it shows on your statement, usually within 10 working days. If you have any questions, please reply to this email.`;
  const reason = "You are receiving this email because a payment to The Schoeman Clinic was refunded.";
  return {
    subject: "Part of your payment has been refunded",
    html: renderEmail({
      siteUrl,
      preheader: "The refund is on its way to your card.",
      eyebrow: "Payments",
      title: { before: "A refund is ", accent: "on its way" },
      body: paragraph(escapeHtml(hello)) + paragraph(escapeHtml(line)) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${line}\n\n${textFooter(reason)}`,
  };
}

/** The receipt for a late cancellation or missed appointment fee. */
export function lateFeeReceiptEmail({ siteUrl, firstName, amount, appointmentDate }: Base & { firstName?: string; amount: string; appointmentDate: string }): EmailContent {
  const hello = firstName ? `Dear ${firstName},` : "Hello,";
  const lines = [
    `This is your receipt for ${amount}, charged to your saved card under our cancellation policy for your appointment on ${appointmentDate}.`,
    "This is the only charge for a late cancellation or a missed appointment. If something unexpected or serious happened, please talk to us: reply to this email, write to info@theschoemanclinic.com or call +44 (0)20 3006 3224.",
  ];
  const reason = "You are receiving this email because a payment to The Schoeman Clinic was taken.";
  return {
    subject: "Your receipt: cancellation fee",
    html: renderEmail({
      siteUrl,
      preheader: "Your receipt from The Schoeman Clinic.",
      eyebrow: "Payments",
      title: { before: "Your ", accent: "receipt" },
      body: paragraph(escapeHtml(hello)) + lines.map((line) => paragraph(escapeHtml(line))).join("") + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${hello}\n\n${lines.join("\n\n")}\n\n${textFooter(reason)}`,
  };
}

/** To a pharmacy, with a prescription attached. The message itself names no patient or medicine. */
export function pharmacyPrescriptionEmail({ siteUrl, reference }: Base & { reference: string }): EmailContent {
  const lines = [
    `Please find attached a private prescription from The Schoeman Clinic, reference ${reference}.`,
    "If anything is unclear, or you cannot dispense it, please call us on +44 (0)20 3006 3224 or reply to info@theschoemanclinic.com.",
  ];
  const reason = "You are receiving this email because The Schoeman Clinic sends prescriptions to your pharmacy.";
  return {
    subject: `Prescription from The Schoeman Clinic, reference ${reference}`,
    html: renderEmail({
      siteUrl,
      preheader: "A private prescription is attached.",
      eyebrow: "Prescriptions",
      title: { before: "A ", accent: "prescription" },
      body: paragraph("Hello,") + lines.map((line) => paragraph(escapeHtml(line))).join("") + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `Hello,\n\n${lines.join("\n\n")}\n\n${textFooter(reason)}`,
  };
}

/** The clinic asks a patient to read and sign a document in their portal. Nothing about the document itself. */
export function signatureRequestEmail({ siteUrl, firstName, portalUrl }: Base & { firstName?: string; portalUrl: string }): EmailContent {
  const greeting = firstName ? `Dear ${firstName},` : "Hello,";
  const line = "The clinic has asked you to read and sign a document. You can do it in your portal in a minute or two.";
  const reason = "You are receiving this email because you have an account at The Schoeman Clinic.";
  return {
    subject: "A document to sign",
    html: renderEmail({
      siteUrl,
      preheader: "Please read and sign a document in your portal.",
      eyebrow: "Letters and documents",
      title: { before: "A document to ", accent: "sign" },
      body: paragraph(escapeHtml(greeting)) + paragraph(escapeHtml(line)) + button("Open your documents", portalUrl) + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${greeting}\n\n${line}\n\nOpen your documents: ${portalUrl}\n\n${textFooter(reason)}`,
  };
}

/** A signed consultation letter to the patient's GP, as an attached PDF. The patient agreed to it. */
export function gpLetterEmail({ siteUrl, patientName, dateOfBirth }: Base & { patientName: string; dateOfBirth: string }): EmailContent {
  const lines = [
    `Please find attached a letter from The Schoeman Clinic about our patient ${patientName}, born ${dateOfBirth}, sent with their agreement.`,
    "If you have any questions, please call us on +44 (0)20 3006 3224 or reply to info@theschoemanclinic.com.",
  ];
  const reason = "You are receiving this email because our patient named you as their GP and asked us to keep you informed.";
  return {
    subject: "Letter from The Schoeman Clinic about a shared patient",
    html: renderEmail({
      siteUrl,
      preheader: "A letter about your patient is attached.",
      eyebrow: "Letters",
      title: { before: "A ", accent: "letter" },
      body: paragraph("Dear colleague,") + lines.map((line) => paragraph(escapeHtml(line))).join("") + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `Dear colleague,\n\n${lines.join("\n\n")}\n\n${textFooter(reason)}`,
  };
}

/**
 * A message a team member writes to a patient from Clinic Hub, sent through GoHighLevel. The text is
 * theirs, set out in the clinic's email page; nothing is added to it but the sign-off.
 */
/** A message written by the clinic team. `toPatient` false for someone in GoHighLevel who is not a patient, such as a lead. */
export function patientMessageEmail({ siteUrl, subject, body, toPatient = true }: Base & { subject: string; body: string; toPatient?: boolean }): EmailContent {
  const paragraphs = body
    .trim()
    .split(/\n{2,}/)
    .map((block) => paragraph(escapeHtml(block).replace(/\n/g, "<br />")))
    .join("");
  const reason = toPatient
    ? "You are receiving this email because you are a patient of The Schoeman Clinic."
    : "You are receiving this email because you have been in touch with The Schoeman Clinic.";
  return {
    subject,
    html: renderEmail({
      siteUrl,
      preheader: body.trim().slice(0, 120),
      eyebrow: "From the clinic",
      title: { before: subject },
      body: paragraphs + paragraph(SIGN_OFF_HTML),
      reason,
    }),
    text: `${body.trim()}\n\n${textFooter(reason)}`,
  };
}
