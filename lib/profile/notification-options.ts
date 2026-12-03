import type { Database } from "@/lib/database.types";

type Topic = Database["public"]["Enums"]["notification_topic"];
type Channel = Database["public"]["Enums"]["notification_channel"];

/** The choices the screen offers. WhatsApp joins once GoHighLevel is connected. */
export const NOTIFICATION_TOPICS: readonly Topic[] = ["results", "payments", "appointments", "messages"];
export const BASE_CHANNELS: readonly Channel[] = ["email", "portal"];
export const GHL_CHANNELS: readonly Channel[] = ["email", "whatsapp", "portal"];

/**
 * A choice never saved counts as on. The clinic confirmed on 3 December 2026 that WhatsApp goes
 * alongside email. The one exception: a patient who was asked on the registration form and did not
 * consent keeps WhatsApp off until they turn it on themselves.
 */
export function defaultFor(channel: Channel, declinedWhatsApp = false): boolean {
  return channel !== "whatsapp" || !declinedWhatsApp;
}
