import Link from "next/link";
import { CircleCheck, CircleMinus, CircleX, ShieldAlert } from "lucide-react";

import { ArchiveDocumentButton, ShareDocumentButton, SignatureButton, UploadDocumentForm } from "@/components/documents/forms";
import { AddMedicationForm, ChangeMedicationForm } from "@/components/prescriptions/forms";
import { QuestionStatusPill } from "@/components/questions/question-parts";
import { AllergyForm, DiagnosisForm, RemoveAllergyButton, DiagnosisStatusForm, ResolveAlertButton, SafeguardingForm } from "@/components/record/forms";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/ui/page-header";
import { StatusPill } from "@/components/ui/status-pill";
import { CONSENT_TYPES, CONSENTS, type ConsentType } from "@/lib/consents/constants";
import type { ConsentState } from "@/lib/data/consents";
import type { DocumentRow } from "@/lib/data/documents";
import type { SignatureState } from "@/lib/data/signatures";
import type { AllergyRow, DiagnosisRow, MedicationRow, SafeguardingRow } from "@/lib/data/patient-record";
import type { QuestionSummary } from "@/lib/data/questions";
import { DOCUMENT_KIND_LABELS, UPLOAD_KINDS } from "@/lib/documents/constants";
import { addDays, formatDate } from "@/lib/format";
import { DIAGNOSIS_STATUS_LABELS, SEVERITY_LABELS } from "@/lib/record/constants";

const listClass = "flex flex-col divide-y divide-surface-border border border-surface-border";

