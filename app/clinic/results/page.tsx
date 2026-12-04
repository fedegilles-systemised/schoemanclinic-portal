import type { Metadata } from "next";
import Link from "next/link";
import { Check, Clock, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { StatusPill } from "@/components/ui/status-pill";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCurrentUser } from "@/lib/auth/session";
import { RejectFileForm, UnmatchFileForm } from "@/components/results/file-actions";
import { MatchFileForm } from "@/components/results/match-file-form";
import { getMatchOptions, getResultsQueue, type ReportRow } from "@/lib/data/results";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Results · The Schoeman Clinic" };

function ReportsTable({ rows, released }: { rows: ReportRow[]; released?: boolean }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Patient</TableHead>
          <TableHead>Lab</TableHead>
          <TableHead>Sample date</TableHead>
          <TableHead>Results</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              <Link href={`/clinic/results/${row.id}`} className="text-content underline underline-offset-2">
                {row.patientName}
              </Link>
              <div className="type-small text-content-muted">{row.clinicRef}</div>
            </TableCell>
            <TableCell className="text-content-muted">{row.labName ?? "-"}</TableCell>
            <TableCell>{row.sampleDate ? formatDate(row.sampleDate) : "-"}</TableCell>
            <TableCell className="tabular-nums">
              {row.resultCount}
              {row.outOfRangeCount > 0 ? <span className="text-status-danger"> · {row.outOfRangeCount} out of range</span> : null}
            </TableCell>
            <TableCell>
              {released ? (
                <StatusPill tone="success" icon={Check} label={`Released ${row.releasedAt ? formatDate(row.releasedAt) : ""}`.trim()} />
              ) : row.signed ? (
                <StatusPill tone="warning" icon={Clock} label="Signed off, not released" />
              ) : (
                <StatusPill tone="info" icon={Clock} label="Awaiting review" />
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Row-level security decides what each role sees: staff see the reports of patients they can open (care team for doctors, nurses and coaches; everyone for PAs and admins). */
export default async function ResultsPage() {
  const user = await getCurrentUser();
  const canEnter = Boolean(user?.roles.some((role) => role === "pa" || role === "doctor" || role === "nurse"));
  const canMatch = Boolean(user?.roles.some((role) => role === "pa" || role === "admin"));
  const queue = await getResultsQueue();
  const patients = canMatch && queue.imports.some((i) => !i.matched) ? await getMatchOptions() : [];

  return (
    <>
      <PageHeader eyebrow="Clinical" title="Results " accent="review" description="Enter what a lab sent. A doctor signs it off and releases it to the patient, usually after seeing them.">
        {canEnter ? (
          <Button asChild>
            <Link href="/clinic/results/new">
              <Plus aria-hidden />
              Add results
            </Link>
          </Button>
        ) : null}
      </PageHeader>

      {canEnter || canMatch ? (
        <section className="mb-12" aria-labelledby="imports">
          <SectionHeader id="imports" title="Files waiting " accent="for entry" className="mb-3" />
          {queue.imports.length === 0 ? (
            <EmptyState>No files are waiting.</EmptyState>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Received</TableHead>
                  <TableHead>
                    <span className="sr-only">Action</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {queue.imports.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <a href={`/clinic/results/import/${item.id}/file`} target="_blank" rel="noopener noreferrer" className="text-content underline">
                        {item.title}
                      </a>
                      {item.source ? (
                        <div className="type-small text-content-muted">
                          From {item.source.provider}
                          {item.source.name ? ` · ${item.source.name}` : ""}
                          {item.source.email ? ` · ${item.source.email}` : ""}
                          {item.source.dateOfBirth ? ` · born ${formatDate(item.source.dateOfBirth)}` : ""}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-content-muted">{item.patientName}</TableCell>
                    <TableCell>{formatDate(item.receivedAt)}</TableCell>
                    <TableCell>
                      {item.matched ? (
                        <div className="flex flex-col gap-3">
                          {canEnter ? (
                            <Link href={`/clinic/results/new?import=${item.id}`} className="type-button-label text-content no-underline">
                              Enter values
                            </Link>
                          ) : (
                            <span className="type-small text-content-muted">Waiting for a PA or doctor to enter the values.</span>
                          )}
                          {canMatch && item.source ? <UnmatchFileForm importId={item.id} /> : null}
                        </div>
                      ) : canMatch ? (
                        <div className="flex flex-col gap-4">
                          <MatchFileForm importId={item.id} patients={patients} />
                          <RejectFileForm importId={item.id} />
                        </div>
                      ) : (
                        <span className="type-small text-content-muted">Needs matching to a patient. A PA can do this.</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>
      ) : null}

      <section className="mb-12" aria-labelledby="awaiting">
        <SectionHeader id="awaiting" title="To " accent="review" className="mb-3" />
        {queue.awaiting.length === 0 ? <EmptyState>Nothing is waiting for review.</EmptyState> : <ReportsTable rows={queue.awaiting} />}
      </section>

      {queue.signed.length > 0 ? (
        <section className="mb-12" aria-labelledby="signed">
          <SectionHeader id="signed" title="Signed off, waiting for " accent="release" className="mb-3" />
          <ReportsTable rows={queue.signed} />
        </section>
      ) : null}

      <section aria-labelledby="released">
        <SectionHeader id="released" title="Recently " accent="released" className="mb-3" />
        {queue.released.length === 0 ? <EmptyState>No reports have been released yet.</EmptyState> : <ReportsTable rows={queue.released} released />}
      </section>
    </>
  );
}
