import "server-only";

import { createClient } from "@/lib/supabase/server";

export type PartRefund = { amountPence: number; reason: string; createdAt: string };

/** The part refunds on one order or repeat request that this person may read (admins and staff), oldest first. */
export async function listPartRefunds(target: { orderId: string } | { requestId: string }): Promise<PartRefund[]> {
  const supabase = await createClient();
  let query = supabase.from("part_refunds").select("amount_pence, reason, created_at").order("created_at");
  query = "orderId" in target ? query.eq("lab_order_id", target.orderId) : query.eq("repeat_request_id", target.requestId);
  const { data, error } = await query;
  if (error) throw new Error("Could not load the refunds.");
  return data.map((r) => ({ amountPence: r.amount_pence, reason: r.reason, createdAt: r.created_at }));
}
