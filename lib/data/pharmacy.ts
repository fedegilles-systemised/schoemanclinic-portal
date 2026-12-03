import "server-only";

import { createClient } from "@/lib/supabase/server";

export type Pharmacy = { id: string; name: string; email: string | null; active: boolean };
export type EmailedPrescription = { id: string; pharmacyName: string; prescriberName: string; createdAt: string; state: "sent" | "failed" | "unknown"; mine: boolean };

export async function listPharmacies(): Promise<Pharmacy[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("pharmacies").select("id, name, email, active").order("name");
  if (error) throw new Error("Could not load the pharmacies.");
  return data;
}

export async function listEmailedPrescriptions(requestId: string, myStaffId: string | null): Promise<EmailedPrescription[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pharmacy_prescriptions")
    .select("id, pharmacy_name, prescriber_name, prescriber_staff_id, created_at, sent_at, failed_at")
    .eq("repeat_request_id", requestId)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load the emailed prescriptions.");
  return data.map((x) => ({ id: x.id, pharmacyName: x.pharmacy_name, prescriberName: x.prescriber_name, createdAt: x.created_at, state: x.sent_at ? "sent" : x.failed_at ? "failed" : "unknown", mine: x.prescriber_staff_id === myStaffId }));
}
