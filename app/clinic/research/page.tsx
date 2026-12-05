import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCurrentUser } from "@/lib/auth/session";
import { pendingClient } from "@/lib/supabase/pending";

export const metadata: Metadata = { title: "Research · Clinic Hub" };

/**
 * How a marker moved after patients started a medicine or supplement, from patients who agreed to
 * anonymised research only. Averages, no names, and nothing shown for fewer than five patients.
 */
export default async function ResearchPage({ searchParams }: { searchParams: Promise<{ medicine?: string; marker?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isSuspended || !user.roles.some((r) => r === "doctor" || r === "admin")) redirect("/clinic");
  const query = await searchParams;
  const medicine = (query.medicine ?? "").trim().slice(0, 60);
  const marker = (query.marker ?? "").trim().slice(0, 60);
  const supabase = await pendingClient();
  const [consented, outcomes] = await Promise.all([
    supabase.rpc("research_consent_count", {} as Record<PropertyKey, never>),
    medicine.length >= 3 && marker.length >= 2 ? supabase.rpc("research_outcomes", { _medicine: medicine, _marker: marker }) : Promise.resolve(null),
  ]);
  const rows = outcomes?.data ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Clinical"
        title="Research "
        accent="outcomes"
        description={`${consented.data === null || consented.error ? "From the patients" : `From the ${consented.data} ${consented.data === 1 ? "patient" : "patients"}`} who agreed to anonymised research. Each patient's start is when the medicine or supplement first appears on their record; the baseline is their latest result in the six months before.`}
      />
      <form method="get" action="/clinic/research" className="mb-6 flex flex-wrap items-end gap-3">
        <Field id="research-medicine" label="Medicine or supplement">
          <Input id="research-medicine" name="medicine" defaultValue={medicine} placeholder="DHEA" maxLength={60} required minLength={3} />
        </Field>
        <Field id="research-marker" label="Marker">
          <Input id="research-marker" name="marker" defaultValue={marker} placeholder="DHEA-S" maxLength={60} required minLength={2} />
        </Field>
        <Button type="submit" variant="outline">
          Show
        </Button>
      </form>
      {!outcomes ? (
        <EmptyState>Choose a medicine or supplement and a marker to see how the marker moved.</EmptyState>
      ) : outcomes.error ? (
        <p role="alert" className="type-body text-status-danger">
          That could not be worked out just now. Check the names and try again.
        </p>
      ) : rows.length === 0 ? (
        <EmptyState>No consenting patients have both a result before starting and one afterwards.</EmptyState>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Patients</TableHead>
                <TableHead>Average</TableHead>
                <TableHead>Average change from before</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.timepoint}>
                  <TableCell>{r.timepoint}</TableCell>
                  <TableCell className="tabular-nums">{r.patients < 5 ? "Fewer than 5" : r.patients}</TableCell>
                  <TableCell className="tabular-nums">{r.average_value === null ? "Fewer than 5" : `${r.average_value} ${r.unit ?? ""}`}</TableCell>
                  <TableCell className="tabular-nums">
                    {r.timepoint === "Before" ? "" : r.average_change === null ? "Fewer than 5" : `${r.average_change > 0 ? "+" : ""}${r.average_change} ${r.unit ?? ""}`}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="type-small mt-3 text-content-muted">An average of real patients, not a trial: other changes in their care, and who chose to start, also shape these figures.</p>
        </>
      )}
    </>
  );
}
