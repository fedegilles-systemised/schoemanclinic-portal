import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";

import { ArchiveLibraryButton, LibraryForm } from "@/components/library/library-form";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { LIBRARY_KINDS, type LibraryKind } from "@/lib/ai/library";
import { getCurrentUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { pendingClient } from "@/lib/supabase/pending";

export const metadata: Metadata = { title: "Library · Clinic Hub" };

export default async function LibraryDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.isStaff) redirect("/clinic");
  const { data: doc } = await (await pendingClient()).from("library_documents").select("*").eq("id", id).is("archived_at", null).maybeSingle();
  if (!doc) notFound();
  const keeps = user.roles.some((r) => r === "doctor" || r === "admin");

  return (
    <>
      <Link href="/clinic/library" className="type-small mb-4 inline-flex items-center gap-1.5 text-content-muted no-underline">
        <ArrowLeft className="size-4" aria-hidden />
        Library
      </Link>
      <PageHeader
        eyebrow={`${LIBRARY_KINDS[doc.kind as LibraryKind] ?? doc.kind} · updated ${formatDate(doc.updated_at)}`}
        title={`${doc.title} `}
        description={[doc.source, doc.use_for_ai ? "Used by the assistant." : "Not used by the assistant."].filter(Boolean).join(" · ")}
      >
        {keeps ? <ArchiveLibraryButton id={doc.id} title={doc.title} /> : null}
      </PageHeader>
      <Card>
        <CardContent className="pt-6">
          {keeps ? (
            <LibraryForm doc={{ id: doc.id, title: doc.title, kind: doc.kind, body: doc.body, tags: doc.tags, source: doc.source, useForAi: doc.use_for_ai }} />
          ) : (
            <p className="type-body whitespace-pre-wrap">{doc.body}</p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
