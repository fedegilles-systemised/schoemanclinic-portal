import "server-only";

import { firstOpens, recordMyOpens } from "@/lib/data/opens";
import type { Database } from "@/lib/database.types";
import { getPortalPatient } from "@/lib/portal/patient";
import { createClient } from "@/lib/supabase/server";

type ResultFlag = Database["public"]["Enums"]["result_flag"];
type ReportStatus = Database["public"]["Enums"]["report_status"];
type ImportStatus = Database["public"]["Enums"]["import_status"];

function fullName(p: { first_name: string; last_name: string } | null): string {
  return p ? `${p.first_name} ${p.last_name}` : "Not matched yet";
}

function toNumber(value: number | string | null): number | null {
  if (value === null) return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

// The clinic's side ---------------------------------------------------------------------------------

export type ReportRow = {
  id: string;
  patientName: string;
  clinicRef: string;
  labName: string | null;
  sampleDate: string | null;
  receivedAt: string;
  releasedAt: string | null;
  status: ReportStatus;
  /** Signed off by a doctor, whether or not it has been released. */
  signed: boolean;
  resultCount: number;
  outOfRangeCount: number;
};

export type ImportRow = {
  id: string;
  title: string;
  patientName: string;
  matched: boolean;
  receivedAt: string;
  status: ImportStatus;
  /** What a lab said about the patient, to help a PA match a waiting file. Empty for other files. */
  source: { provider: string; name: string | null; email: string | null; dateOfBirth: string | null } | null;
};

export type ResultsQueue = { awaiting: ReportRow[]; signed: ReportRow[]; released: ReportRow[]; imports: ImportRow[] };

const OUT_OF_RANGE: ResultFlag[] = ["low", "high", "critical"];

type ReportQueryRow = {
  id: string;
  external_lab_name: string | null;
  sample_date: string | null;
  received_at: string;
  released_at: string | null;
  status: ReportStatus;
  patient: { first_name: string; last_name: string; clinic_ref: string } | null;
  results: { flag: ResultFlag | null }[];
  signoff: { report_id: string }[];
};

function toReportRow(row: ReportQueryRow): ReportRow {
  return {
    id: row.id,
    patientName: fullName(row.patient),
    clinicRef: row.patient?.clinic_ref ?? "",
    labName: row.external_lab_name,
    sampleDate: row.sample_date,
    receivedAt: row.received_at,
    releasedAt: row.released_at,
    status: row.status,
    signed: row.signoff.length > 0,
    resultCount: row.results.length,
    outOfRangeCount: row.results.filter((r) => r.flag && OUT_OF_RANGE.includes(r.flag)).length,
  };
}

const REPORT_COLUMNS =
  "id, external_lab_name, sample_date, received_at, released_at, status, patient:patient_profiles(first_name, last_name, clinic_ref), results(flag), signoff:lab_report_signoffs(report_id)";

/** What is waiting for a sign-off or for release, in the order it arrived. Row-level security decides what each role may see. */
export async function getResultsQueue(): Promise<ResultsQueue> {
  const supabase = await createClient();
  const [awaiting, released, imports] = await Promise.all([
    supabase.from("lab_reports").select(REPORT_COLUMNS).in("status", ["awaiting_review", "reviewed"]).order("received_at"),
    supabase.from("lab_reports").select(REPORT_COLUMNS).eq("status", "released").order("released_at", { ascending: false }).limit(20),
    supabase
      .from("result_imports")
      .select("id, status, received_at, source_provider, source_name, source_email, source_date_of_birth, patient:patient_profiles(first_name, last_name), document:documents(title)")
      .in("status", ["needs_match", "matched"])
      .order("received_at"),
  ]);
  if (awaiting.error || released.error || imports.error) throw new Error("Could not load results.");
  return {
    awaiting: awaiting.data.map(toReportRow).filter((row) => !row.signed),
    signed: awaiting.data.map(toReportRow).filter((row) => row.signed),
    released: released.data.map(toReportRow),
    imports: imports.data.map((row) => ({
      id: row.id,
      title: row.document?.title ?? "File",
      patientName: fullName(row.patient),
      matched: row.patient !== null,
      receivedAt: row.received_at,
      status: row.status,
      source: row.source_provider
        ? { provider: row.source_provider, name: row.source_name, email: row.source_email, dateOfBirth: row.source_date_of_birth }
        : null,
    })),
  };
}

/** One patient's reports, newest first, for their record. Row-level security decides what the person may see. */
export async function getPatientReports(patientId: string): Promise<ReportRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lab_reports")
    .select(REPORT_COLUMNS)
    .eq("patient_id", patientId)
    .order("sample_date", { ascending: false, nullsFirst: true })
    .limit(20);
  if (error) throw new Error("Could not load this patient's results.");
  return data.map(toReportRow);
}

