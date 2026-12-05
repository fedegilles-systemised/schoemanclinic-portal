import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

import { SECTION_MAX, SECTIONS, type SectionKey } from "@/lib/letters/sections";

/**
 * A first draft of a consultation letter, written by Claude from the doctor's note of the
 * consultation (often a call transcript). The draft is only ever put in front of the doctor, who
 * checks, changes and signs it: nothing written here reaches a patient without a doctor signing it.
 *
 * What is sent: the note with the patient's surname, date of birth, address, postcode, phone, email
 * and clinic reference taken out (lib/letters/redact.ts, which also takes out any email, UK phone
 * number or postcode), the patient's first name, the doctor's name and any blood results already in
 * the letter. Other people named in a transcript are not taken out: the doctor starts a draft only
 * from a note they have checked.
 */

export const DRAFT_MODEL = "claude-opus-5-5";
// Under the letter page's 120-second limit, with no retry: the doctor can simply try again.
const TIMEOUT_MS = 100_000;

/** The parts Claude writes. Blood results come from the lab report, never from Claude. */
const DRAFTED = SECTIONS.map((s) => s.key).filter((key): key is Exclude<SectionKey, "blood_results"> => key !== "blood_results");

const draftSchema = z.object(Object.fromEntries(DRAFTED.map((key) => [key, z.string()])) as Record<(typeof DRAFTED)[number], z.ZodString>);

export type DraftedSections = Partial<Record<SectionKey, string>>;

const SYSTEM = `You draft consultation letters for doctors at The Schoeman Clinic, a hormone, longevity and functional medicine clinic in London. The doctor reads, corrects and signs every letter, so your draft is a starting point, never the final word.

Write to the patient in the second person, warm and clear, as the doctor ("I", "we"). British English throughout (oestradiol, haematocrit, colour, programme). No exclamation marks, no emoji, no promises of outcomes.

Use only what the consultation note says. Some details in the note are replaced by placeholders in square brackets such as [surname] or [phone]; never guess what they hide, and leave them out of the letter unless the letter needs them. Never invent a symptom, result, diagnosis, medicine, dose, date or plan. If the note is unclear on a point the letter needs, write it as best you can and put [check] straight after it. Leave a part as an empty string when the note says nothing for it. Do not repeat the blood results; the "explanations" part may explain what results mean only if the note discusses them.

The parts:
- summary: the opening paragraphs, e.g. thanking them for the consultation on the date and summarising how they are.
- concerns: what they came about and what was discussed.
- explanations: what their results mean, only as discussed.
- test_results: other tests (scans, investigations) and their findings.
- treatment_plan: what was agreed, with medicines and doses exactly as in the note.
- supplements: supplements, with doses exactly as in the note.
- repeat_prescriptions: repeat prescriptions and which pharmacy, if discussed.
- lifestyle: lifestyle recommendations.
- next_steps: tests to book, things the patient should send or do.
- follow_up: when the next appointment or review is.

Plain text only: no markdown headings, no bold. Short paragraphs separated by a blank line. Lists as lines starting with "- ".`;

export async function draftLetter(input: {
  firstName: string;
  doctorName: string;
  noteTitle: string;
  noteBody: string;
  bloodResults: string;
  /** The clinic's protocols and the doctor's example letters, from the library. */
  library?: { title: string; kind: string; body: string }[];
}): Promise<{ sections: DraftedSections } | { error: string }> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: TIMEOUT_MS, maxRetries: 0 });
  const facts = [
    `Patient's first name: ${input.firstName}`,
    `Doctor writing the letter: ${input.doctorName}`,
    input.bloodResults.trim() ? `Blood results already in the letter (do not repeat them):\n${input.bloodResults}` : null,
    `Consultation note: ${input.noteTitle}\n<note>\n${input.noteBody}\n</note>`,
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const response = await client.beta.messages.parse({
      model: DRAFT_MODEL,
      max_tokens: 16000,
      system: [
        { type: "text", text: SYSTEM },
        ...(input.library?.length
          ? [
              {
                type: "text" as const,
                text: `The clinic's library. Write in the voice of the example letters, and follow the protocols where the note fits them; never copy a detail from an example letter into this one.\n\n${input.library
                  .map((d) => `<document kind="${d.kind}" title="${d.title.replace(/"/g, "'")}">\n${d.body}\n</document>`)
                  .join("\n\n")}`,
                cache_control: { type: "ephemeral" as const },
              },
            ]
          : []),
      ],
      output_config: { effort: "medium", format: betaZodOutputFormat(draftSchema) },
      messages: [{ role: "user", content: `${facts}\n\nDraft the letter.` }],
    });
    if (response.stop_reason === "refusal") return { error: "The draft could not be written from this note. Please write the letter yourself." };
    if (response.stop_reason === "max_tokens" || !response.parsed_output) return { error: "The draft came back incomplete. Please try again." };
    const out = response.parsed_output;
    return { sections: Object.fromEntries(DRAFTED.map((key) => [key, out[key].trim().slice(0, SECTION_MAX)])) };
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return { error: "The drafting service is busy. Please try again in a minute." };
    if (error instanceof Anthropic.APIConnectionTimeoutError) return { error: "The draft took too long. Please try again." };
    if (error instanceof Anthropic.APIError) return { error: "The drafting service is not available just now." };
    throw error;
  }
}
