import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

/*
 * Tables, columns and functions from migrations newer than lib/database.types.ts
 * (20261208120000_post_consult_tracker.sql, 20261209120000_letters_to_gps.sql and
 * 20261210120000_document_signatures.sql, 20261212120000_cloudrx.sql and
 * 20261213120000_ghl_import_automatic.sql and 20261214120000_clinic_intelligence.sql), typed here until
 * the types are next generated with `pnpm db:types`. Then delete this file and use createClient()
 * from lib/supabase/server.ts directly. It is the same session client: row-level security applies.
 */
type Pub = Database["public"];
type Tables = Pub["Tables"];

type ActionRow = {
  id: string;
  appointment_id: string;
  patient_id: string;
  kind: string;
  status: string;
  note: string;
  updated_by: string | null;
  updated_at: string;
  created_at: string;
};
type DeliveryRow = {
  id: string;
  letter_id: string;
  patient_id: string;
  recipient: string;
  recipient_name: string | null;
  recipient_email: string;
  sent_by: string;
  created_at: string;
  sent_at: string | null;
  failed_at: string | null;
};
type SignatureRow = {
  id: string;
  document_id: string;
  patient_id: string;
  requested_by: string;
  requested_at: string;
  document_sha256: string;
  signed_at: string | null;
  signed_by: string | null;
  signer_name: string | null;
  signer_role: string | null;
  certificate_document_id: string | null;
  withdrawn_at: string | null;
};
type CloudRxOrderRow = {
  id: string;
  repeat_request_id: string;
  patient_id: string;
  clinic_order_id: string;
  cloudrx_order_id: number | null;
  status: string;
  items: unknown;
  courier_code: string;
  payment_type: string;
  tracking_id: string | null;
  dispatched_at: string | null;
  last_error: string | null;
  cancel_reason: string | null;
  sent_by: string;
  sent_at: string;
  last_checked_at: string | null;
  cancelled_at: string | null;
};
type LibraryRow = {
  id: string;
  title: string;
  kind: string;
  body: string;
  tags: string[];
  source: string | null;
  use_for_ai: boolean;
  added_by: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};
type LibraryWrite = { title?: string; kind?: string; body?: string; tags?: string[]; source?: string | null; use_for_ai?: boolean; added_by?: string; archived_at?: string | null };
type EnvironmentDay = {
  day: string;
  pm2_5: number | null;
  pm10: number | null;
  no2: number | null;
  ozone: number | null;
  grass_pollen: number | null;
  birch_pollen: number | null;
  uv_max: number | null;
  temp_max: number | null;
  temp_min: number | null;
  outcode: string;
};
type GpColumns = { gp_practice: string | null; gp_address: string | null; gp_email: string | null; gp_letters_consent: boolean };

