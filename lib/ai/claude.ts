import "server-only";

import Anthropic from "@anthropic-ai/sdk";


/** One model for every assistant feature, so its terms and behaviour are known. */
export const AI_MODEL = "claude-opus-5-5";
const TIMEOUT_MS = 100_000;

/** The assistant has its own switch, AI_ASSISTANT_ENABLED, beside the Anthropic key; letter drafts have theirs. */
export function isAssistantOn(): boolean {
  return process.env.AI_ASSISTANT_ENABLED === "true" && Boolean(process.env.ANTHROPIC_API_KEY);
}

export function claude(): Anthropic {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: TIMEOUT_MS, maxRetries: 0 });
}

/** Words for a failed call, for the screen. Never Anthropic's own text. */
export function aiError(error: unknown): string {
  if (error instanceof Anthropic.RateLimitError) return "The assistant is busy. Please try again in a minute.";
  if (error instanceof Anthropic.APIConnectionTimeoutError) return "That took too long. Please try a narrower question.";
  if (error instanceof Anthropic.APIError) return "The assistant is not available just now.";
  return "That did not work. Please try again.";
}

export const HOUSE_RULES = `You work for The Schoeman Clinic, a hormone, longevity and functional medicine clinic in London, helping its clinical team. The team decides; you inform. British English (oestradiol, haematocrit, colour). No exclamation marks or emoji. Never invent a value, date, medicine, dose or finding: if the sources do not say, say so. Cite your sources by their ids in square brackets, such as [R2] or [K1], right after the statement they support. Keep answers short and plain; use lists only when they help.`;
