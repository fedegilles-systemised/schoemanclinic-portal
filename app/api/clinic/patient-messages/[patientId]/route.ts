import { type NextRequest } from "next/server";
import { z } from "zod";

import { getPatientMessages } from "@/lib/data/patient-messages";
import { json, staffFromOwnPage } from "@/lib/http/clinic-route";
import { syncContact } from "@/lib/patient-messages/sync";
import { createClient } from "@/lib/supabase/server";

/**
 * The open patient conversation as it is now: fetched from GoHighLevel if it has not been in the
 * last few seconds, then read back through the person's session, and marked read.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ patientId: string }> }) {
  const user = await staffFromOwnPage(request);
  if (!("id" in user)) return user;
  const { patientId } = await params;
  if (!z.uuid().safeParse(patientId).success) return json({ messages: null }, 400);
  const supabase = await createClient();
  const { data: patient } = await supabase.from("patient_profiles").select("id, ghl_contact_id").eq("id", patientId).maybeSingle();
  if (!patient) return json({ messages: null }, 404);
  if (patient.ghl_contact_id) await syncContact(patient.ghl_contact_id).catch(() => null);
  await supabase.rpc("mark_patient_messages_read", { _patient: patientId });
  try {
    return json({ messages: await getPatientMessages(patientId) });
  } catch {
    return json({ messages: null }, 500);
  }
}