type PendingDatabase = Omit<Database, "public"> & {
  public: Omit<Pub, "Tables" | "Functions"> & {
    Tables: Omit<Tables, "letters" | "patient_profiles"> & {
      letters: {
        Row: Tables["letters"]["Row"] & { appointment_id: string | null };
        Insert: Tables["letters"]["Insert"] & { appointment_id?: string | null };
        Update: Tables["letters"]["Update"];
        Relationships: Tables["letters"]["Relationships"];
      };
      patient_profiles: {
        Row: Tables["patient_profiles"]["Row"] & GpColumns;
        Insert: Tables["patient_profiles"]["Insert"];
        Update: Tables["patient_profiles"]["Update"] & Partial<GpColumns>;
        Relationships: Tables["patient_profiles"]["Relationships"];
      };
      appointment_actions: { Row: ActionRow; Insert: never; Update: never; Relationships: [] };
      letter_deliveries: { Row: DeliveryRow; Insert: never; Update: never; Relationships: [] };
      document_signatures: { Row: SignatureRow; Insert: never; Update: never; Relationships: [] };
      cloudrx_orders: { Row: CloudRxOrderRow; Insert: never; Update: never; Relationships: [] };
      environment_areas: { Row: { id: string; outcode: string; latitude: number; longitude: number; created_at: string }; Insert: never; Update: never; Relationships: [] };
      library_documents: { Row: LibraryRow; Insert: LibraryWrite & { title: string; body: string; added_by: string }; Update: LibraryWrite; Relationships: [] };
      contact_message_reads: { Row: { user_id: string; ghl_contact_id: string; read_at: string }; Insert: never; Update: never; Relationships: [] };
    };
    Functions: Pub["Functions"] & {
      set_appointment_action: { Args: { _appointment: string; _kind: string; _status: string; _note: string }; Returns: undefined };
      log_letter_draft: { Args: { _letter: string; _model: string }; Returns: undefined };
      start_letter_to_gp: { Args: { _letter: string }; Returns: { delivery_id: string; gp_email: string; gp_practice: string | null }[] };
      finish_letter_to_gp: { Args: { _delivery: string; _sent: boolean }; Returns: undefined };
      request_signature: { Args: { _document: string; _sha256: string }; Returns: string };
      sign_document: { Args: { _request: string; _name: string }; Returns: undefined };
      withdraw_signature: { Args: { _request: string }; Returns: undefined };
      file_signature_record: { Args: { _request: string; _path: string; _title: string }; Returns: string };
      can_send_to_cloudrx: { Args: { _request: string }; Returns: boolean };
      start_cloudrx_send: { Args: { _request: string; _by: string; _items: unknown; _courier: string; _payment: string }; Returns: { order_row_id: string; clinic_order_id: string }[] };
      finish_cloudrx_send: { Args: { _id: string; _order: number }; Returns: undefined };
      fail_cloudrx_send: { Args: { _id: string; _reason: string }; Returns: undefined };
      refresh_cloudrx_order: { Args: { _id: string; _status: string; _tracking: string; _dispatched: string | null; _cancel_reason: string }; Returns: undefined };
      cancel_cloudrx_order: { Args: { _id: string; _reason: string; _by: string }; Returns: undefined };
      list_team_members: { Args: Record<PropertyKey, never>; Returns: { profile_id: string; full_name: string; email: string; roles: string[]; suspended: boolean }[] };
      set_team_member_suspended: { Args: { _user: string; _suspended: boolean }; Returns: undefined };
      log_ai_use: { Args: { _kind: string; _patient: string | null; _model: string }; Returns: undefined };
      panel_latest_marker: { Args: { _marker: string; _min: number | null; _max: number | null }; Returns: { patient_id: string; patient_name: string; clinic_ref: string; marker: string; value: number; unit: string | null; sampled_on: string }[] };
      panel_on_medicine: { Args: { _name: string }; Returns: { patient_id: string; patient_name: string; clinic_ref: string; medicine: string; dose: string | null; kind: string; started_on: string }[] };
      panel_with_diagnosis: { Args: { _label: string }; Returns: { patient_id: string; patient_name: string; clinic_ref: string; diagnosis: string; status: string; diagnosed_on: string | null }[] };
      research_outcomes: { Args: { _medicine: string; _marker: string }; Returns: { timepoint: string; patients: number; average_value: number | null; average_change: number | null; unit: string | null }[] };
      research_consent_count: { Args: Record<PropertyKey, never>; Returns: number };
      environment_outcodes: { Args: Record<PropertyKey, never>; Returns: { outcode: string }[] };
      save_environment_area: { Args: { _outcode: string; _latitude: number; _longitude: number }; Returns: string };
      save_environment_reading: { Args: { _area: string; _day: string; _values: Record<string, number | null> }; Returns: undefined };
      patient_environment: { Args: { _patient: string; _days: number }; Returns: EnvironmentDay[] };
      contact_unread_count: { Args: Record<PropertyKey, never>; Returns: number };
      mark_contact_messages_read: { Args: { _contact: string }; Returns: undefined };
      claim_ghl_import_run: { Args: { _gap_seconds: number }; Returns: boolean };
      ghl_import_progress_for_admin: { Args: Record<PropertyKey, never>; Returns: { cursor_ms: number | null; finished_at: string | null }[] };
      ghl_import_state: { Args: Record<PropertyKey, never>; Returns: { cursor_ms: number | null; finished_at: string | null }[] };
      save_ghl_import: { Args: { _cursor_ms: number | null; _finished: boolean }; Returns: undefined };
      settle_cloudrx_send: { Args: { _id: string; _order: number | null; _by: string }; Returns: undefined };
    };
  };
};

export async function pendingClient(): Promise<SupabaseClient<PendingDatabase>> {
  return (await createClient()) as unknown as SupabaseClient<PendingDatabase>;
}

/** The service-role client with the same pending types, for the few server steps that need it. */
export function pendingAdmin(client: SupabaseClient<Database>): SupabaseClient<PendingDatabase> {
  return client as unknown as SupabaseClient<PendingDatabase>;
}
