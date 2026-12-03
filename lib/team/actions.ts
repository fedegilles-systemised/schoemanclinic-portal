"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type GmcFormState = { error?: string; saved?: string };

const fields = z.object({
  staffId: z.uuid(),
  gmcNumber: z.string().trim().regex(/^(\d{7})?$/, "A GMC number is seven digits."),
});

/** Admins only: row-level security and the staff-profile trigger check again. Empty removes the number. */
export async function saveGmcNumber(_state: GmcFormState, formData: FormData): Promise<GmcFormState> {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.includes("admin")) redirect("/clinic");
  const parsed = fields.safeParse({ staffId: formData.get("staffId"), gmcNumber: formData.get("gmcNumber") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "We could not save that. Please try again." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff_profiles")
    .update({ gmc_number: parsed.data.gmcNumber || null })
    .eq("id", parsed.data.staffId)
    .eq("clinical_role", "doctor")
    .select("id");
  if (error || !data?.length) return { error: "We could not save that. Please try again." };
  revalidatePath("/clinic/team");
  return { saved: parsed.data.gmcNumber ? "GMC number saved." : "GMC number removed." };
}
