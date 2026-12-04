/** What is finished after each appointment, in the order the clinic works through them. */
export const FOLLOW_UP_KINDS = ["letter", "tasks", "prescription", "referral", "investigations"] as const;
export type FollowUpKind = (typeof FOLLOW_UP_KINDS)[number];

export const FOLLOW_UP_LABELS: Record<FollowUpKind, string> = {
  letter: "Letter",
  tasks: "Tasks",
  prescription: "Prescription",
  referral: "Referral",
  investigations: "Special investigations",
};

export const FOLLOW_UP_STATUSES = ["not_started", "in_progress", "done", "not_needed"] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export const STATUS_LABELS: Record<FollowUpStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  done: "Done",
  not_needed: "Not needed",
};

/** A step is finished when it is done or not needed. */
export const isFinished = (status: FollowUpStatus) => status === "done" || status === "not_needed";

export const NOTE_MAX = 1000;
