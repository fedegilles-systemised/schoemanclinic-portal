import { Mail, MessageCircle, MessageSquareMore, MessagesSquare, Phone, Store, type LucideIcon } from "lucide-react";

import type { Channel } from "@/lib/patient-messages/channels";

/** One icon a channel, beside its name: Facebook and Instagram share one, as brand marks are not used. */
export const CHANNEL_ICONS: Record<Channel, LucideIcon> = {
  email: Mail,
  whatsapp: MessageCircle,
  facebook: MessageSquareMore,
  instagram: MessageSquareMore,
  google: Store,
  live_chat: MessagesSquare,
  call: Phone,
};
