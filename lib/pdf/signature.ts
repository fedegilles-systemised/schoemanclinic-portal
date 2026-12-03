import "server-only";

import { readPicture } from "@/lib/pdf/writer";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_SIGNATURE_BYTES = 2 * 1024 * 1024;

/**
 * A doctor's signature image, for a letter they signed or a prescription they are sending. The
 * signature is private to its owner, so only server code reads it, and it only ever leaves inside
 * the document. Null when there is none, or it is not a PNG or JPEG. Only ever the one file of that
 * staff member is read, whatever the stored path says (S-310).
 */
export async function readSignature(staffId: string) {
  const admin = createAdminClient();
  const staff = await admin.from("staff_profiles").select("user_id, signature_path").eq("id", staffId).maybeSingle();
  const own = staff.data ? `${staff.data.user_id}/signature` : null;
  if (!own || staff.data?.signature_path !== own) return null;
  const file = await admin.storage.from("signatures").download(own);
  if (file.error || file.data.size > MAX_SIGNATURE_BYTES) return null;
  return readPicture(new Uint8Array(await file.data.arrayBuffer()));
}
