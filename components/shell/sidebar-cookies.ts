/** Cookies, so the server draws the sidebar as the person left it, with no flash on load. Shared by server and browser. */
export const SIDEBAR_COOKIE = "ch_sidebar";
/** Sections the person opened or closed themselves, as "Patients:1,Clinic:0". Every other section starts closed. */
export const SECTIONS_COOKIE = "ch_nav_sections";

export type SectionChoices = Record<string, boolean>;

export function parseSections(value: string): SectionChoices {
  const choices: SectionChoices = {};
  for (const part of value.split(",").slice(0, 12)) {
    const [name, open] = part.split(":");
    if (name && (open === "1" || open === "0")) choices[name] = open === "1";
  }
  return choices;
}

export function formatSections(choices: SectionChoices): string {
  return Object.entries(choices)
    .map(([name, open]) => `${name}:${open ? 1 : 0}`)
    .join(",");
}