export type EntryOptions = {
  patients: { id: string; name: string; clinicRef: string }[];
  markers: { id: string; name: string; code: string; unit: string | null; otherUnits: string[] }[];
};

/** Patients and markers for the entry form. A marker's other units are the ones the database can convert. */
export async function getEntryOptions(): Promise<EntryOptions> {
  const supabase = await createClient();
  const [patients, markers, conversions] = await Promise.all([
    supabase.from("patient_profiles").select("id, first_name, last_name, clinic_ref").is("archived_at", null).order("last_name").order("first_name"),
    supabase.from("markers").select("id, name, code, unit, category").order("category").order("name"),
    supabase.from("marker_conversions").select("marker_id, from_unit").order("from_unit"),
  ]);
  if (patients.error || markers.error || conversions.error) throw new Error("Could not load the form.");
  return {
    patients: patients.data.map((p) => ({ id: p.id, name: fullName(p), clinicRef: p.clinic_ref })),
    markers: markers.data.map((m) => ({
      id: m.id,
      name: m.name,
      code: m.code,
      unit: m.unit,
      otherUnits: conversions.data.filter((c) => c.marker_id === m.id).map((c) => c.from_unit),
    })),
  };
}

/** The patients a waiting lab file can be matched to. */
export async function getMatchOptions(): Promise<EntryOptions["patients"]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("patient_profiles").select("id, first_name, last_name, clinic_ref").is("archived_at", null).order("last_name").order("first_name");
  if (error) throw new Error("Could not load patients.");
  return data.map((p) => ({ id: p.id, name: fullName(p), clinicRef: p.clinic_ref }));
}

export type ImportForEntry = { id: string; patientId: string | null; documentId: string; title: string };

export async function getImportForEntry(id: string): Promise<ImportForEntry | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("result_imports")
    .select("id, patient_id, document_id, status, document:documents(title)")
    .eq("id", id)
    .in("status", ["needs_match", "matched"])
    .maybeSingle();
  if (!data) return null;
  return { id: data.id, patientId: data.patient_id, documentId: data.document_id, title: data.document?.title ?? "File" };
}

export type ReportResult = {
  id: string;
  markerName: string;
  category: string;
  value: number | string;
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
  flag: ResultFlag | null;
  originalValue: number | null;
  originalUnit: string | null;
  doctorComment: string | null;
};

export type ReportDetail = {
  id: string;
  patientId: string;
  patientName: string;
  clinicRef: string;
  labName: string | null;
  sampleDate: string | null;
  receivedAt: string;
  status: ReportStatus;
  releasedAt: string | null;
  reviewedAt: string | null;
  patientComment: string | null;
  fileTitle: string | null;
  fileUrl: string | null;
  results: ReportResult[];
  /** Who ordered the tests; null for external results with no order. */
  orderedBy: { staffId: string; name: string } | null;
  releasedByName: string | null;
  /** When the patient or a guardian first opened the released results. */
  openedAt: string | null;
  /** The doctor's sign-off. Null before it, and for reports released before sign-off was recorded. */
  signoff: { outcome: "action" | "no_action"; actionNote: string | null; signedByStaffId: string; signedByName: string; orderedByName: string | null; byOtherDoctor: boolean; signedAt: string } | null;
};

