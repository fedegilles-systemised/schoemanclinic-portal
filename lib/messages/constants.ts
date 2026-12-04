/** Shared by the messages screens and their server actions. */

export const REACTIONS = [
  { key: "thumbs-up", label: "Agree" },
  { key: "done", label: "Done" },
  { key: "seen", label: "Seen" },
  { key: "thanks", label: "Thanks" },
  { key: "heart", label: "Appreciated" },
  { key: "question", label: "Question" },
] as const;

export type ReactionKey = (typeof REACTIONS)[number]["key"];

export const MAX_MESSAGE_LENGTH = 4000;
export const MAX_FILES_PER_MESSAGE = 10;

/** A clinic reference such as SC-004821, which links to the patient for staff who can open them. */
export const CLINIC_REF_PATTERN = /\bSC-\d{6}\b/g;

/** How often an open conversation checks for new messages while the tab is visible. */
export const POLL_MS = 4000;
