import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/**
 * A file sent in team messages, read through the person's own session, so only someone who can see
 * the conversation gets it. Served from one stable address with a week-long private cache, so a
 * browser does not download the same image again each time a conversation refreshes.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new NextResponse("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.isStaff) return NextResponse.redirect(new URL("/clinic", request.url), 303);

  const supabase = await createClient();
  const { data: file } = await supabase.from("chat_files").select("storage_path, file_name, content_type").eq("id", id).maybeSingle();
  if (!file) return new NextResponse("That file could not be opened.", { status: 404 });
  const { data: blob, error } = await supabase.storage.from("chat").download(file.storage_path);
  if (error || !blob) return new NextResponse("That file could not be opened.", { status: 404 });

  const download = request.nextUrl.searchParams.get("download") === "1";
  const name = file.file_name.replace(/["\\\r\n]/g, "");
  return new NextResponse(blob.stream(), {
    headers: {
      "Content-Type": file.content_type,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, max-age=604800, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