export async function getReport(id: string): Promise<ReportDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lab_reports")
    .select(
      "id, patient_id, document_id, external_lab_name, sample_date, received_at, status, released_at, released_by, reviewed_at, patient_comment, order:lab_orders(ordered_by), signoff:lab_report_signoffs(outcome, action_note, signed_by, ordered_by, signed_at), patient:patient_profiles(first_name, last_name, clinic_ref), results(id, value_numeric, value_text, unit, ref_low, ref_high, flag, original_value, original_unit, doctor_comment, marker:markers(name, category))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Could not load the report.");
  if (!data) return null;

  // A short-lived link, made through the person's own session: the file policy decides who gets one.
  let fileUrl: string | null = null;
  let fileTitle: string | null = null;
  if (data.document_id) {
    const file = await supabase.from("documents").select("title, storage_path").eq("id", data.document_id).maybeSingle();
    if (file.data) {
      fileTitle = file.data.title;
      const signed = await supabase.storage.from("documents").createSignedUrl(file.data.storage_path, 300);
      fileUrl = signed.data?.signedUrl ?? null;
    }
  }

  // Names for the sign-off trail, from the staff directory the person may read.
  const directory = await supabase.rpc("get_staff_directory");
  const staffName = new Map((directory.data ?? []).map((p) => [p.staff_id, p.full_name]));
  const orderedById = data.order?.ordered_by ?? null;
  // The sign-off comes back as a list of zero or one (the link is a composite key), never as one object.
  const signoffRow = data.signoff[0] ?? null;

  const opened = data.released_at && data.patient_id ? await firstOpens(data.patient_id, "lab_reports") : null;

  return {
    id: data.id,
    patientId: data.patient_id,
    openedAt: opened?.get(data.id) ?? null,
    orderedBy: orderedById ? { staffId: orderedById, name: staffName.get(orderedById) ?? "A former team member" } : null,
    signoff: signoffRow
      ? {
          outcome: signoffRow.outcome === "action" ? "action" : "no_action",
          actionNote: signoffRow.action_note,
          signedByStaffId: signoffRow.signed_by,
          signedByName: staffName.get(signoffRow.signed_by) ?? "A former team member",
          orderedByName: signoffRow.ordered_by ? (staffName.get(signoffRow.ordered_by) ?? "A former team member") : null,
          byOtherDoctor: signoffRow.ordered_by !== null && signoffRow.ordered_by !== signoffRow.signed_by,
          signedAt: signoffRow.signed_at,
        }
      : null,
    patientName: fullName(data.patient),
    clinicRef: data.patient?.clinic_ref ?? "",
    labName: data.external_lab_name,
    sampleDate: data.sample_date,
    receivedAt: data.received_at,
    status: data.status,
    releasedAt: data.released_at,
    releasedByName: data.released_by ? (staffName.get(data.released_by) ?? "A former team member") : null,
    reviewedAt: data.reviewed_at,
    patientComment: data.patient_comment,
    fileTitle,
    fileUrl,
    results: data.results
      .map((r) => ({
        id: r.id,
        markerName: r.marker?.name ?? "Marker",
        category: r.marker?.category ?? "",
        value: r.value_numeric ?? r.value_text ?? "",
        unit: r.unit,
        refLow: toNumber(r.ref_low),
        refHigh: toNumber(r.ref_high),
        flag: r.flag,
        originalValue: toNumber(r.original_value),
        originalUnit: r.original_unit,
        doctorComment: r.doctor_comment,
      }))
      .sort((a, b) => a.category.localeCompare(b.category) || a.markerName.localeCompare(b.markerName)),
  };
}

// The patient's side ------------------------------------------------------------------------------------

export type TrendPoint = { date: string; value: number; flag: ResultFlag | null };

export type MarkerTrend = {
  markerId: string;
  name: string;
  category: string;
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
  points: TrendPoint[];
  /** The doctor's comments on this marker, newest first. */
  comments: { date: string; text: string }[];
};

type MyResultRow = {
  marker_id: string;
  value_numeric: number | null;
  unit: string | null;
  ref_low: number | null;
  ref_high: number | null;
  flag: ResultFlag | null;
  doctor_comment: string | null;
  marker: { name: string; category: string } | null;
  report: { sample_date: string | null; released_at: string | null } | null;
};

/**
 * Every released result for the signed-in patient, grouped by marker and ordered by sample date.
 * Released only is also said in the query, because a doctor who is also a patient can read more.
 */
export async function getMyResults(): Promise<{ patientName: string; markers: MarkerTrend[] } | null> {
  const supabase = await createClient();
  const patient = await getPortalPatient();
  if (!patient) return null;

  const { data, error } = await supabase
    .from("results")
    .select(
      "marker_id, value_numeric, unit, ref_low, ref_high, flag, doctor_comment, marker:markers(name, category), report:lab_reports!inner(sample_date, released_at)",
    )
    .eq("patient_id", patient.id)
    .not("report.released_at", "is", null);
  if (error) throw new Error("Could not load your results.");

  const released = await supabase.from("lab_reports").select("id").eq("patient_id", patient.id).not("released_at", "is", null).order("released_at", { ascending: false });
  if (released.data) await recordMyOpens("lab_reports", released.data.map((r) => r.id));

  const rows = data as unknown as MyResultRow[];
  const byMarker = new Map<string, MarkerTrend>();
  for (const row of rows.sort((a, b) => (a.report?.sample_date ?? "").localeCompare(b.report?.sample_date ?? ""))) {
    const value = toNumber(row.value_numeric);
    const date = row.report?.sample_date;
    if (value === null || !date) continue;
    let trend = byMarker.get(row.marker_id);
    if (!trend) {
      trend = {
        markerId: row.marker_id,
        name: row.marker?.name ?? "Marker",
        category: row.marker?.category ?? "",
        unit: row.unit,
        refLow: toNumber(row.ref_low),
        refHigh: toNumber(row.ref_high),
        points: [],
        comments: [],
      };
      byMarker.set(row.marker_id, trend);
    }
    trend.points.push({ date, value, flag: row.flag });
    // The range of the latest result is the one to show.
    trend.refLow = toNumber(row.ref_low);
    trend.refHigh = toNumber(row.ref_high);
    if (row.doctor_comment) trend.comments.unshift({ date, text: row.doctor_comment });
  }

  const markers = [...byMarker.values()].sort(
    (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
  );
  return { patientName: `${patient.first_name} ${patient.last_name}`, markers };
}