/** Safeguarding alerts at the top of the record. The whole team reads them; only doctors add or close them (the database decides). */
export function SafeguardingSection({ patientId, alerts, today, canEdit }: { patientId: string; alerts: SafeguardingRow[]; today: string; canEdit: boolean }) {
  const active = alerts.filter((a) => a.status === "active");
  return (
    <section aria-labelledby="safeguarding" className="mb-12 flex flex-col gap-4">
      <SectionHeader id="safeguarding" title="Safeguarding" />
      {active.length === 0 ? (
        <EmptyState>No active safeguarding alerts.</EmptyState>
      ) : (
        <ul className={listClass}>
          {active.map((a) => (
            <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone={a.severity === "high" ? "danger" : "warning"} icon={ShieldAlert} label={SEVERITY_LABELS[a.severity]} />
                  <span>{a.alertType}</span>
                </div>
                <p className="type-body whitespace-pre-wrap">{a.note}</p>
                <span className="type-small text-content-muted">
                  {a.addedByName} · {formatDate(a.createdAt)}
                  {a.reviewDue ? ` · review by ${formatDate(a.reviewDue)}` : ""}
                </span>
              </div>
              {canEdit ? <ResolveAlertButton patientId={patientId} alertId={a.id} label={a.alertType} /> : null}
            </li>
          ))}
        </ul>
      )}
      {canEdit ? (
        <Card>
          <CardHeader>
            <CardTitle>New safeguarding alert</CardTitle>
          </CardHeader>
          <CardContent>
            <SafeguardingForm patientId={patientId} today={today} />
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}

/**
 * Allergies, diagnoses and medicines. Doctors add medicines and renew, pause or stop them here, with
 * how long each supply lasts, until prescribing through SignatureRx is connected.
 */
export function ClinicalSummarySection({
  patientId,
  allergies,
  diagnoses,
  medications,
  canAddAllergy,
  canDiagnose,
  canPrescribe,
  listNames,
  today,
}: {
  patientId: string;
  allergies: AllergyRow[];
  diagnoses: DiagnosisRow[];
  medications: MedicationRow[];
  canAddAllergy: boolean;
  canDiagnose: boolean;
  canPrescribe: boolean;
  listNames: string[];
  today: string;
}) {
  return (
    <div className="mb-12 grid gap-6 lg:grid-cols-2">
      <section aria-labelledby="allergies" className="flex flex-col gap-4">
        <SectionHeader id="allergies" title="Allergies" />
        {allergies.length === 0 ? (
          <EmptyState>No allergies recorded.</EmptyState>
        ) : (
          <ul className={listClass}>
            {allergies.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2">
                <span>
                  {a.substance}
                  <span className="type-small text-content-muted">
                    {a.reaction ? ` · ${a.reaction}` : ""}
                    {a.severity ? ` · ${a.severity}` : ""}
                  </span>
                </span>
                {canAddAllergy ? <RemoveAllergyButton patientId={patientId} allergyId={a.id} substance={a.substance} /> : null}
              </li>
            ))}
          </ul>
        )}
        {canAddAllergy ? <AllergyForm patientId={patientId} /> : null}
      </section>

      <section aria-labelledby="medications" className="flex flex-col gap-4">
        <SectionHeader id="medications" title="Medicines and " accent="supplements" />
        {medications.length === 0 ? (
          <EmptyState>No medicines or supplements recorded.</EmptyState>
        ) : (
          <ul className={listClass}>
            {medications.map((m) => (
              <li key={m.id} className="flex flex-col gap-2 px-4 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {m.name}
                    <span className="type-small text-content-muted">
                      {m.dose ? ` · ${m.dose}` : ""} · {m.kind === "supplement" ? "supplement" : "prescription"} · runs out {formatDate(addDays(m.startDate, m.supplyDays))}
                    </span>
                  </span>
                  {m.status === "active" ? null : <Badge variant="outline">{m.status === "paused" ? "Paused" : "Stopped"}</Badge>}
                </div>
                {canPrescribe ? (
                  <details>
                    <summary className="type-small cursor-pointer text-content-muted">
                      Renew, pause or stop<span className="sr-only"> {m.name}</span>
                    </summary>
                    <div className="pt-3">
                      <ChangeMedicationForm patientId={patientId} medication={m} />
                    </div>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {canPrescribe ? (
          <details>
            <summary className="type-small cursor-pointer text-content-muted">Add a medicine</summary>
            <div className="pt-4">
              <AddMedicationForm patientId={patientId} today={today} listNames={listNames} />
            </div>
          </details>
        ) : (
          <p className="type-small text-content-muted">Doctors add and renew medicines here. Patients are sent a reminder three weeks before a supply runs out.</p>
        )}
      </section>

      <section aria-labelledby="diagnoses" className="flex flex-col gap-4 lg:col-span-2">
        <SectionHeader id="diagnoses" title="Diagnoses" />
        {diagnoses.length === 0 ? (
          <EmptyState>No diagnoses recorded.</EmptyState>
        ) : (
          <ul className={listClass}>
            {diagnoses.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2">
                <span>
                  {d.label}
                  <span className="type-small text-content-muted">
                    {d.icd10Code ? ` · ${d.icd10Code}` : ""}
                    {d.diagnosedOn ? ` · ${formatDate(d.diagnosedOn)}` : ""}
                    {canDiagnose ? "" : ` · ${DIAGNOSIS_STATUS_LABELS[d.status]}`}
                  </span>
                  {d.notes ? <span className="type-small block text-content-muted">{d.notes}</span> : null}
                </span>
                {canDiagnose ? <DiagnosisStatusForm patientId={patientId} diagnosisId={d.id} status={d.status} label={d.label} /> : null}
              </li>
            ))}
          </ul>
        )}
        {canDiagnose ? (
          <Card>
            <CardHeader>
              <CardTitle>New diagnosis</CardTitle>
            </CardHeader>
            <CardContent>
              <DiagnosisForm patientId={patientId} today={today} />
            </CardContent>
          </Card>
        ) : null}
      </section>
    </div>
  );
}

/** Letters and documents on the record, and which the patient can see. */
export function DocumentsSection({
  patientId,
  documents,
  canManage,
  signatures = [],
}: {
  patientId: string;
  documents: DocumentRow[];
  canManage: boolean;
  signatures?: SignatureState[];
}) {
  return (
    <section aria-labelledby="documents" className="mb-12 flex flex-col gap-4">
      <SectionHeader id="documents" title="Letters and " accent="documents" />
      {documents.length === 0 ? (
        <EmptyState>No documents yet.</EmptyState>
      ) : (
        <ul className={listClass}>
          {documents.map((d) => {
            const manageable = canManage && (UPLOAD_KINDS as readonly string[]).includes(d.kind);
            // The latest request on this document: waiting, signed or withdrawn.
            const signature = signatures.find((s) => s.documentId === d.id) ?? null;
            return (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2">
                <span>
                  <a href={`/clinic/documents/${d.id}`} target="_blank" rel="noopener noreferrer" className="text-content">
                    {d.title}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  <span className="type-small text-content-muted">
                    {" "}
                    · {DOCUMENT_KIND_LABELS[d.kind]} · {formatDate(d.createdAt)} · {d.sharedWithPatient ? "shared with the patient" : "not shared"}
                    {d.openedAt ? ` · opened ${formatDate(d.openedAt)}` : d.sharedWithPatient ? " · not opened yet" : ""}
                    {signature?.status === "waiting" ? ` · waiting for a signature since ${formatDate(signature.requestedAt)}` : null}
                    {signature?.status === "signed" && signature.signedAt
                      ? ` · signed by ${signature.signerName}${signature.signerRole === "guardian" ? " (guardian)" : ""} on ${formatDate(signature.signedAt)}`
                      : null}
                  </span>
                </span>
                {manageable ? (
                  <div className="flex items-start gap-2">
                    {signature?.status !== "signed" ? (
                      <SignatureButton documentId={d.id} patientId={patientId} title={d.title} requestId={signature?.status === "waiting" ? signature.id : null} />
                    ) : null}
                    <ShareDocumentButton documentId={d.id} patientId={patientId} shared={d.sharedWithPatient} title={d.title} />
                    <ArchiveDocumentButton documentId={d.id} patientId={patientId} title={d.title} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Add a document</CardTitle>
          </CardHeader>
          <CardContent>
            <UploadDocumentForm patientId={patientId} />
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}

/** The patient's open questions, linking to the conversation. */
export function QuestionsSection({ questions }: { questions: QuestionSummary[] }) {
  if (questions.length === 0) return null;
  return (
    <section aria-labelledby="questions" className="mb-12 flex flex-col gap-4">
      <SectionHeader id="questions" title="Open " accent="questions" />
      <ul className={listClass}>
        {questions.map((q) => (
          <li key={q.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2">
            <Link href={`/clinic/questions/${q.id}`} className="text-content">
              {q.subject}
            </Link>
            <QuestionStatusPill status={q.status} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The patient's current consent choices, so the team sees a withdrawal. */
export function ConsentsSection({ consents }: { consents: Partial<Record<ConsentType, ConsentState>> }) {
  return (
    <section aria-labelledby="consents" className="mb-12 flex flex-col gap-4">
      <SectionHeader id="consents" title="Consent" />
      <ul className={listClass}>
        {CONSENT_TYPES.filter((type) => type !== "environment" || consents[type] !== undefined).map((type) => {
          const current = consents[type];
          return (
            <li key={type} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2">
              <span>
                {CONSENTS[type].title}
                {current ? <span className="type-small text-content-muted"> · changed {formatDate(current.changedAt)}, wording {current.version}</span> : null}
              </span>
              {current ? (
                current.granted ? (
                  <StatusPill tone="success" icon={CircleCheck} label="Given" />
                ) : (
                  <StatusPill tone="warning" icon={CircleX} label="Withdrawn" />
                )
              ) : (
                <StatusPill tone="neutral" icon={CircleMinus} label="Not recorded" />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
