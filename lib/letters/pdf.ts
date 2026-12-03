import "server-only";

import type { Letter } from "@/lib/data/letters";
import { getSiteUrl } from "@/lib/env";
import { formatDate } from "@/lib/format";
import { SECTIONS } from "@/lib/letters/sections";
import { readSignature } from "@/lib/pdf/signature";
import { buildPdf, type Block } from "@/lib/pdf/writer";
import { createAdminClient } from "@/lib/supabase/admin";

/** A signed letter as a PDF, with the author's signature when they have added one and it is asked for. */
export async function letterPdf(letter: Letter, { withSignature = true } = {}): Promise<{ pdf: Buffer; signed: boolean }> {
  const row = await createAdminClient().from("letters").select("signed_by").eq("id", letter.id).eq("status", "signed").single();
  if (row.error || !row.data.signed_by) throw new Error("Only a signed letter can be made into a PDF.");
  const signature = withSignature ? await readSignature(row.data.signed_by) : null;
  const { content } = letter;
  const blocks: Block[] = [
    { text: "The Schoeman Clinic", bold: true, size: 16 },
    { text: formatDate(letter.letterDate), gap: 16 },
    { text: [letter.recipientName, letter.recipientAddress].filter(Boolean).join("\n"), gap: 10 },
  ];
  if (content.greeting) blocks.push({ text: content.greeting, gap: 14 });
  for (const section of SECTIONS) {
    if (!content[section.key]) continue;
    if (section.heading) blocks.push({ text: section.heading, bold: true, size: 12, gap: 12, keepWithNext: true });
    blocks.push({ text: content[section.key], gap: section.heading ? 2 : 10 });
  }
  blocks.push({ text: "Regards,", gap: 18, keepWithNext: true });
  if (signature) blocks.push({ picture: signature, maxWidth: 170, maxHeight: 60, gap: 4 });
  blocks.push({ text: [letter.signerName, content.qualifications, letter.signerJobTitle, letter.signerGmcNumber ? `GMC ${letter.signerGmcNumber}` : null].filter(Boolean).join("\n"), gap: 4 });
  const pdf = buildPdf(blocks, {
    title: letter.title,
    footer: ["The Schoeman Clinic · info@theschoemanclinic.com · +44 (0)20 3006 3224", `Your results, appointments and requests are in your portal: ${getSiteUrl()}/portal`],
  });
  return { pdf, signed: Boolean(signature) };
}
