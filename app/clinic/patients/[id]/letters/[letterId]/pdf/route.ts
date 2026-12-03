import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { getLetter } from "@/lib/data/letters";
import { letterPdf } from "@/lib/letters/pdf";
import { UnprintableCharacter } from "@/lib/pdf/writer";
import { createClient } from "@/lib/supabase/server";

/** A signed letter as a PDF, for the team that can open the record. Opening it is logged first. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string; letterId: string }> }) {
  const notFound = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const { id, letterId } = await params;
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(letterId).success) return notFound();
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.isStaff) return notFound();
  // Read through row-level security: only someone who can open the record gets the letter.
  const letter = await getLetter(id, letterId);
  if (!letter || letter.status !== "signed") return notFound();
  const supabase = await createClient();
  const logged = await supabase.rpc("log_record_view", { _patient: id, _entity: "patient_profiles" });
  if (logged.error) return notFound();
  try {
    // The signature image goes only to doctors here; the copy shared with the patient carries it too.
    const { pdf } = await letterPdf(letter, { withSignature: user.roles.includes("doctor") });
    return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="letter.pdf"', "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof UnprintableCharacter ? error.message : "The PDF could not be made.";
    return new NextResponse(message, { status: 422, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
}
