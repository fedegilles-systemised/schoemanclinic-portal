import "server-only";

import { createClient } from "@/lib/supabase/server";

export type DoctorRow = { staffId: string; name: string; gmcNumber: string };

/** The clinic's doctors and their GMC numbers, read through the person's session. */
export async function listDoctors(): Promise<DoctorRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff_profiles")
    .select("id, gmc_number, person:profiles(full_name)")
    .eq("clinical_role", "doctor")
    .eq("active", true)
    .is("archived_at", null);
  if (error) throw new Error("Could not load the doctors.");
  return data
    .map((row) => ({ staffId: row.id, name: row.person?.full_name || "Unnamed doctor", gmcNumber: row.gmc_number ?? "" }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
