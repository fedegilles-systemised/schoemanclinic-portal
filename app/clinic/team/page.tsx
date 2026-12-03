import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GmcForm } from "@/components/team/gmc-form";
import { InvitationsTable } from "@/components/team/invitations-table";
import { InviteSheet } from "@/components/team/invite-sheet";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getInvitations, getPatientOptions } from "@/lib/data/invitations";
import { listDoctors } from "@/lib/data/team";
import { INVITATION_DAYS, kindsFor } from "@/lib/invitations/constants";

export const metadata: Metadata = { title: "Team and settings · The Schoeman Clinic" };

/** For PAs and admins. The database also decides which invitations each of them reads. */
export default async function TeamPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const kinds = kindsFor(user.roles);
  if (user.isSuspended || kinds.length === 0) redirect("/clinic");

  const patients = await getPatientOptions();
  const rows = await getInvitations(patients);
  const isAdmin = user.roles.includes("admin");
  const doctors = isAdmin ? await listDoctors() : [];

  return (
    <>
      <PageHeader
        eyebrow="Team and settings"
        title="Team "
        accent="invitations"
        description={`Invite patients, guardians and colleagues. Each link works for ${INVITATION_DAYS} days.`}
      >
        <InviteSheet kinds={kinds} patients={patients} />
      </PageHeader>
      <InvitationsTable rows={rows} />
      {isAdmin ? (
        <section aria-labelledby="gmc" className="mt-12 flex flex-col gap-4">
          <SectionHeader id="gmc" title="GMC " accent="numbers" />
          <p className="type-body max-w-[62ch] text-content-muted">A doctor needs their GMC number here before they can sign a letter. It is printed under their name.</p>
          {doctors.length === 0 ? (
            <EmptyState>No doctors on the team yet.</EmptyState>
          ) : (
            <div className="flex flex-col divide-y divide-surface-border border border-surface-border">
              {doctors.map((doctor) => (
                <GmcForm key={doctor.staffId} {...doctor} />
              ))}
            </div>
          )}
        </section>
      ) : null}
    </>
  );
}
