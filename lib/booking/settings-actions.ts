"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type SettingsFormState = { error?: string; saved?: string };
const GENERIC_FAILURE = "We could not save that. Please try again.";

async function requireStaff() {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.isStaff) redirect("/clinic");
  return user;
}

/** Admins only; the database checks it too. */
export async function addAppointmentType(_state: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  await requireStaff();
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Name the appointment.").max(120),
      durationMin: z.coerce.number().int().min(5, "At least 5 minutes.").max(480, "At most 8 hours."),
      locationKind: z.enum(["clinic", "video"]),
      bookableByPatients: z.boolean(),
      bookableOnline: z.boolean(),
    })
    .safeParse({
      name: formData.get("name"),
      durationMin: formData.get("durationMin"),
      locationKind: formData.get("locationKind"),
      bookableByPatients: formData.get("bookableByPatients") === "on",
      bookableOnline: formData.get("bookableOnline") === "on",
    });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC_FAILURE };
  const supabase = await createClient();
  const { error } = await supabase.from("appointment_types").insert({
    name: parsed.data.name,
    duration_min: parsed.data.durationMin,
    location_kind: parsed.data.locationKind,
    bookable_by_patients: parsed.data.bookableByPatients,
    bookable_online: parsed.data.bookableOnline,
  });
  if (error) return { error: error.code === "42501" ? "Only an admin can add appointment types." : GENERIC_FAILURE };
  revalidatePath("/clinic/booking");
  return { saved: "Appointment type added." };
}

export async function setTypeActive(_state: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  await requireStaff();
  const parsed = z.object({ id: z.uuid(), active: z.enum(["true", "false"]) }).safeParse({ id: formData.get("id"), active: formData.get("active") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  const supabase = await createClient();
  const { data, error } = await supabase.from("appointment_types").update({ active: parsed.data.active === "true" }).eq("id", parsed.data.id).select("id");
  if (error || !data?.length) return { error: GENERIC_FAILURE };
  revalidatePath("/clinic/booking");
  return { saved: "Saved." };
}

/** Admins only: whether new patients can book this type on the public booking page. */
export async function setTypeOnline(_state: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  await requireStaff();
  const parsed = z.object({ id: z.uuid(), online: z.enum(["true", "false"]) }).safeParse({ id: formData.get("id"), online: formData.get("online") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  const supabase = await createClient();
  const { data, error } = await supabase.from("appointment_types").update({ bookable_online: parsed.data.online === "true" }).eq("id", parsed.data.id).select("id");
  if (error || !data?.length) return { error: GENERIC_FAILURE };
  revalidatePath("/clinic/booking");
  revalidatePath("/book");
  return { saved: "Saved." };
}

/** Admins only: whether bloods are needed before this kind of appointment, which drives the reminders. */
export async function setTypeNeedsBloods(_state: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  await requireStaff();
  const parsed = z.object({ id: z.uuid(), needs: z.enum(["true", "false"]) }).safeParse({ id: formData.get("id"), needs: formData.get("needs") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  const supabase = await createClient();
  const { data, error } = await supabase.from("appointment_types").update({ needs_bloods: parsed.data.needs === "true" }).eq("id", parsed.data.id).select("id");
  if (error || !data?.length) return { error: GENERIC_FAILURE };
  revalidatePath("/clinic/booking");
  return { saved: "Saved." };
}

/** Whether bloods are needed before this one appointment. The database checks who may say. */
export async function setAppointmentBloods(_state: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  await requireStaff();
  const parsed = z.object({ id: z.uuid(), needed: z.enum(["true", "false"]) }).safeParse({ id: formData.get("id"), needed: formData.get("needed") });
  if (!parsed.success) return { error: GENERIC_FAILURE };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_appointment_bloods", { _appointment: parsed.data.id, _needed: parsed.data.needed === "true" });
  if (error) return { error: error.code === "42501" ? "You cannot change this appointment." : GENERIC_FAILURE };
  revalidatePath(`/clinic/diary/${parsed.data.id}`);
  revalidatePath("/clinic");
  return { saved: "Saved." };
}

/** Admins only: the consultation fee charged for a late cancellation of this kind of appointment. Empty: none. */
export async function setTypeFee(_state: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  await requireStaff();
  const parsed = z
    .object({ id: z.uuid(), fee: z.string().trim().regex(/^(\d{1,4}(\.\d{1,2})?)?$/, "Enter pounds, for example 250, or leave it empty.") })
    .safeParse({ id: formData.get("id"), fee: formData.get("fee") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC_FAILURE };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointment_types")
    .update({ late_fee_pence: parsed.data.fee === "" ? null : Math.round(Number(parsed.data.fee) * 100) })
    .eq("id", parsed.data.id)
    .select("id");
  if (error || !data?.length) return { error: GENERIC_FAILURE };
  revalidatePath("/clinic/booking");
  return { saved: "Saved." };
}

/** Admins and PAs set anyone's hours; a clinician sets their own. The database checks which. */
export async function addHours(_state: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  await requireStaff();
  const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter times like 09:00.");
  const parsed = z
    .object({ staffId: z.uuid("Choose a clinician."), weekday: z.coerce.number().int().min(1).max(7), start: time, end: time, locationId: z.uuid().optional() })
    .refine((v) => v.end > v.start, { message: "The end must be after the start." })
    .safeParse({
      staffId: formData.get("staffId"),
      weekday: formData.get("weekday"),
      start: formData.get("start"),
      end: formData.get("end"),
      locationId: formData.get("locationId") || undefined,
    });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC_FAILURE };
  const supabase = await createClient();
  const { error } = await supabase.from("clinician_availability").insert({
    staff_id: parsed.data.staffId,
    weekday: parsed.data.weekday,
    start_time: parsed.data.start,
    end_time: parsed.data.end,
    location_id: parsed.data.locationId ?? null,
  });
  if (error) return { error: error.code === "42501" ? "You can set only your own hours." : GENERIC_FAILURE };
  revalidatePath("/clinic/booking");
  return { saved: "Hours added." };
}

export async function removeHours(_state: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  await requireStaff();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: GENERIC_FAILURE };
  const supabase = await createClient();
  const { data, error } = await supabase.from("clinician_availability").update({ active: false }).eq("id", id.data).select("id");
  if (error || !data?.length) return { error: "You can change only your own hours." };
  revalidatePath("/clinic/booking");
  return { saved: "Hours removed." };
}

/** Admins name a place and set its address, which reminders give patients. The database checks it is an admin. */
export async function updateLocation(_state: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  await requireStaff();
  const parsed = z
    .object({
      id: z.uuid(),
      name: z.string().trim().min(1, "Give the place a name.").max(100, "Use 100 characters or fewer for the name."),
      address: z.string().trim().max(300, "Use 300 characters or fewer for the address."),
    })
    .safeParse({ id: formData.get("id"), name: formData.get("name"), address: formData.get("address") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? GENERIC_FAILURE };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("locations")
    .update({ name: parsed.data.name, address: parsed.data.address || null })
    .eq("id", parsed.data.id)
    .select("id");
  if (error || !data?.length) return { error: "Only admins can change locations." };
  revalidatePath("/clinic/booking");
  return { saved: "Saved." };
}
