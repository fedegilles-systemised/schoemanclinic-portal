/**
 * The parts of a general consultation letter, in the order Dr Schoeman writes them (her examples of
 * 2 December 2026). Each is plain text under its own key in `letters.content`; an empty part is left
 * out of the letter.
 */
export const SECTIONS = [
  { key: "summary", heading: null, label: "Opening", rows: "min-h-28" },
  { key: "concerns", heading: "Presenting concerns", label: "Presenting concerns", rows: "min-h-24" },
  { key: "blood_results", heading: "Blood results", label: "Blood results", rows: "min-h-40" },
  { key: "explanations", heading: "What your results mean", label: "What the results mean", rows: "min-h-40" },
  { key: "test_results", heading: "Test results", label: "Other test results", rows: "min-h-24" },
  { key: "treatment_plan", heading: "Treatment plan", label: "Treatment plan", rows: "min-h-40" },
  { key: "supplements", heading: "Supplements", label: "Supplements", rows: "min-h-28" },
  { key: "repeat_prescriptions", heading: "Repeat prescriptions", label: "Repeat prescriptions, by pharmacy", rows: "min-h-28" },
  { key: "lifestyle", heading: "Lifestyle recommendations", label: "Lifestyle recommendations", rows: "min-h-28" },
  { key: "next_steps", heading: "Next steps", label: "Next steps", rows: "min-h-24" },
  { key: "follow_up", heading: "Follow-up", label: "Follow-up", rows: "min-h-20" },
] as const;

export type SectionKey = (typeof SECTIONS)[number]["key"];
export type LetterContent = Record<SectionKey | "greeting" | "qualifications", string>;

export const CONTENT_KEYS: readonly (keyof LetterContent)[] = ["greeting", ...SECTIONS.map((s) => s.key), "qualifications"];
export const SECTION_MAX = 20000;

/** What is stored may be anything shaped like an object: only text under a known key is read. */
export function readContent(value: unknown): LetterContent {
  const source = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return Object.fromEntries(CONTENT_KEYS.map((key) => [key, typeof source[key] === "string" ? source[key] : ""])) as LetterContent;
}

/** Whether the letter tells the patient anything about test results. The database applies the same rule. */
export function writesAboutResults(content: LetterContent): boolean {
  return `${content.blood_results}${content.explanations}${content.test_results}`.trim() !== "";
}

/** The opening a new letter starts with, until the doctor writes their own. */
export const DEFAULT_OPENING = "Thank you for your recent consultation. This letter summarises what we discussed and the plan we agreed.";
