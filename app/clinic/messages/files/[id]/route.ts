import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/**
 * A file sent in team messages, read through the person's own session, so only someone who can see
 * the conversation gets it. Never cached: a file from a private conversation must not stay on a
 * shared computer after someone signs out or leaves.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const noStore = { "Cache-Control": "no-store" };
  if (!z.uuid().safeParse(id).success) return new NextResponse("Not found", { status: 404, headers: noStore });
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.isStaff) return NextResponse.redirect(new URL("/clinic", request.url), 303);

  const supabase = await createClient();
  const { data: file } = await supabase.from("chat_files").select("storage_path, file_name, content_type").eq("id", id).maybeSingle();
  if (!file) return new NextResponse("That file could not be opened.", { status: 404, headers: noStore });
  const { data: blob, error } = await supabase.storage.from("chat").download(file.storage_path);
  if (error || !blob) return new NextResponse("That file could not be opened.", { status: 404, headers: noStore });

  const download = request.nextUrl.searchParams.get("download") === "1";
  const name = file.file_name.replace(/["\\\r\n]/g, "");
  return new NextResponse(blob.stream(), {
    headers: {
      "Content-Type": file.content_type,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
