import "server-only";

import { londonParts } from "@/lib/calendar/time";
import { sendEmail } from "@/lib/email/send";
import { appointmentBloodsReminderEmail, missingBloodsAlertEmail, threeDayReminderEmail } from "@/lib/email/templates/app";
import { getSiteUrl, isCardSavingOn } from "@/lib/env";
import { addDays, formatDate, formatLongDate, formatMoney } from "@/lib/format";
import { LAB_ALERT_TO_DEFAULT } from "@/lib/labs/constants";
import { notifyPatient } from "@/lib/notify/patient";
import { createAdminClient } from "@/lib/supabase/admin";

const WEEKS: Record<string, number> = { bloods_4_weeks: 4, bloods_2_weeks: 2, bloods_1_week: 1 };
/** The date by which bloods are taken: this many days before the appointment. */
const BLOODS_DUE_DAYS = 14;

type Admin = ReturnType<typeof createAdminClient>;
type Due = { appointment_id: string; patient_id: string; kind: string; starts_at: string };

/**
 * Daily: reminders before an appointment (Dr Schoeman, 2 and 3 December 2026). The database says what
 * is due. The team alert about missing bloods always goes. Messages to patients go only once the
 * clinic has agreed their wording and APPOINTMENT_REMINDERS_ENABLED is "true"; until then they are
 * not marked, so turning it on sends only what is still due. A reminder is marked once it was tried.
 */
export async function sendAppointmentReminders(): Promise<{ patients: number; team: number; failed: number }> {
  const admin = createAdminClient();
  const due = await admin.rpc("due_appointment_reminders");
  if (due.error) throw new Error("Could not list the appointment reminders.");

  const team = due.data.filter((row) => row.kind === "team_bloods");
  if (team.length > 0) await tellTeam(admin, team);

  let patients = 0;
  let failed = 0;
  if (process.env.APPOINTMENT_REMINDERS_ENABLED === "true") {
    for (const row of due.data.filter((r) => r.kind !== "team_bloods")) {
      try {
        if (await tellPatient(admin, row)) patients += 1;
        else failed += 1;
      } catch {
        failed += 1;
      }
    }
  }
  return { patients, team: team.length, failed };
}

async function mark(admin: Admin, row: Due) {
  const marked = await admin.from("appointment_reminders").insert({ appointment_id: row.appointment_id, kind: row.kind, for_start: row.starts_at });
  if (marked.error) throw new Error("Could not record a reminder.");
}

/** One notice to each admin and PA, and one email to the clinic inbox: never to one person only. */
async function tellTeam(admin: Admin, rows: Due[]) {
  const siteUrl = getSiteUrl();
  const { data: roles, error } = await admin.from("user_roles").select("user_id, profile:profiles!user_roles_user_id_fkey(status)").in("role", ["admin", "pa"]);
  const recipients = new Set((roles ?? []).filter((r) => r.profile?.status === "active").map((r) => r.user_id));
  if (error || recipients.size === 0) throw new Error("No one to tell about missing bloods.");
  const many = rows.length > 1;
  const inserted = await admin.from("notifications").insert(
    [...recipients].map((userId) => ({
      user_id: userId,
      topic: "appointments" as const,
      title: "Bloods still missing",
      body: `${many ? `${rows.length} patients have` : "A patient has"} no blood results a week before an appointment.`,
      link: "/clinic",
    })),
  );
  if (inserted.error) throw new Error("The missing bloods notice was not stored.");
  for (const row of rows) await mark(admin, row);
  const sent = await sendEmail({ to: process.env.BLOODS_ALERT_TO || LAB_ALERT_TO_DEFAULT, ...missingBloodsAlertEmail({ siteUrl, dashboardUrl: `${siteUrl}/clinic`, count: rows.length }) });
  if (!sent.ok) console.error("Missing bloods alert email not sent.");
}

async function tellPatient(admin: Admin, row: Due): Promise<boolean> {
  const siteUrl = getSiteUrl();
  const [appointment, order] = await Promise.all([
    admin
      .from("appointments")
      .select("booked_online, clinician_id, type:appointment_types(late_fee_pence), location:locations(name, address, kind), patient:patient_profiles!inner(first_name, user_id)")
      .eq("id", row.appointment_id)
      .maybeSingle(),
    admin.from("lab_orders").select("id").eq("appointment_id", row.appointment_id).in("status", ["sent_to_patient", "paid"]).limit(1).maybeSingle(),
  ]);
  if (appointment.error || !appointment.data) return false;
  const a = appointment.data;
  const clinician = a.clinician_id
    ? (await admin.from("staff_profiles").select("person:profiles(full_name)").eq("id", a.clinician_id).maybeSingle()).data?.person?.full_name
    : null;
  const clinicianName = clinician || "your clinician";
  const firstName = a.patient.first_name;
  const start = londonParts(row.starts_at);
  const day = formatLongDate(row.starts_at);
  // An online booking nobody has checked: Resend only, so typed details never change a GoHighLevel contact.
  const resendOnly = a.booked_online && !a.patient.user_id;

  let message;
  if (row.kind === "three_days") {
    const where = a.location?.kind === "video" ? "as a virtual appointment, by video" : a.location ? `at ${a.location.address ?? a.location.name}` : "at the clinic";
    message = {
      topic: "appointments" as const,
      notice: { title: "Your appointment is coming up", body: `${day} at ${start.time} UK time.`, link: "/portal" },
      email: threeDayReminderEmail({ siteUrl, firstName, clinicianName, day, time: start.time ?? "", where, fee: isCardSavingOn() && a.type?.late_fee_pence ? formatMoney(a.type.late_fee_pence) : null }),
      whatsapp: `Hello ${firstName}, we look forward to seeing you on ${day} at ${start.time} UK time. To move or cancel, we need at least 48 hours' notice, not counting weekends and UK bank holidays. Reply here or call +44 (0)20 3006 3224.`,
    };
  } else {
    const weeks = WEEKS[row.kind];
    if (!weeks) return false;
    const latest = addDays(start.day, -BLOODS_DUE_DAYS);
    const takeBy = latest > londonParts(new Date().toISOString()).day ? formatDate(latest) : null;
    const link = order.data ? `/portal/bloods/${order.data.id}` : "/portal";
    message = {
      topic: "appointments" as const,
      notice: { title: "Please have your blood test", body: "Your appointment is coming up.", link },
      email: appointmentBloodsReminderEmail({ siteUrl, firstName, weeks, clinicianName, takeBy, portalUrl: `${siteUrl}${link}`, hasOrder: Boolean(order.data) }),
      whatsapp: `Hello ${firstName}, your appointment is in about ${weeks === 1 ? "a week" : `${weeks} weeks`}. Please have your blood test taken ${takeBy ? `by ${takeBy}` : "as soon as possible"}.`,
    };
  }
  const delivery = await notifyPatient(row.patient_id, { ...message, resendOnly });
  // Marked whatever the outcome, so a message that cannot be delivered is not repeated every day.
  await mark(admin, row);
  return delivery.email === "sent" || delivery.whatsapp === "sent";
}
