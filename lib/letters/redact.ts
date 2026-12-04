/**
 * Takes identifying details out of a consultation note before it leaves Clinic Hub to be drafted
 * into a letter. The patient's own details from their record are replaced wherever they appear, and
 * any email address, UK phone number or UK postcode is replaced whoever it belongs to. The first
 * name stays: the letter greets the patient by it. Placeholders are in square brackets, so the
 * doctor sees them in the draft.
 */

export type RedactionDetails = {
  lastName: string;
  dateOfBirth: string;
  clinicRef: string;
  email: string | null;
  phone: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  postcode: string | null;
};

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The ways a date of birth is written: 1980-03-07, 07/03/1980, 7/3/1980, 7 March 1980, 7th March 1980. */
function dateForms(iso: string): RegExp[] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return [];
  const [, y, m, d] = match as unknown as [string, string, string, string];
  const day = String(Number(d));
  const month = MONTHS[Number(m) - 1] ?? "";
  return [
    new RegExp(escape(iso), "g"),
    new RegExp(`\\b0?${day}[/.-]0?${Number(m)}[/.-]${y}\\b`, "g"),
    new RegExp(`\\b${day}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${month}(?:\\s*,)?\\s+${y}\\b`, "gi"),
    new RegExp(`\\b${month}\\s+${day}(?:st|nd|rd|th)?(?:\\s*,)?\\s+${y}\\b`, "gi"),
  ];
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const UK_PHONE = /(?:\+44\s?\(?0?\)?\s?|\b0)(?:\d[\s-]?){8,9}\d\b/g;
const UK_POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/gi;

export function redactNote(text: string, details: RedactionDetails): string {
  let out = text;
  const replaceWord = (value: string | null, placeholder: string) => {
    const v = value?.trim();
    if (!v || v.length < 2) return;
    // Letters and digits either side end the match, accented letters included (\b would not see them).
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escape(v).replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])`, "giu"), placeholder);
  };
  for (const pattern of dateForms(details.dateOfBirth)) out = out.replace(pattern, "[date of birth]");
  replaceWord(details.clinicRef, "[clinic reference]");
  replaceWord(details.addressLine1, "[address]");
  replaceWord(details.addressLine2, "[address]");
  replaceWord(details.postcode, "[postcode]");
  out = out.replace(EMAIL, "[email]");
  out = out.replace(UK_PHONE, "[phone]");
  out = out.replace(UK_POSTCODE, "[postcode]");
  if (details.phone) {
    const digits = details.phone.replace(/\D/g, "").replace(/^44/, "0");
    if (digits.length >= 9) out = out.replace(new RegExp(digits.split("").join("[\\s-]?"), "g"), "[phone]");
  }
  replaceWord(details.email, "[email]");
  replaceWord(details.lastName, "[surname]");
  // The city is common words in a note ("London"), so it is left: on its own it does not identify anyone.
  return out;
}
