import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

/*
 * Tables, columns and functions from migrations newer than lib/database.types.ts
 * (20261208120000_post_consult_tracker.sql, 20261209120000_letters_to_gps.sql and
 * 20261210120000_document_signatures.sql), typed here until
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
