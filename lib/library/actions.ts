"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { getMyStaffId } from "@/lib/data/patient-record";
import { pendingClient } from "@/lib/supabase/pending";

export type LibraryFormState = { error?: string; saved?: string };

const KINDS = ["protocol", "guide", "example_letter", "research", "other"] as const;
const fields = z.object({
  title: z.string().trim().min(1, "Give it a title.").max(200, "Use 200 characters or fewer for the title."),
  kind: z.enum(KINDS, "Choose what kind of document it is."),
  body: z.string().trim().min(1, "Paste or write the text.").max(200_000, "That is too long: split it into parts."),
  tags: z.string().max(400),
  source: z.string().trim().max(500, "Use 500 characters or fewer for the source."),
  useForAi: z.boolean(),
  deidentified: z.boolean(),
});

async function requireKeeper() {
  const user = await getCurrentUser();
  if (!user || user.isSuspended || !user.roles.some((r) => r === "doctor" || r === "admin")) redirect("/clinic/library");
  const staffId = await getMyStaffId(user.id);
  if (!staffId) redirect("/clinic/library");
  return staffId;
}

function read(formData: FormData) {
  return fields.safeParse({
    title: formData.get("title"),
    kind: formData.get("kind"),
    body: String(formData.get("body") ?? "").replace(/\r\n/g, "\n"),
    tags: formData.get("tags") ?? "",
    source: formData.get("source") ?? "",
    useForAi: formData.get("useForAi") === "on",
    deidentified: formData.get("deidentified") === "on",
  });
}

const tagList = (raw: string) => [...new Set(raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 20).map((t) => t.slice(0, 40));

/** Doctors and admins add to the clinic's library. Example letters must have patient details removed first. */
export async function addLibraryDocument(_state: LibraryFormState, formData: FormData): Promise<LibraryFormState> {
  const staffId = await requireKeeper();
  const parsed = read(formData);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const d = parsed.data;
  if (!d.deidentified) return { error: "Confirm that no patient can be identified from it." };
  const supabase = await pendingClient();
  const { data, error } = await supabase
    .from("library_documents")
    .insert({ title: d.title, kind: d.kind, body: d.body, tags: tagList(d.tags), source: d.source || null, use_for_ai: d.useForAi, added_by: staffId })
    .select("id")
    .single();
  if (error) return { error: "We could not save that. Please try again." };
  revalidatePath("/clinic/library");
  redirect(`/clinic/library/${data.id}`);
}

export async function updateLibraryDocument(_state: LibraryFormState, formData: FormData): Promise<LibraryFormState> {
  await requireKeeper();
  const id = z.uuid().safeParse(formData.get("id"));
  const parsed = read(formData);
  if (!id.success) return { error: "That document could not be found." };
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const d = parsed.data;
  if (!d.deidentified) return { error: "Confirm that no patient can be identified from it." };
  const supabase = await pendingClient();
  const { data, error } = await supabase
    .from("library_documents")
    .update({ title: d.title, kind: d.kind, body: d.body, tags: tagList(d.tags), source: d.source || null, use_for_ai: d.useForAi })
    .eq("id", id.data)
    .select("id");
  if (error || !data?.length) return { error: "We could not save that. Please try again." };
  revalidatePath("/clinic/library");
  revalidatePath(`/clinic/library/${id.data}`);
  return { saved: "Saved." };
}

export async function archiveLibraryDocument(_state: LibraryFormState, formData: FormData): Promise<LibraryFormState> {
  await requireKeeper();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "That document could not be found." };
  const supabase = await pendingClient();
  const { data, error } = await supabase.from("library_documents").update({ archived_at: new Date().toISOString() }).eq("id", id.data).select("id");
  if (error || !data?.length) return { error: "We could not archive it. Please try again." };
  revalidatePath("/clinic/library");
  redirect("/clinic/library");
}
