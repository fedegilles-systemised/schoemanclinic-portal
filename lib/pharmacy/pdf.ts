import "server-only";

import { formatDate } from "@/lib/format";
import { buildPdf, type Block, type readPicture } from "@/lib/pdf/writer";

export type PrescriptionItem = { name: string; directions: string; quantity: string };

export function prescriptionPdf(input: {
  reference: string;
  date: string;
  patientName: string;
  patientDob: string;
  patientAddress: string;
  items: PrescriptionItem[];
  prescriberName: string;
  prescriberGmc: string;
  pharmacyName: string;
  signature: NonNullable<ReturnType<typeof readPicture>>;
}): Buffer {
  const blocks: Block[] = [
    { text: "The Schoeman Clinic", bold: true, size: 16 },
    { text: "Private prescription", bold: true, size: 13, gap: 4 },
    { text: `Date: ${formatDate(input.date)}\nReference: ${input.reference}\nTo: ${input.pharmacyName}`, gap: 12 },
    { text: "Patient", bold: true, gap: 14, keepWithNext: true },
    { text: `${input.patientName}\nDate of birth: ${formatDate(input.patientDob)}\n${input.patientAddress}` },
    { text: "Medicines", bold: true, gap: 14, keepWithNext: true },
  ];
  input.items.forEach((item, index) => blocks.push({ text: `${index + 1}. ${item.name}\nDirections: ${item.directions}\nQuantity: ${item.quantity}`, gap: 8 }));
  blocks.push(
    { text: "Prescriber", bold: true, gap: 22, keepWithNext: true },
    { picture: input.signature, maxWidth: 170, maxHeight: 60, gap: 4 },
    { text: `${input.prescriberName}\nGMC ${input.prescriberGmc}\nThe Schoeman Clinic, 96 Harley Street, London W1G 7HY\n+44 (0)20 3006 3224`, gap: 4 },
  );
  return buildPdf(blocks, { title: "Private prescription", footer: ["Confidential: for the named pharmacy only. If this reached you in error, please tell us and delete it."] });
}
