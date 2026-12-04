
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "appointment_reminders": {
                  Row: {
                    "appointment_id": string,"for_start": string,"id": string,"kind": string,"sent_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_id": string,"for_start": string,"id"?: string,"kind": string,"sent_at"?: string
                  }
                  Update: {
                    "appointment_id"?: string,"for_start"?: string,"id"?: string,"kind"?: string,"sent_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointment_reminders_appointment_id_fkey"
      columns: ["appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["id"]
    }
                  ]
                },"appointment_types": {
                  Row: {
                    "active": boolean,"bookable_by_patients": boolean,"bookable_online": boolean,"created_at": string,"description": string | null,"duration_min": number,"id": string,"late_fee_pence": number | null,"location_kind": Database["public"]['Enums']["location_kind"],"name": string,"needs_bloods": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"bookable_by_patients"?: boolean,"bookable_online"?: boolean,"created_at"?: string,"description"?: string | null,"duration_min": number,"id"?: string,"late_fee_pence"?: number | null,"location_kind": Database["public"]['Enums']["location_kind"],"name": string,"needs_bloods"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"bookable_by_patients"?: boolean,"bookable_online"?: boolean,"created_at"?: string,"description"?: string | null,"duration_min"?: number,"id"?: string,"late_fee_pence"?: number | null,"location_kind"?: Database["public"]['Enums']["location_kind"],"name"?: string,"needs_bloods"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"appointments": {
                  Row: {
                    "appointment_type_id": string | null,"bloods_needed": boolean | null,"booked_by": string | null,"booked_online": boolean,"clinician_id": string | null,"created_at": string,"duration_min": number,"external_id": string | null,"id": string,"location_id": string | null,"patient_id": string,"source": Database["public"]['Enums']["appt_source"],"starts_at": string,"status": Database["public"]['Enums']["appt_status"],"synced_at": string | null,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_type_id"?: string | null,"bloods_needed"?: boolean | null,"booked_by"?: string | null,"booked_online"?: boolean,"clinician_id"?: string | null,"created_at"?: string,"duration_min": number,"external_id"?: string | null,"id"?: string,"location_id"?: string | null,"patient_id": string,"source": Database["public"]['Enums']["appt_source"],"starts_at": string,"status"?: Database["public"]['Enums']["appt_status"],"synced_at"?: string | null,"type": string
                  }
                  Update: {
                    "appointment_type_id"?: string | null,"bloods_needed"?: boolean | null,"booked_by"?: string | null,"booked_online"?: boolean,"clinician_id"?: string | null,"created_at"?: string,"duration_min"?: number,"external_id"?: string | null,"id"?: string,"location_id"?: string | null,"patient_id"?: string,"source"?: Database["public"]['Enums']["appt_source"],"starts_at"?: string,"status"?: Database["public"]['Enums']["appt_status"],"synced_at"?: string | null,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointments_appointment_type_id_fkey"
      columns: ["appointment_type_id"]
isOneToOne: false
      referencedRelation: "appointment_types"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_booked_by_fkey"
      columns: ["booked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_clinician_id_fkey"
      columns: ["clinician_id"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_role": Database["public"]['Enums']["app_role"] | null,"created_at": string,"entity": string,"entity_id": string | null,"id": number,"metadata": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_role"?: Database["public"]['Enums']["app_role"] | null,"created_at"?: string,"entity": string,"entity_id"?: string | null,"id"?: never,"metadata"?: Json | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_role"?: Database["public"]['Enums']["app_role"] | null,"created_at"?: string,"entity"?: string,"entity_id"?: string | null,"id"?: never,"metadata"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"bank_holidays": {
                  Row: {
                    "day": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"name": string
                  }
                  Update: {
                    "day"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"call_recordings": {
                  Row: {
                    "created_at": string,"error": string | null,"id": string,"note_id": string | null,"patient_id": string,"provider_job_id": string | null,"recorded_by": string,"status": Database["public"]['Enums']["recording_status"],"storage_path": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"id"?: string,"note_id"?: string | null,"patient_id": string,"provider_job_id"?: string | null,"recorded_by": string,"status"?: Database["public"]['Enums']["recording_status"],"storage_path": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"id"?: string,"note_id"?: string | null,"patient_id"?: string,"provider_job_id"?: string | null,"recorded_by"?: string,"status"?: Database["public"]['Enums']["recording_status"],"storage_path"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "call_recordings_note_id_fkey"
      columns: ["note_id"]
isOneToOne: false
      referencedRelation: "clinical_notes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "call_recordings_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "call_recordings_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"care_team": {
                  Row: {
                    "created_at": string,"id": string,"patient_id": string,"relationship": Database["public"]['Enums']["care_relationship"],"since": string,"staff_id": string,"until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"patient_id": string,"relationship": Database["public"]['Enums']["care_relationship"],"since"?: string,"staff_id": string,"until"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"patient_id"?: string,"relationship"?: Database["public"]['Enums']["care_relationship"],"since"?: string,"staff_id"?: string,"until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "care_team_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "care_team_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_channels": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string,"dm_key": string | null,"id": string,"is_private": boolean,"kind": string,"name": string | null,"topic": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by": string,"dm_key"?: string | null,"id"?: string,"is_private"?: boolean,"kind": string,"name"?: string | null,"topic"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string,"dm_key"?: string | null,"id"?: string,"is_private"?: boolean,"kind"?: string,"name"?: string | null,"topic"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_channels_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_files": {
                  Row: {
                    "content_type": string,"created_at": string,"file_name": string,"id": string,"message_id": string,"size_bytes": number,"storage_path": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content_type": string,"created_at"?: string,"file_name": string,"id"?: string,"message_id": string,"size_bytes": number,"storage_path": string
                  }
                  Update: {
                    "content_type"?: string,"created_at"?: string,"file_name"?: string,"id"?: string,"message_id"?: string,"size_bytes"?: number,"storage_path"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_files_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "chat_messages"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_members": {
                  Row: {
                    "added_by": string | null,"channel_id": string,"joined_at": string,"last_read_at": string,"left_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"channel_id": string,"joined_at"?: string,"last_read_at"?: string,"left_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "added_by"?: string | null,"channel_id"?: string,"joined_at"?: string,"last_read_at"?: string,"left_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_members_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_members_channel_id_fkey"
      columns: ["channel_id"]
isOneToOne: false
      referencedRelation: "chat_channels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_messages": {
                  Row: {
                    "author_id": string,"body": string,"channel_id": string,"created_at": string,"edited_at": string | null,"id": string,"mentions": (string)[],"parent_id": string | null,"removed_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body": string,"channel_id": string,"created_at"?: string,"edited_at"?: string | null,"id"?: string,"mentions"?: (string)[],"parent_id"?: string | null,"removed_at"?: string | null
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"channel_id"?: string,"created_at"?: string,"edited_at"?: string | null,"id"?: string,"mentions"?: (string)[],"parent_id"?: string | null,"removed_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_messages_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_messages_channel_id_fkey"
      columns: ["channel_id"]
isOneToOne: false
      referencedRelation: "chat_channels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_messages_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "chat_messages"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_reactions": {
                  Row: {
                    "created_at": string,"message_id": string,"reaction": string,"removed_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"message_id": string,"reaction": string,"removed_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"message_id"?: string,"reaction"?: string,"removed_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_reactions_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "chat_messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_reactions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"clinical_notes": {
                  Row: {
                    "all_options_discussed": boolean,"appointment_id": string | null,"archived_at": string | null,"author_id": string,"body": string,"created_at": string,"customised_options_discussed": boolean,"id": string,"nice_options_discussed": boolean,"options_offered": string | null,"patient_id": string,"side_effects_discussed": boolean,"signed_at": string | null,"signed_by": string | null,"source": Database["public"]['Enums']["note_source"],"status": Database["public"]['Enums']["note_status"],"supersedes_id": string | null,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "all_options_discussed"?: boolean,"appointment_id"?: string | null,"archived_at"?: string | null,"author_id": string,"body": string,"created_at"?: string,"customised_options_discussed"?: boolean,"id"?: string,"nice_options_discussed"?: boolean,"options_offered"?: string | null,"patient_id": string,"side_effects_discussed"?: boolean,"signed_at"?: string | null,"signed_by"?: string | null,"source"?: Database["public"]['Enums']["note_source"],"status"?: Database["public"]['Enums']["note_status"],"supersedes_id"?: string | null,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "all_options_discussed"?: boolean,"appointment_id"?: string | null,"archived_at"?: string | null,"author_id"?: string,"body"?: string,"created_at"?: string,"customised_options_discussed"?: boolean,"id"?: string,"nice_options_discussed"?: boolean,"options_offered"?: string | null,"patient_id"?: string,"side_effects_discussed"?: boolean,"signed_at"?: string | null,"signed_by"?: string | null,"source"?: Database["public"]['Enums']["note_source"],"status"?: Database["public"]['Enums']["note_status"],"supersedes_id"?: string | null,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "clinical_notes_appointment_id_fkey"
      columns: ["appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clinical_notes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clinical_notes_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clinical_notes_signed_by_fkey"
      columns: ["signed_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clinical_notes_supersedes_id_fkey"
      columns: ["supersedes_id"]
isOneToOne: false
      referencedRelation: "clinical_notes"
      referencedColumns: ["id"]
    }
                  ]
                },"clinician_availability": {
                  Row: {
                    "active": boolean,"created_at": string,"end_time": string,"id": string,"location_id": string | null,"staff_id": string,"start_time": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"end_time": string,"id"?: string,"location_id"?: string | null,"staff_id": string,"start_time": string,"weekday": number
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"end_time"?: string,"id"?: string,"location_id"?: string | null,"staff_id"?: string,"start_time"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "clinician_availability_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "clinician_availability_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"consents": {
                  Row: {
                    "changed_at": string,"consent_type": Database["public"]['Enums']["consent_type"],"created_at": string,"granted": boolean,"id": string,"patient_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"consent_type": Database["public"]['Enums']["consent_type"],"created_at"?: string,"granted": boolean,"id"?: string,"patient_id": string,"version": string
                  }
                  Update: {
                    "changed_at"?: string,"consent_type"?: Database["public"]['Enums']["consent_type"],"created_at"?: string,"granted"?: boolean,"id"?: string,"patient_id"?: string,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consents_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"diagnoses": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"diagnosed_on": string | null,"icd10_code": string | null,"id": string,"label": string,"notes": string | null,"patient_id": string,"recorded_by": string | null,"status": Database["public"]['Enums']["diagnosis_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"diagnosed_on"?: string | null,"icd10_code"?: string | null,"id"?: string,"label": string,"notes"?: string | null,"patient_id": string,"recorded_by"?: string | null,"status"?: Database["public"]['Enums']["diagnosis_status"]
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"diagnosed_on"?: string | null,"icd10_code"?: string | null,"id"?: string,"label"?: string,"notes"?: string | null,"patient_id"?: string,"recorded_by"?: string | null,"status"?: Database["public"]['Enums']["diagnosis_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "diagnoses_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diagnoses_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"file_removed_at": string | null,"id": string,"kind": Database["public"]['Enums']["doc_kind"],"letter_id": string | null,"patient_id": string | null,"shared_at": string | null,"shared_with_patient": boolean,"source": Database["public"]['Enums']["document_source"] | null,"storage_path": string,"title": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"file_removed_at"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["doc_kind"],"letter_id"?: string | null,"patient_id"?: string | null,"shared_at"?: string | null,"shared_with_patient"?: boolean,"source"?: Database["public"]['Enums']["document_source"] | null,"storage_path": string,"title": string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"file_removed_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["doc_kind"],"letter_id"?: string | null,"patient_id"?: string | null,"shared_at"?: string | null,"shared_with_patient"?: boolean,"source"?: Database["public"]['Enums']["document_source"] | null,"storage_path"?: string,"title"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_letter_id_fkey"
      columns: ["letter_id"]
isOneToOne: false
      referencedRelation: "letters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"education_assignments": {
                  Row: {
                    "archived_at": string | null,"assigned_by": string,"course_id": string,"created_at": string,"id": string,"patient_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"assigned_by": string,"course_id": string,"created_at"?: string,"id"?: string,"patient_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"assigned_by"?: string,"course_id"?: string,"created_at"?: string,"id"?: string,"patient_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "education_assignments_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "education_assignments_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "education_courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "education_assignments_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"education_courses": {
                  Row: {
                    "archived_at": string | null,"cover_path": string | null,"created_at": string,"created_by": string,"description": string | null,"id": string,"published": boolean,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"cover_path"?: string | null,"created_at"?: string,"created_by": string,"description"?: string | null,"id"?: string,"published"?: boolean,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"cover_path"?: string | null,"created_at"?: string,"created_by"?: string,"description"?: string | null,"id"?: string,"published"?: boolean,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "education_courses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"education_files": {
                  Row: {
                    "archived_at": string | null,"content_type": string,"created_at": string,"created_by": string,"file_name": string,"id": string,"module_id": string,"size_bytes": number,"storage_path": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"content_type": string,"created_at"?: string,"created_by": string,"file_name": string,"id"?: string,"module_id": string,"size_bytes": number,"storage_path": string
                  }
                  Update: {
                    "archived_at"?: string | null,"content_type"?: string,"created_at"?: string,"created_by"?: string,"file_name"?: string,"id"?: string,"module_id"?: string,"size_bytes"?: number,"storage_path"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "education_files_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "education_files_module_id_fkey"
      columns: ["module_id"]
isOneToOne: false
      referencedRelation: "education_modules"
      referencedColumns: ["id"]
    }
                  ]
                },"education_modules": {
                  Row: {
                    "archived_at": string | null,"body": string | null,"content": Json | null,"created_at": string,"id": string,"position": number,"published": boolean,"section_id": string,"title": string,"updated_at": string,"video_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"body"?: string | null,"content"?: Json | null,"created_at"?: string,"id"?: string,"position"?: number,"published"?: boolean,"section_id": string,"title": string,"updated_at"?: string,"video_url"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"body"?: string | null,"content"?: Json | null,"created_at"?: string,"id"?: string,"position"?: number,"published"?: boolean,"section_id"?: string,"title"?: string,"updated_at"?: string,"video_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "education_modules_section_id_fkey"
      columns: ["section_id"]
isOneToOne: false
      referencedRelation: "education_sections"
      referencedColumns: ["id"]
    }
                  ]
                },"education_progress": {
                  Row: {
                    "completed_at": string,"completed_by": string,"id": string,"module_id": string,"patient_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string,"completed_by": string,"id"?: string,"module_id": string,"patient_id": string
                  }
                  Update: {
                    "completed_at"?: string,"completed_by"?: string,"id"?: string,"module_id"?: string,"patient_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "education_progress_completed_by_fkey"
      columns: ["completed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "education_progress_module_id_fkey"
      columns: ["module_id"]
isOneToOne: false
      referencedRelation: "education_modules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "education_progress_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"education_sections": {
                  Row: {
                    "archived_at": string | null,"course_id": string,"created_at": string,"id": string,"position": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"course_id": string,"created_at"?: string,"id"?: string,"position"?: number,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"course_id"?: string,"created_at"?: string,"id"?: string,"position"?: number,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "education_sections_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "education_courses"
      referencedColumns: ["id"]
    }
                  ]
                },"feedback_follow_ups": {
                  Row: {
                    "feedback_id": string,"followed_up_at": string,"followed_up_by": string,"id": string,"note": string,"patient_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "feedback_id": string,"followed_up_at"?: string,"followed_up_by": string,"id": string,"note": string,"patient_id": string
                  }
                  Update: {
                    "feedback_id"?: string,"followed_up_at"?: string,"followed_up_by"?: string,"id"?: string,"note"?: string,"patient_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedback_follow_ups_feedback_fkey"
      columns: ["feedback_id","patient_id"]
isOneToOne: false
      referencedRelation: "patient_feedback"
      referencedColumns: ["id","patient_id"]
    },{
      foreignKeyName: "feedback_follow_ups_followed_up_by_fkey"
      columns: ["followed_up_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feedback_follow_ups_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"form_submissions": {
                  Row: {
                    "answers": NonNullable<Json>,"created_at": string,"id": string,"kind": Database["public"]['Enums']["form_kind"],"patient_id": string,"source_id": string,"submitted_at": string,"submitted_by": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answers": NonNullable<Json>,"created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["form_kind"],"patient_id": string,"source_id": string,"submitted_at"?: string,"submitted_by": string,"title": string
                  }
                  Update: {
                    "answers"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["form_kind"],"patient_id"?: string,"source_id"?: string,"submitted_at"?: string,"submitted_by"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "form_submissions_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "form_submissions_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"google_calendar_connections": {
                  Row: {
                    "calendar_id": string,"connected_at": string,"created_at": string,"google_email": string,"refresh_token_encrypted": string,"scope": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "calendar_id"?: string,"connected_at"?: string,"created_at"?: string,"google_email": string,"refresh_token_encrypted": string,"scope": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "calendar_id"?: string,"connected_at"?: string,"created_at"?: string,"google_email"?: string,"refresh_token_encrypted"?: string,"scope"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "google_calendar_connections_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"google_revocations": {
                  Row: {
                    "attempts": number,"created_at": string,"id": string,"queued_at": string,"refresh_token_encrypted": string | null,"revoked_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"id"?: string,"queued_at"?: string,"refresh_token_encrypted"?: string | null,"revoked_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"id"?: string,"queued_at"?: string,"refresh_token_encrypted"?: string | null,"revoked_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "google_revocations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"import_items": {
                  Row: {
                    "confidence": Database["public"]['Enums']["import_confidence"],"created_at": string,"decided_by": string | null,"decision": Database["public"]['Enums']["import_decision"],"id": string,"import_id": string,"marker_id": string | null,"raw_name": string,"ref_range_text": string | null,"unit": string | null,"value": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "confidence": Database["public"]['Enums']["import_confidence"],"created_at"?: string,"decided_by"?: string | null,"decision"?: Database["public"]['Enums']["import_decision"],"id"?: string,"import_id": string,"marker_id"?: string | null,"raw_name": string,"ref_range_text"?: string | null,"unit"?: string | null,"value"?: string | null
                  }
                  Update: {
                    "confidence"?: Database["public"]['Enums']["import_confidence"],"created_at"?: string,"decided_by"?: string | null,"decision"?: Database["public"]['Enums']["import_decision"],"id"?: string,"import_id"?: string,"marker_id"?: string | null,"raw_name"?: string,"ref_range_text"?: string | null,"unit"?: string | null,"value"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "import_items_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "import_items_import_id_fkey"
      columns: ["import_id"]
isOneToOne: false
      referencedRelation: "result_imports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "import_items_marker_id_fkey"
      columns: ["marker_id"]
isOneToOne: false
      referencedRelation: "markers"
      referencedColumns: ["id"]
    }
                  ]
                },"integration_sync_log": {
                  Row: {
                    "created_at": string,"direction": Database["public"]['Enums']["sync_direction"],"entity": string,"entity_id": string | null,"error": string | null,"external_id": string | null,"finished_at": string | null,"id": number,"started_at": string,"status": Database["public"]['Enums']["sync_status"],"system": Database["public"]['Enums']["sync_system"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"direction": Database["public"]['Enums']["sync_direction"],"entity": string,"entity_id"?: string | null,"error"?: string | null,"external_id"?: string | null,"finished_at"?: string | null,"id"?: never,"started_at"?: string,"status": Database["public"]['Enums']["sync_status"],"system": Database["public"]['Enums']["sync_system"]
                  }
                  Update: {
                    "created_at"?: string,"direction"?: Database["public"]['Enums']["sync_direction"],"entity"?: string,"entity_id"?: string | null,"error"?: string | null,"external_id"?: string | null,"finished_at"?: string | null,"id"?: never,"started_at"?: string,"status"?: Database["public"]['Enums']["sync_status"],"system"?: Database["public"]['Enums']["sync_system"]
                  }
                  Relationships: [
                    
                  ]
                },"invitations": {
                  Row: {
                    "accepted_at": string | null,"can_act": boolean | null,"created_at": string,"email": string,"expires_at": string,"failed_attempts": number,"full_name": string | null,"id": string,"invited_by": string,"job_title": string | null,"kind": Database["public"]['Enums']["invitation_kind"],"patient_id": string | null,"relationship": Database["public"]['Enums']["guardian_relationship"] | null,"revoked_at": string | null,"role": Database["public"]['Enums']["app_role"] | null,"sent_at": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"can_act"?: boolean | null,"created_at"?: string,"email": string,"expires_at": string,"failed_attempts"?: number,"full_name"?: string | null,"id"?: string,"invited_by": string,"job_title"?: string | null,"kind": Database["public"]['Enums']["invitation_kind"],"patient_id"?: string | null,"relationship"?: Database["public"]['Enums']["guardian_relationship"] | null,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["app_role"] | null,"sent_at"?: string,"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"can_act"?: boolean | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"failed_attempts"?: number,"full_name"?: string | null,"id"?: string,"invited_by"?: string,"job_title"?: string | null,"kind"?: Database["public"]['Enums']["invitation_kind"],"patient_id"?: string | null,"relationship"?: Database["public"]['Enums']["guardian_relationship"] | null,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["app_role"] | null,"sent_at"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lab_orders": {
                  Row: {
                    "appointment_id": string | null,"barcode": string | null,"cancelled_at": string | null,"chase_count": number,"clinical_notes": string | null,"closed_by": string | null,"closed_note": string | null,"created_at": string,"due_by": string | null,"fasting": boolean,"fee_pence": number,"follow_up_note": string | null,"followed_up_at": string | null,"followed_up_by": string | null,"id": string,"lab_partner_id": string,"lapsed_at": string | null,"last_chased_at": string | null,"order_ref": string,"ordered_by": string,"paid_at": string | null,"panel_id": string,"patient_id": string,"price_pence": number,"refund_pence": number | null,"refunded_at": string | null,"refunded_by": string | null,"route": Database["public"]['Enums']["order_route"] | null,"sample_date": string | null,"sample_taken_at": string | null,"status": Database["public"]['Enums']["order_status"],"stripe_checkout_id": string | null,"stripe_payment_intent_id": string | null,"stripe_refund_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_id"?: string | null,"barcode"?: string | null,"cancelled_at"?: string | null,"chase_count"?: number,"clinical_notes"?: string | null,"closed_by"?: string | null,"closed_note"?: string | null,"created_at"?: string,"due_by"?: string | null,"fasting"?: boolean,"fee_pence"?: number,"follow_up_note"?: string | null,"followed_up_at"?: string | null,"followed_up_by"?: string | null,"id"?: string,"lab_partner_id": string,"lapsed_at"?: string | null,"last_chased_at"?: string | null,"order_ref": string,"ordered_by": string,"paid_at"?: string | null,"panel_id": string,"patient_id": string,"price_pence": number,"refund_pence"?: number | null,"refunded_at"?: string | null,"refunded_by"?: string | null,"route"?: Database["public"]['Enums']["order_route"] | null,"sample_date"?: string | null,"sample_taken_at"?: string | null,"status"?: Database["public"]['Enums']["order_status"],"stripe_checkout_id"?: string | null,"stripe_payment_intent_id"?: string | null,"stripe_refund_id"?: string | null
                  }
                  Update: {
                    "appointment_id"?: string | null,"barcode"?: string | null,"cancelled_at"?: string | null,"chase_count"?: number,"clinical_notes"?: string | null,"closed_by"?: string | null,"closed_note"?: string | null,"created_at"?: string,"due_by"?: string | null,"fasting"?: boolean,"fee_pence"?: number,"follow_up_note"?: string | null,"followed_up_at"?: string | null,"followed_up_by"?: string | null,"id"?: string,"lab_partner_id"?: string,"lapsed_at"?: string | null,"last_chased_at"?: string | null,"order_ref"?: string,"ordered_by"?: string,"paid_at"?: string | null,"panel_id"?: string,"patient_id"?: string,"price_pence"?: number,"refund_pence"?: number | null,"refunded_at"?: string | null,"refunded_by"?: string | null,"route"?: Database["public"]['Enums']["order_route"] | null,"sample_date"?: string | null,"sample_taken_at"?: string | null,"status"?: Database["public"]['Enums']["order_status"],"stripe_checkout_id"?: string | null,"stripe_payment_intent_id"?: string | null,"stripe_refund_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lab_orders_appointment_id_fkey"
      columns: ["appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_orders_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_orders_followed_up_by_fkey"
      columns: ["followed_up_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_orders_lab_partner_id_fkey"
      columns: ["lab_partner_id"]
isOneToOne: false
      referencedRelation: "lab_partners"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_orders_ordered_by_fkey"
      columns: ["ordered_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_orders_panel_id_fkey"
      columns: ["panel_id"]
isOneToOne: false
      referencedRelation: "lab_panels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_orders_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_orders_refunded_by_fkey"
      columns: ["refunded_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lab_panel_markers": {
                  Row: {
                    "created_at": string,"marker_id": string,"panel_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"marker_id": string,"panel_id": string
                  }
                  Update: {
                    "created_at"?: string,"marker_id"?: string,"panel_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lab_panel_markers_marker_id_fkey"
      columns: ["marker_id"]
isOneToOne: false
      referencedRelation: "markers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_panel_markers_panel_id_fkey"
      columns: ["panel_id"]
isOneToOne: false
      referencedRelation: "lab_panels"
      referencedColumns: ["id"]
    }
                  ]
                },"lab_panels": {
                  Row: {
                    "active": boolean,"archived_at": string | null,"code": string,"created_at": string,"fasting_required": boolean,"id": string,"lab_partner_id": string,"name": string,"preparation": string | null,"price_pence": number,"sex_restriction": string | null,"tubes": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"archived_at"?: string | null,"code": string,"created_at"?: string,"fasting_required"?: boolean,"id"?: string,"lab_partner_id": string,"name": string,"preparation"?: string | null,"price_pence": number,"sex_restriction"?: string | null,"tubes"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"archived_at"?: string | null,"code"?: string,"created_at"?: string,"fasting_required"?: boolean,"id"?: string,"lab_partner_id"?: string,"name"?: string,"preparation"?: string | null,"price_pence"?: number,"sex_restriction"?: string | null,"tubes"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lab_panels_lab_partner_id_fkey"
      columns: ["lab_partner_id"]
isOneToOne: false
      referencedRelation: "lab_partners"
      referencedColumns: ["id"]
    }
                  ]
                },"lab_partners": {
                  Row: {
                    "address": string | null,"api_enabled": boolean,"created_at": string,"id": string,"name": string,"results_channel": Database["public"]['Enums']["results_channel"]
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"api_enabled"?: boolean,"created_at"?: string,"id"?: string,"name": string,"results_channel": Database["public"]['Enums']["results_channel"]
                  }
                  Update: {
                    "address"?: string | null,"api_enabled"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"results_channel"?: Database["public"]['Enums']["results_channel"]
                  }
                  Relationships: [
                    
                  ]
                },"lab_report_signoffs": {
                  Row: {
                    "action_note": string | null,"id": string,"ordered_by": string | null,"outcome": string,"patient_id": string,"report_id": string,"signed_at": string,"signed_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_note"?: string | null,"id": string,"ordered_by"?: string | null,"outcome": string,"patient_id": string,"report_id": string,"signed_at"?: string,"signed_by": string
                  }
                  Update: {
                    "action_note"?: string | null,"id"?: string,"ordered_by"?: string | null,"outcome"?: string,"patient_id"?: string,"report_id"?: string,"signed_at"?: string,"signed_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lab_report_signoffs_ordered_by_fkey"
      columns: ["ordered_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_report_signoffs_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_report_signoffs_report_fkey"
      columns: ["report_id","patient_id"]
isOneToOne: false
      referencedRelation: "lab_reports"
      referencedColumns: ["id","patient_id"]
    },{
      foreignKeyName: "lab_report_signoffs_signed_by_fkey"
      columns: ["signed_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lab_reports": {
                  Row: {
                    "created_at": string,"document_id": string | null,"external_lab_name": string | null,"id": string,"lab_order_id": string | null,"lab_partner_id": string | null,"patient_comment": string | null,"patient_id": string,"received_at": string,"released_at": string | null,"released_by": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"sample_date": string | null,"status": Database["public"]['Enums']["report_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"document_id"?: string | null,"external_lab_name"?: string | null,"id"?: string,"lab_order_id"?: string | null,"lab_partner_id"?: string | null,"patient_comment"?: string | null,"patient_id": string,"received_at"?: string,"released_at"?: string | null,"released_by"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"sample_date"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Update: {
                    "created_at"?: string,"document_id"?: string | null,"external_lab_name"?: string | null,"id"?: string,"lab_order_id"?: string | null,"lab_partner_id"?: string | null,"patient_comment"?: string | null,"patient_id"?: string,"received_at"?: string,"released_at"?: string | null,"released_by"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"sample_date"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "lab_reports_document_fkey"
      columns: ["document_id","patient_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","patient_id"]
    },{
      foreignKeyName: "lab_reports_lab_order_id_fkey"
      columns: ["lab_order_id"]
isOneToOne: false
      referencedRelation: "lab_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_reports_lab_partner_id_fkey"
      columns: ["lab_partner_id"]
isOneToOne: false
      referencedRelation: "lab_partners"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_reports_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_reports_released_by_fkey"
      columns: ["released_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_reports_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lab_route_fees": {
                  Row: {
                    "fee_pence": number,"label": string,"route": Database["public"]['Enums']["order_route"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "fee_pence": number,"label": string,"route": Database["public"]['Enums']["order_route"],"updated_at"?: string
                  }
                  Update: {
                    "fee_pence"?: number,"label"?: string,"route"?: Database["public"]['Enums']["order_route"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"late_changes": {
                  Row: {
                    "appointment_id": string,"card_id": string | null,"changed_at": string,"changed_by": string | null,"decided_at": string | null,"decided_by": string | null,"decision": string | null,"decision_note": string | null,"fee_pence": number | null,"id": string,"kind": string,"original_start": string,"patient_id": string,"stripe_payment_intent_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_id": string,"card_id"?: string | null,"changed_at"?: string,"changed_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"decision"?: string | null,"decision_note"?: string | null,"fee_pence"?: number | null,"id"?: string,"kind": string,"original_start": string,"patient_id": string,"stripe_payment_intent_id"?: string | null
                  }
                  Update: {
                    "appointment_id"?: string,"card_id"?: string | null,"changed_at"?: string,"changed_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"decision"?: string | null,"decision_note"?: string | null,"fee_pence"?: number | null,"id"?: string,"kind"?: string,"original_start"?: string,"patient_id"?: string,"stripe_payment_intent_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "late_changes_appointment_id_fkey"
      columns: ["appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "late_changes_card_id_fkey"
      columns: ["card_id"]
isOneToOne: false
      referencedRelation: "patient_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "late_changes_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "late_changes_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "late_changes_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"letters": {
                  Row: {
                    "archived_at": string | null,"author_id": string,"content": NonNullable<Json>,"created_at": string,"id": string,"letter_date": string,"note_id": string | null,"patient_id": string,"recipient_address": string | null,"recipient_name": string | null,"signed_at": string | null,"signed_by": string | null,"signer_gmc_number": string | null,"signer_job_title": string | null,"signer_name": string | null,"status": Database["public"]['Enums']["letter_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"author_id": string,"content"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"letter_date"?: string,"note_id"?: string | null,"patient_id": string,"recipient_address"?: string | null,"recipient_name"?: string | null,"signed_at"?: string | null,"signed_by"?: string | null,"signer_gmc_number"?: string | null,"signer_job_title"?: string | null,"signer_name"?: string | null,"status"?: Database["public"]['Enums']["letter_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"author_id"?: string,"content"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"letter_date"?: string,"note_id"?: string | null,"patient_id"?: string,"recipient_address"?: string | null,"recipient_name"?: string | null,"signed_at"?: string | null,"signed_by"?: string | null,"signer_gmc_number"?: string | null,"signer_job_title"?: string | null,"signer_name"?: string | null,"status"?: Database["public"]['Enums']["letter_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "letters_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "letters_note_id_fkey"
      columns: ["note_id"]
isOneToOne: false
      referencedRelation: "clinical_notes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "letters_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "letters_signed_by_fkey"
      columns: ["signed_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"locations": {
                  Row: {
                    "address": string | null,"created_at": string,"ghl_calendar_id": string | null,"id": string,"kind": Database["public"]['Enums']["location_kind"],"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"ghl_calendar_id"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["location_kind"],"name": string
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"ghl_calendar_id"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["location_kind"],"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"marker_conversions": {
                  Row: {
                    "created_at": string,"factor": number,"from_unit": string,"marker_id": string,"offset_value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"factor": number,"from_unit": string,"marker_id": string,"offset_value"?: number
                  }
                  Update: {
                    "created_at"?: string,"factor"?: number,"from_unit"?: string,"marker_id"?: string,"offset_value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "marker_conversions_marker_id_fkey"
      columns: ["marker_id"]
isOneToOne: false
      referencedRelation: "markers"
      referencedColumns: ["id"]
    }
                  ]
                },"markers": {
                  Row: {
                    "category": string,"code": string,"created_at": string,"explainer": string | null,"id": string,"name": string,"ref_high": number | null,"ref_low": number | null,"unit": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"code": string,"created_at"?: string,"explainer"?: string | null,"id"?: string,"name": string,"ref_high"?: number | null,"ref_low"?: number | null,"unit"?: string | null
                  }
                  Update: {
                    "category"?: string,"code"?: string,"created_at"?: string,"explainer"?: string | null,"id"?: string,"name"?: string,"ref_high"?: number | null,"ref_low"?: number | null,"unit"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"medications": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"dose": string | null,"id": string,"instructions": string | null,"kind": Database["public"]['Enums']["med_kind"],"name": string,"patient_id": string,"pharmacy": string | null,"prescriber_id": string | null,"run_out_reminded_for": string | null,"semble_prescription_id": string | null,"start_date": string,"status": Database["public"]['Enums']["med_status"],"supply_days": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"dose"?: string | null,"id"?: string,"instructions"?: string | null,"kind": Database["public"]['Enums']["med_kind"],"name": string,"patient_id": string,"pharmacy"?: string | null,"prescriber_id"?: string | null,"run_out_reminded_for"?: string | null,"semble_prescription_id"?: string | null,"start_date": string,"status"?: Database["public"]['Enums']["med_status"],"supply_days": number
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"dose"?: string | null,"id"?: string,"instructions"?: string | null,"kind"?: Database["public"]['Enums']["med_kind"],"name"?: string,"patient_id"?: string,"pharmacy"?: string | null,"prescriber_id"?: string | null,"run_out_reminded_for"?: string | null,"semble_prescription_id"?: string | null,"start_date"?: string,"status"?: Database["public"]['Enums']["med_status"],"supply_days"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "medications_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "medications_prescriber_id_fkey"
      columns: ["prescriber_id"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_preferences": {
                  Row: {
                    "channel": Database["public"]['Enums']["notification_channel"],"created_at": string,"enabled": boolean,"topic": Database["public"]['Enums']["notification_topic"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "channel": Database["public"]['Enums']["notification_channel"],"created_at"?: string,"enabled"?: boolean,"topic": Database["public"]['Enums']["notification_topic"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "channel"?: Database["public"]['Enums']["notification_channel"],"created_at"?: string,"enabled"?: boolean,"topic"?: Database["public"]['Enums']["notification_topic"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"id": string,"link": string | null,"read_at": string | null,"title": string,"topic": Database["public"]['Enums']["notification_topic"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title": string,"topic": Database["public"]['Enums']["notification_topic"],"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title"?: string,"topic"?: Database["public"]['Enums']["notification_topic"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"part_refunds": {
                  Row: {
                    "amount_pence": number,"created_at": string,"id": string,"lab_order_id": string | null,"patient_id": string,"reason": string,"refunded_by": string,"repeat_request_id": string | null,"stripe_refund_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_pence": number,"created_at"?: string,"id"?: string,"lab_order_id"?: string | null,"patient_id": string,"reason": string,"refunded_by": string,"repeat_request_id"?: string | null,"stripe_refund_id": string
                  }
                  Update: {
                    "amount_pence"?: number,"created_at"?: string,"id"?: string,"lab_order_id"?: string | null,"patient_id"?: string,"reason"?: string,"refunded_by"?: string,"repeat_request_id"?: string | null,"stripe_refund_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "part_refunds_lab_order_id_fkey"
      columns: ["lab_order_id"]
isOneToOne: false
      referencedRelation: "lab_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "part_refunds_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "part_refunds_refunded_by_fkey"
      columns: ["refunded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "part_refunds_repeat_request_id_fkey"
      columns: ["repeat_request_id"]
isOneToOne: false
      referencedRelation: "repeat_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_allergies": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"patient_id": string,"reaction": string | null,"recorded_by": string | null,"severity": string | null,"substance": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"patient_id": string,"reaction"?: string | null,"recorded_by"?: string | null,"severity"?: string | null,"substance": string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"patient_id"?: string,"reaction"?: string | null,"recorded_by"?: string | null,"severity"?: string | null,"substance"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_allergies_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_allergies_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_cards": {
                  Row: {
                    "archived_at": string | null,"brand": string,"consent_version": string,"consented_at": string,"consented_by": string,"exp_month": number,"exp_year": number,"id": string,"last4": string,"patient_id": string,"stripe_customer_id": string,"stripe_payment_method_id": string,"stripe_session_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"brand": string,"consent_version": string,"consented_at"?: string,"consented_by": string,"exp_month": number,"exp_year": number,"id"?: string,"last4": string,"patient_id": string,"stripe_customer_id": string,"stripe_payment_method_id": string,"stripe_session_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"brand"?: string,"consent_version"?: string,"consented_at"?: string,"consented_by"?: string,"exp_month"?: number,"exp_year"?: number,"id"?: string,"last4"?: string,"patient_id"?: string,"stripe_customer_id"?: string,"stripe_payment_method_id"?: string,"stripe_session_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_cards_consented_by_fkey"
      columns: ["consented_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_cards_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_feedback": {
                  Row: {
                    "answered_at": string | null,"answered_by": string | null,"appointment_id": string | null,"could_improve": string | null,"created_at": string,"expires_at": string,"follow_up_due": string | null,"id": string,"may_quote": boolean | null,"patient_id": string,"quote_checked_at": string | null,"quote_checked_by": string | null,"rating": string | null,"reminded_at": string | null,"score": number | null,"sent_at": string,"wants_contact": boolean | null,"went_well": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "answered_at"?: string | null,"answered_by"?: string | null,"appointment_id"?: string | null,"could_improve"?: string | null,"created_at"?: string,"expires_at"?: string,"follow_up_due"?: string | null,"id"?: string,"may_quote"?: boolean | null,"patient_id": string,"quote_checked_at"?: string | null,"quote_checked_by"?: string | null,"rating"?: never,"reminded_at"?: string | null,"score"?: number | null,"sent_at"?: string,"wants_contact"?: boolean | null,"went_well"?: string | null
                  }
                  Update: {
                    "answered_at"?: string | null,"answered_by"?: string | null,"appointment_id"?: string | null,"could_improve"?: string | null,"created_at"?: string,"expires_at"?: string,"follow_up_due"?: string | null,"id"?: string,"may_quote"?: boolean | null,"patient_id"?: string,"quote_checked_at"?: string | null,"quote_checked_by"?: string | null,"rating"?: never,"reminded_at"?: string | null,"score"?: number | null,"sent_at"?: string,"wants_contact"?: boolean | null,"went_well"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_feedback_answered_by_fkey"
      columns: ["answered_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_feedback_appointment_id_fkey"
      columns: ["appointment_id"]
isOneToOne: true
      referencedRelation: "appointments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_feedback_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_feedback_quote_checked_by_fkey"
      columns: ["quote_checked_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_guardians": {
                  Row: {
                    "can_act": boolean,"can_view": boolean,"created_at": string,"guardian_user_id": string,"id": string,"patient_id": string,"relationship": Database["public"]['Enums']["guardian_relationship"],"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "can_act"?: boolean,"can_view"?: boolean,"created_at"?: string,"guardian_user_id": string,"id"?: string,"patient_id": string,"relationship": Database["public"]['Enums']["guardian_relationship"],"verified_by"?: string | null
                  }
                  Update: {
                    "can_act"?: boolean,"can_view"?: boolean,"created_at"?: string,"guardian_user_id"?: string,"id"?: string,"patient_id"?: string,"relationship"?: Database["public"]['Enums']["guardian_relationship"],"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_guardians_guardian_user_id_fkey"
      columns: ["guardian_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_guardians_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_guardians_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_message_reads": {
                  Row: {
                    "patient_id": string,"read_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "patient_id": string,"read_at"?: string,"user_id": string
                  }
                  Update: {
                    "patient_id"?: string,"read_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_message_reads_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_message_reads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_messages": {
                  Row: {
                    "archived_at": string | null,"body": string,"channel": string,"created_at": string,"direction": string,"ghl_contact_id": string,"ghl_conversation_id": string | null,"ghl_message_id": string,"id": string,"patient_id": string | null,"sender_label": string | null,"sent_at": string,"sent_by": string | null,"subject": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"body"?: string,"channel": string,"created_at"?: string,"direction": string,"ghl_contact_id": string,"ghl_conversation_id"?: string | null,"ghl_message_id": string,"id"?: string,"patient_id"?: string | null,"sender_label"?: string | null,"sent_at": string,"sent_by"?: string | null,"subject"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"body"?: string,"channel"?: string,"created_at"?: string,"direction"?: string,"ghl_contact_id"?: string,"ghl_conversation_id"?: string | null,"ghl_message_id"?: string,"id"?: string,"patient_id"?: string | null,"sender_label"?: string | null,"sent_at"?: string,"sent_by"?: string | null,"subject"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_messages_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_messages_sent_by_fkey"
      columns: ["sent_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_opens": {
                  Row: {
                    "entity": string,"entity_id": string,"first_opened_at": string,"id": string,"opened_by": string,"patient_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "entity": string,"entity_id": string,"first_opened_at"?: string,"id"?: string,"opened_by": string,"patient_id": string
                  }
                  Update: {
                    "entity"?: string,"entity_id"?: string,"first_opened_at"?: string,"id"?: string,"opened_by"?: string,"patient_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_opens_opened_by_fkey"
      columns: ["opened_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_opens_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_profiles": {
                  Row: {
                    "address_line1": string | null,"address_line2": string | null,"archived_at": string | null,"booked_online_at": string | null,"city": string | null,"clinic_ref": string,"contact_email": string | null,"contact_phone": string | null,"country": string | null,"created_at": string,"date_of_birth": string,"first_name": string,"gender_identity": string | null,"ghl_contact_id": string | null,"id": string,"last_name": string,"online_check_reminded_at": string | null,"postcode": string | null,"primary_clinician_id": string | null,"registration_required": boolean,"semble_patient_id": string | null,"sex": string | null,"stripe_customer_id": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address_line1"?: string | null,"address_line2"?: string | null,"archived_at"?: string | null,"booked_online_at"?: string | null,"city"?: string | null,"clinic_ref": string,"contact_email"?: string | null,"contact_phone"?: string | null,"country"?: string | null,"created_at"?: string,"date_of_birth": string,"first_name": string,"gender_identity"?: string | null,"ghl_contact_id"?: string | null,"id"?: string,"last_name": string,"online_check_reminded_at"?: string | null,"postcode"?: string | null,"primary_clinician_id"?: string | null,"registration_required"?: boolean,"semble_patient_id"?: string | null,"sex"?: string | null,"stripe_customer_id"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "address_line1"?: string | null,"address_line2"?: string | null,"archived_at"?: string | null,"booked_online_at"?: string | null,"city"?: string | null,"clinic_ref"?: string,"contact_email"?: string | null,"contact_phone"?: string | null,"country"?: string | null,"created_at"?: string,"date_of_birth"?: string,"first_name"?: string,"gender_identity"?: string | null,"ghl_contact_id"?: string | null,"id"?: string,"last_name"?: string,"online_check_reminded_at"?: string | null,"postcode"?: string | null,"primary_clinician_id"?: string | null,"registration_required"?: boolean,"semble_patient_id"?: string | null,"sex"?: string | null,"stripe_customer_id"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_profiles_primary_clinician_id_fkey"
      columns: ["primary_clinician_id"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_registrations": {
                  Row: {
                    "address_line1": string | null,"address_line2": string | null,"agreed_at": string,"already_tried": string,"completed_by": string | null,"concern_duration": string,"country": string | null,"gp_name": string,"gp_practice": string,"health_goals": string,"id": string,"identity_checked_at": string | null,"identity_checked_by": string | null,"identity_path": string,"main_reason": string,"news_opt_out": boolean,"next_of_kin_name": string,"next_of_kin_phone": string,"next_of_kin_relationship": string,"occupation": string,"patient_id": string,"postcode": string | null,"submitted_at": string,"submitted_by": string,"title": string | null,"town": string | null,"version": string,"whatsapp_consent": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "address_line1"?: string | null,"address_line2"?: string | null,"agreed_at"?: string,"already_tried": string,"completed_by"?: string | null,"concern_duration": string,"country"?: string | null,"gp_name": string,"gp_practice": string,"health_goals": string,"id"?: string,"identity_checked_at"?: string | null,"identity_checked_by"?: string | null,"identity_path": string,"main_reason": string,"news_opt_out"?: boolean,"next_of_kin_name": string,"next_of_kin_phone": string,"next_of_kin_relationship": string,"occupation": string,"patient_id": string,"postcode"?: string | null,"submitted_at"?: string,"submitted_by": string,"title"?: string | null,"town"?: string | null,"version": string,"whatsapp_consent"?: boolean
                  }
                  Update: {
                    "address_line1"?: string | null,"address_line2"?: string | null,"agreed_at"?: string,"already_tried"?: string,"completed_by"?: string | null,"concern_duration"?: string,"country"?: string | null,"gp_name"?: string,"gp_practice"?: string,"health_goals"?: string,"id"?: string,"identity_checked_at"?: string | null,"identity_checked_by"?: string | null,"identity_path"?: string,"main_reason"?: string,"news_opt_out"?: boolean,"next_of_kin_name"?: string,"next_of_kin_phone"?: string,"next_of_kin_relationship"?: string,"occupation"?: string,"patient_id"?: string,"postcode"?: string | null,"submitted_at"?: string,"submitted_by"?: string,"title"?: string | null,"town"?: string | null,"version"?: string,"whatsapp_consent"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_registrations_identity_checked_by_fkey"
      columns: ["identity_checked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_registrations_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: true
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patient_registrations_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"pharmacies": {
                  Row: {
                    "active": boolean,"created_at": string,"email": string | null,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"email"?: string | null,"id"?: string,"name": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"email"?: string | null,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"pharmacy_prescriptions": {
                  Row: {
                    "created_at": string,"document_id": string | null,"failed_at": string | null,"id": string,"items": NonNullable<Json>,"patient_address": string,"patient_dob": string,"patient_id": string,"patient_name": string,"pharmacy_email": string,"pharmacy_id": string,"pharmacy_name": string,"prescriber_gmc": string,"prescriber_name": string,"prescriber_staff_id": string,"repeat_request_id": string,"sent_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"document_id"?: string | null,"failed_at"?: string | null,"id"?: string,"items": NonNullable<Json>,"patient_address": string,"patient_dob": string,"patient_id": string,"patient_name": string,"pharmacy_email": string,"pharmacy_id": string,"pharmacy_name": string,"prescriber_gmc": string,"prescriber_name": string,"prescriber_staff_id": string,"repeat_request_id": string,"sent_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"document_id"?: string | null,"failed_at"?: string | null,"id"?: string,"items"?: NonNullable<Json>,"patient_address"?: string,"patient_dob"?: string,"patient_id"?: string,"patient_name"?: string,"pharmacy_email"?: string,"pharmacy_id"?: string,"pharmacy_name"?: string,"prescriber_gmc"?: string,"prescriber_name"?: string,"prescriber_staff_id"?: string,"repeat_request_id"?: string,"sent_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pharmacy_prescriptions_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pharmacy_prescriptions_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pharmacy_prescriptions_pharmacy_id_fkey"
      columns: ["pharmacy_id"]
isOneToOne: false
      referencedRelation: "pharmacies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pharmacy_prescriptions_prescriber_staff_id_fkey"
      columns: ["prescriber_staff_id"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pharmacy_prescriptions_repeat_request_id_fkey"
      columns: ["repeat_request_id"]
isOneToOne: false
      referencedRelation: "repeat_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"prescribable_medicines": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"name": string,"sort_order": number,"weight_loss": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"name": string,"sort_order"?: number,"weight_loss"?: boolean
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"sort_order"?: number,"weight_loss"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"email": string,"full_name": string,"id": string,"last_seen_at": string | null,"locale": string,"phone": string | null,"status": Database["public"]['Enums']["account_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"email": string,"full_name"?: string,"id": string,"last_seen_at"?: string | null,"locale"?: string,"phone"?: string | null,"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"last_seen_at"?: string | null,"locale"?: string,"phone"?: string | null,"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"question_replies": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"from_clinic": boolean,"id": string,"question_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body": string,"created_at"?: string,"from_clinic": boolean,"id"?: string,"question_id": string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"from_clinic"?: boolean,"id"?: string,"question_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "question_replies_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "question_replies_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    }
                  ]
                },"questions": {
                  Row: {
                    "answered_at": string | null,"asked_by": string,"body": string,"created_at": string,"ghl_conversation_id": string | null,"id": string,"patient_id": string,"status": Database["public"]['Enums']["question_status"],"subject": string,"urgency": Database["public"]['Enums']["question_urgency"]
                  }
                  ComputedFields: never
                  Insert: {
                    "answered_at"?: string | null,"asked_by": string,"body": string,"created_at"?: string,"ghl_conversation_id"?: string | null,"id"?: string,"patient_id": string,"status"?: Database["public"]['Enums']["question_status"],"subject": string,"urgency"?: Database["public"]['Enums']["question_urgency"]
                  }
                  Update: {
                    "answered_at"?: string | null,"asked_by"?: string,"body"?: string,"created_at"?: string,"ghl_conversation_id"?: string | null,"id"?: string,"patient_id"?: string,"status"?: Database["public"]['Enums']["question_status"],"subject"?: string,"urgency"?: Database["public"]['Enums']["question_urgency"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "questions_asked_by_fkey"
      columns: ["asked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questions_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"repeat_request_items": {
                  Row: {
                    "created_at": string,"id": string,"medication_id": string | null,"medicine_id": string | null,"other_name": string | null,"patient_id": string,"request_id": string,"supply_months": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"medication_id"?: string | null,"medicine_id"?: string | null,"other_name"?: string | null,"patient_id": string,"request_id": string,"supply_months": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"medication_id"?: string | null,"medicine_id"?: string | null,"other_name"?: string | null,"patient_id"?: string,"request_id"?: string,"supply_months"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "repeat_request_items_medication_fkey"
      columns: ["medication_id","patient_id"]
isOneToOne: false
      referencedRelation: "medications"
      referencedColumns: ["id","patient_id"]
    },{
      foreignKeyName: "repeat_request_items_medicine_id_fkey"
      columns: ["medicine_id"]
isOneToOne: false
      referencedRelation: "prescribable_medicines"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repeat_request_items_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repeat_request_items_request_fkey"
      columns: ["request_id","patient_id"]
isOneToOne: false
      referencedRelation: "repeat_requests"
      referencedColumns: ["id","patient_id"]
    }
                  ]
                },"repeat_requests": {
                  Row: {
                    "cancelled_at": string | null,"created_at": string,"decided_by": string | null,"decision_note": string | null,"fee_pence": number,"ghl_task_id": string | null,"has_future_appointment": boolean | null,"has_side_effects": boolean | null,"id": string,"medication_id": string | null,"note": string | null,"paid_at": string | null,"patient_id": string,"refund_pence": number | null,"refunded_at": string | null,"refunded_by": string | null,"requested_at": string,"requested_by": string,"resolved_at": string | null,"side_effects": string | null,"status": Database["public"]['Enums']["request_status"],"still_losing_weight": boolean | null,"stripe_checkout_session_id": string | null,"stripe_payment_intent_id": string | null,"stripe_refund_id": string | null,"wants_appointment": boolean | null,"weight_lost_last_month": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"created_at"?: string,"decided_by"?: string | null,"decision_note"?: string | null,"fee_pence"?: number,"ghl_task_id"?: string | null,"has_future_appointment"?: boolean | null,"has_side_effects"?: boolean | null,"id"?: string,"medication_id"?: string | null,"note"?: string | null,"paid_at"?: string | null,"patient_id": string,"refund_pence"?: number | null,"refunded_at"?: string | null,"refunded_by"?: string | null,"requested_at"?: string,"requested_by": string,"resolved_at"?: string | null,"side_effects"?: string | null,"status"?: Database["public"]['Enums']["request_status"],"still_losing_weight"?: boolean | null,"stripe_checkout_session_id"?: string | null,"stripe_payment_intent_id"?: string | null,"stripe_refund_id"?: string | null,"wants_appointment"?: boolean | null,"weight_lost_last_month"?: string | null
                  }
                  Update: {
                    "cancelled_at"?: string | null,"created_at"?: string,"decided_by"?: string | null,"decision_note"?: string | null,"fee_pence"?: number,"ghl_task_id"?: string | null,"has_future_appointment"?: boolean | null,"has_side_effects"?: boolean | null,"id"?: string,"medication_id"?: string | null,"note"?: string | null,"paid_at"?: string | null,"patient_id"?: string,"refund_pence"?: number | null,"refunded_at"?: string | null,"refunded_by"?: string | null,"requested_at"?: string,"requested_by"?: string,"resolved_at"?: string | null,"side_effects"?: string | null,"status"?: Database["public"]['Enums']["request_status"],"still_losing_weight"?: boolean | null,"stripe_checkout_session_id"?: string | null,"stripe_payment_intent_id"?: string | null,"stripe_refund_id"?: string | null,"wants_appointment"?: boolean | null,"weight_lost_last_month"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "repeat_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repeat_requests_medication_fkey"
      columns: ["medication_id","patient_id"]
isOneToOne: false
      referencedRelation: "medications"
      referencedColumns: ["id","patient_id"]
    },{
      foreignKeyName: "repeat_requests_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repeat_requests_refunded_by_fkey"
      columns: ["refunded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repeat_requests_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"result_imports": {
                  Row: {
                    "created_at": string,"document_id": string,"handled_by": string | null,"id": string,"lab_report_id": string | null,"patient_id": string | null,"received_at": string,"rejected_at": string | null,"rejection_reason": string | null,"source_date_of_birth": string | null,"source_email": string | null,"source_name": string | null,"source_provider": string | null,"source_report_id": string | null,"source_sample_date": string | null,"source_test_name": string | null,"status": Database["public"]['Enums']["import_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"document_id": string,"handled_by"?: string | null,"id"?: string,"lab_report_id"?: string | null,"patient_id"?: string | null,"received_at"?: string,"rejected_at"?: string | null,"rejection_reason"?: string | null,"source_date_of_birth"?: string | null,"source_email"?: string | null,"source_name"?: string | null,"source_provider"?: string | null,"source_report_id"?: string | null,"source_sample_date"?: string | null,"source_test_name"?: string | null,"status"?: Database["public"]['Enums']["import_status"]
                  }
                  Update: {
                    "created_at"?: string,"document_id"?: string,"handled_by"?: string | null,"id"?: string,"lab_report_id"?: string | null,"patient_id"?: string | null,"received_at"?: string,"rejected_at"?: string | null,"rejection_reason"?: string | null,"source_date_of_birth"?: string | null,"source_email"?: string | null,"source_name"?: string | null,"source_provider"?: string | null,"source_report_id"?: string | null,"source_sample_date"?: string | null,"source_test_name"?: string | null,"status"?: Database["public"]['Enums']["import_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "result_imports_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "result_imports_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "result_imports_lab_report_id_fkey"
      columns: ["lab_report_id"]
isOneToOne: false
      referencedRelation: "lab_reports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "result_imports_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"results": {
                  Row: {
                    "created_at": string,"doctor_comment": string | null,"flag": Database["public"]['Enums']["result_flag"] | null,"id": string,"lab_report_id": string,"marker_id": string,"original_unit": string | null,"original_value": number | null,"patient_id": string,"ref_high": number | null,"ref_low": number | null,"unit": string | null,"value_numeric": number | null,"value_text": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"doctor_comment"?: string | null,"flag"?: Database["public"]['Enums']["result_flag"] | null,"id"?: string,"lab_report_id": string,"marker_id": string,"original_unit"?: string | null,"original_value"?: number | null,"patient_id": string,"ref_high"?: number | null,"ref_low"?: number | null,"unit"?: string | null,"value_numeric"?: number | null,"value_text"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"doctor_comment"?: string | null,"flag"?: Database["public"]['Enums']["result_flag"] | null,"id"?: string,"lab_report_id"?: string,"marker_id"?: string,"original_unit"?: string | null,"original_value"?: number | null,"patient_id"?: string,"ref_high"?: number | null,"ref_low"?: number | null,"unit"?: string | null,"value_numeric"?: number | null,"value_text"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "results_lab_report_fkey"
      columns: ["lab_report_id","patient_id"]
isOneToOne: false
      referencedRelation: "lab_reports"
      referencedColumns: ["id","patient_id"]
    },{
      foreignKeyName: "results_marker_id_fkey"
      columns: ["marker_id"]
isOneToOne: false
      referencedRelation: "markers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "results_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"safeguarding_alerts": {
                  Row: {
                    "added_by": string | null,"alert_type": string,"created_at": string,"id": string,"note": string,"patient_id": string,"review_due": string | null,"severity": Database["public"]['Enums']["safeguarding_severity"],"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"alert_type": string,"created_at"?: string,"id"?: string,"note": string,"patient_id": string,"review_due"?: string | null,"severity": Database["public"]['Enums']["safeguarding_severity"],"status"?: string
                  }
                  Update: {
                    "added_by"?: string | null,"alert_type"?: string,"created_at"?: string,"id"?: string,"note"?: string,"patient_id"?: string,"review_due"?: string | null,"severity"?: Database["public"]['Enums']["safeguarding_severity"],"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "safeguarding_alerts_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "safeguarding_alerts_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"signaturerx_prescribers": {
                  Row: {
                    "created_at": string,"integration_code": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"integration_code": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"integration_code"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "signaturerx_prescribers_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"signaturerx_prescriptions": {
                  Row: {
                    "action": string,"created_at": string,"detailed_status": string | null,"id": string,"last_checked_at": string | null,"last_error": string | null,"patient_id": string,"repeat_request_id": string,"sent_at": string,"sent_by": string,"srx_prescription_id": string | null,"status": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"created_at"?: string,"detailed_status"?: string | null,"id"?: string,"last_checked_at"?: string | null,"last_error"?: string | null,"patient_id": string,"repeat_request_id": string,"sent_at"?: string,"sent_by": string,"srx_prescription_id"?: string | null,"status"?: string | null
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"detailed_status"?: string | null,"id"?: string,"last_checked_at"?: string | null,"last_error"?: string | null,"patient_id"?: string,"repeat_request_id"?: string,"sent_at"?: string,"sent_by"?: string,"srx_prescription_id"?: string | null,"status"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "signaturerx_prescriptions_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "signaturerx_prescriptions_repeat_request_id_fkey"
      columns: ["repeat_request_id"]
isOneToOne: false
      referencedRelation: "repeat_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "signaturerx_prescriptions_sent_by_fkey"
      columns: ["sent_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_locations": {
                  Row: {
                    "created_at": string,"is_primary": boolean,"location_id": string,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"is_primary"?: boolean,"location_id": string,"staff_id": string
                  }
                  Update: {
                    "created_at"?: string,"is_primary"?: boolean,"location_id"?: string,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_locations_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_locations_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_profiles": {
                  Row: {
                    "active": boolean,"archived_at": string | null,"clinical_role": Database["public"]['Enums']["staff_role"],"created_at": string,"ghl_user_id": string | null,"gmc_number": string | null,"id": string,"job_title": string | null,"semble_user_id": string | null,"signature_path": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"archived_at"?: string | null,"clinical_role": Database["public"]['Enums']["staff_role"],"created_at"?: string,"ghl_user_id"?: string | null,"gmc_number"?: string | null,"id"?: string,"job_title"?: string | null,"semble_user_id"?: string | null,"signature_path"?: string | null,"user_id": string
                  }
                  Update: {
                    "active"?: boolean,"archived_at"?: string | null,"clinical_role"?: Database["public"]['Enums']["staff_role"],"created_at"?: string,"ghl_user_id"?: string | null,"gmc_number"?: string | null,"id"?: string,"job_title"?: string | null,"semble_user_id"?: string | null,"signature_path"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"granted_at": string,"granted_by": string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted_at"?: string,"granted_by"?: string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"granted_at"?: string,"granted_by"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_roles_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"wearable_connections": {
                  Row: {
                    "access_token_encrypted": string,"connected_at": string,"connected_by": string,"created_at": string,"expires_at": string,"id": string,"last_error": string | null,"last_synced_at": string | null,"needs_reconnect": boolean,"patient_id": string,"provider": Database["public"]['Enums']["wearable_provider"],"refresh_token_encrypted": string,"scope": string,"synced_through": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "access_token_encrypted": string,"connected_at"?: string,"connected_by": string,"created_at"?: string,"expires_at": string,"id"?: string,"last_error"?: string | null,"last_synced_at"?: string | null,"needs_reconnect"?: boolean,"patient_id": string,"provider": Database["public"]['Enums']["wearable_provider"],"refresh_token_encrypted": string,"scope"?: string,"synced_through"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "access_token_encrypted"?: string,"connected_at"?: string,"connected_by"?: string,"created_at"?: string,"expires_at"?: string,"id"?: string,"last_error"?: string | null,"last_synced_at"?: string | null,"needs_reconnect"?: boolean,"patient_id"?: string,"provider"?: Database["public"]['Enums']["wearable_provider"],"refresh_token_encrypted"?: string,"scope"?: string,"synced_through"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wearable_connections_connected_by_fkey"
      columns: ["connected_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wearable_connections_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"wearable_readings": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"device": string | null,"entered_by": string | null,"id": string,"measured_on": string,"metric": Database["public"]['Enums']["wearable_metric"],"patient_id": string,"source": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"device"?: string | null,"entered_by"?: string | null,"id"?: string,"measured_on": string,"metric": Database["public"]['Enums']["wearable_metric"],"patient_id": string,"source"?: string,"value": number
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"device"?: string | null,"entered_by"?: string | null,"id"?: string,"measured_on"?: string,"metric"?: Database["public"]['Enums']["wearable_metric"],"patient_id"?: string,"source"?: string,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "wearable_readings_entered_by_fkey"
      columns: ["entered_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wearable_readings_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patient_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"webhook_events": {
                  Row: {
                    "created_at": string,"error": string | null,"event_type": string,"external_event_id": string,"id": string,"payload": NonNullable<Json>,"processed_at": string | null,"received_at": string,"source": Database["public"]['Enums']["webhook_source"],"status": Database["public"]['Enums']["webhook_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"event_type": string,"external_event_id": string,"id"?: string,"payload": NonNullable<Json>,"processed_at"?: string | null,"received_at"?: string,"source": Database["public"]['Enums']["webhook_source"],"status"?: Database["public"]['Enums']["webhook_status"]
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"event_type"?: string,"external_event_id"?: string,"id"?: string,"payload"?: NonNullable<Json>,"processed_at"?: string | null,"received_at"?: string,"source"?: Database["public"]['Enums']["webhook_source"],"status"?: Database["public"]['Enums']["webhook_status"]
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "_date_of_birth"?: string,"_full_name"?: string,"_token_hash": string,"_user_id": string }; Returns: Database["public"]['Enums']["invitation_kind"]
                           },
"activity_log":
{ Args: { "_before"?: number,"_limit"?: number }; Returns: {
              "action": string,"actor_name": string,"actor_role": Database["public"]['Enums']["app_role"],"created_at": string,"entity": string,"id": number,"patient_name": string,"patient_ref": string
            }[]
                           },
"add_chat_members":
{ Args: { "_channel": string,"_people": (string)[] }; Returns: undefined
                           },
"appointments_missing_bloods":
{ Args: Record<PropertyKey, never>; Returns: {
              "appointment_id": string,"patient_id": string,"patient_name": string,"starts_at": string
            }[]
                           },
"attach_pharmacy_copy":
{ Args: { "_document": string,"_id": string }; Returns: undefined
                           },
"auth_throttle_hit":
{ Args: { "_keys": (string)[],"_limits": (number)[],"_window_seconds": number }; Returns: boolean
                           },
"begin_late_fee":
{ Args: { "_change": string }; Returns: string
                           },
"book_appointment":
{ Args: { "_location"?: string,"_patient": string,"_staff": string,"_starts_at": string,"_type": string }; Returns: string
                           },
"book_online":
{ Args: { "_date_of_birth": string,"_email": string,"_first_name": string,"_last_name": string,"_location": string,"_phone": string,"_staff": string,"_starts_at": string,"_type": string }; Returns: {
              "appointment_id": string,"patient_id": string
            }[]
                           },
"can_send_to_signaturerx":
{ Args: { "_request": string }; Returns: boolean
                           },
"cancel_appointment":
{ Args: { "_appointment": string }; Returns: undefined
                           },
"cancel_lab_order":
{ Args: { "_order": string }; Returns: undefined
                           },
"cancel_repeat_request":
{ Args: { "_request": string }; Returns: undefined
                           },
"check_feedback_quote":
{ Args: { "_checked": boolean,"_feedback": string }; Returns: undefined
                           },
"check_identity":
{ Args: { "_patient": string }; Returns: undefined
                           },
"claim_ghl_mirror_run":
{ Args: { "_gap_seconds": number }; Returns: boolean
                           },
"clear_entered_lab_details":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"clinic_diary":
{ Args: { "_from": string,"_to": string }; Returns: {
              "booked_online": boolean,"can_open": boolean,"clinic_ref": string,"clinician_id": string,"duration_min": number,"id": string,"location_id": string,"new_patient": boolean,"patient_id": string,"patient_name": string,"source": Database["public"]['Enums']["appt_source"],"starts_at": string,"status": Database["public"]['Enums']["appt_status"],"type": string
            }[]
                           },
"clinician_busy":
{ Args: { "_from": string,"_staff": string,"_to": string }; Returns: {
              "ends_at": string,"starts_at": string
            }[]
                           },
"close_question":
{ Args: { "_question": string }; Returns: undefined
                           },
"close_signaturerx_send":
{ Args: { "_id": string,"_reason": string }; Returns: undefined
                           },
"close_unpaid_order":
{ Args: { "_note": string,"_order": string }; Returns: undefined
                           },
"confirm_signaturerx_send":
{ Args: { "_id": string,"_srx_id": string }; Returns: undefined
                           },
"create_chat_channel":
{ Args: { "_members": (string)[],"_name": string,"_private": boolean,"_topic": string }; Returns: string
                           },
"create_invitation":
{ Args: { "_can_act"?: boolean,"_confirm_email_mismatch"?: boolean,"_email": string,"_full_name"?: string,"_inviter": string,"_job_title"?: string,"_kind": Database["public"]['Enums']["invitation_kind"],"_new_patient"?: Json,"_patient_id"?: string,"_relationship"?: Database["public"]['Enums']["guardian_relationship"],"_role"?: Database["public"]['Enums']["app_role"],"_token_hash": string }; Returns: string
                           },
"create_lab_order":
{ Args: { "_appointment": string,"_clinical_notes": string,"_panel": string,"_patient": string,"_route": Database["public"]['Enums']["order_route"],"_sample_date": string }; Returns: string
                           },
"create_pharmacy_prescription":
{ Args: { "_items": Json,"_pharmacy": string,"_request": string }; Returns: string
                           },
"decide_repeat_request":
{ Args: { "_note": string,"_request": string,"_status": Database["public"]['Enums']["request_status"] }; Returns: undefined
                           },
"disconnect_wearable":
{ Args: { "_patient": string,"_provider": Database["public"]['Enums']["wearable_provider"] }; Returns: undefined
                           },
"dismiss_unmatched_contact":
{ Args: { "_contact": string }; Returns: undefined
                           },
"drop_unconsented_wearable_connections":
{ Args: Record<PropertyKey, never>; Returns: {
              "access_token_encrypted": string,"patient_id": string,"provider": Database["public"]['Enums']["wearable_provider"],"refresh_token_encrypted": string
            }[]
                           },
"due_appointment_reminders":
{ Args: Record<PropertyKey, never>; Returns: {
              "appointment_id": string,"kind": string,"patient_id": string,"starts_at": string
            }[]
                           },
"due_feedback_reminders":
{ Args: Record<PropertyKey, never>; Returns: {
              "feedback_id": string,"patient_id": string
            }[]
                           },
"edit_chat_message":
{ Args: { "_body": string,"_message": string }; Returns: undefined
                           },
"enter_report":
{ Args: { "_document_id"?: string,"_import_id"?: string,"_items": Json,"_lab_name"?: string,"_patient": string,"_sample_date": string }; Returns: string
                           },
"fail_signaturerx_send":
{ Args: { "_id": string,"_reason": string }; Returns: undefined
                           },
"find_patient_for_lab":
{ Args: { "_dob": string,"_email": string }; Returns: string
                           },
"finish_lab_purge":
{ Args: { "_days": number,"_import_ids": (string)[] }; Returns: number
                           },
"finish_late_fee":
{ Args: { "_by": string,"_change": string,"_intent": string }; Returns: undefined
                           },
"finish_pharmacy_prescription":
{ Args: { "_id": string,"_sent": boolean }; Returns: undefined
                           },
"finish_signaturerx_send":
{ Args: { "_detailed": string,"_id": string,"_srx_id": string,"_status": string }; Returns: undefined
                           },
"get_bookable_clinicians":
{ Args: { "_patient": string }; Returns: {
              "clinical_role": Database["public"]['Enums']["staff_role"],"full_name": string,"profile_id": string,"staff_id": string
            }[]
                           },
"get_invitable_patients":
{ Args: Record<PropertyKey, never>; Returns: {
              "clinic_ref": string,"first_name": string,"has_account": boolean,"id": string,"last_name": string
            }[]
                           },
"get_invitation":
{ Args: { "_token_hash": string }; Returns: {
              "account_exists": boolean,"email": string,"expires_at": string,"full_name": string,"inviter_name": string,"job_title": string,"kind": Database["public"]['Enums']["invitation_kind"],"role": Database["public"]['Enums']["app_role"],"status": string
            }[]
                           },
"get_my_patient_record":
{ Args: Record<PropertyKey, never>; Returns: {
              "can_act": boolean,"clinic_ref": string,"contact_email": string,"contact_phone": string,"country": string,"date_of_birth": string,"first_name": string,"id": string,"is_self": boolean,"last_name": string,"primary_clinician_id": string,"sex": string
            }[]
                           },
"get_staff_directory":
{ Args: Record<PropertyKey, never>; Returns: {
              "avatar_path": string,"clinical_role": Database["public"]['Enums']["staff_role"],"full_name": string,"job_title": string,"profile_id": string,"staff_id": string
            }[]
                           },
"ghl_sync_times":
{ Args: { "_contacts": (string)[] }; Returns: {
              "backfill": Json,"complete": boolean,"ghl_contact_id": string,"synced_at": string
            }[]
                           },
"ghl_synced_at":
{ Args: { "_contact": string }; Returns: string
                           },
"has_my_signaturerx_code":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"join_chat_channel":
{ Args: { "_channel": string }; Returns: undefined
                           },
"known_ghl_messages":
{ Args: { "_ids": (string)[] }; Returns: string[]
                           },
"lab_order_notes":
{ Args: { "_order": string }; Returns: string
                           },
"lapse_unpaid_lab_orders":
{ Args: Record<PropertyKey, never>; Returns: {
              "for_patient": string,"order_id": string
            }[]
                           },
"leave_chat_channel":
{ Args: { "_channel": string }; Returns: undefined
                           },
"link_unmatched_contact":
{ Args: { "_contact": string,"_patient": string }; Returns: undefined
                           },
"log_feedback_export":
{ Args: { "_rows": number,"_set": string }; Returns: undefined
                           },
"log_identity_view":
{ Args: { "_patient": string }; Returns: undefined
                           },
"log_record_view":
{ Args: { "_entity": string,"_entity_id"?: string,"_patient": string }; Returns: undefined
                           },
"mark_appointment_no_show":
{ Args: { "_appointment": string }; Returns: undefined
                           },
"mark_chat_read":
{ Args: { "_channel": string }; Returns: undefined
                           },
"mark_google_revocation":
{ Args: { "_id": string,"_revoked": boolean }; Returns: undefined
                           },
"mark_lab_order_chased":
{ Args: { "_order": string,"_reminder": number }; Returns: boolean
                           },
"mark_lab_order_paid":
{ Args: { "_amount": number,"_order": string,"_payment_intent": string,"_session": string }; Returns: boolean
                           },
"mark_online_check_reminded":
{ Args: { "_patients": (string)[] }; Returns: undefined
                           },
"mark_patient_messages_read":
{ Args: { "_patient": string }; Returns: undefined
                           },
"mark_repeat_request_paid":
{ Args: { "_amount": number,"_payment_intent": string,"_request": string,"_session": string }; Returns: boolean
                           },
"mark_run_out_reminded":
{ Args: { "_medication": string,"_run_out": string }; Returns: undefined
                           },
"match_import_to_patient":
{ Args: { "_import": string,"_new_path": string,"_patient": string }; Returns: undefined
                           },
"move_appointment":
{ Args: { "_appointment": string,"_location"?: string,"_staff": string,"_starts_at": string }; Returns: undefined
                           },
"my_chat_conversations":
{ Args: Record<PropertyKey, never>; Returns: {
              "channel_id": string,"is_private": boolean,"kind": string,"last_message_at": string,"name": string,"people": string,"topic": string,"unread": number
            }[]
                           },
"my_registration":
{ Args: { "_patient"?: string }; Returns: {
              "address_line1": string,"address_line2": string,"city": string,"country": string,"date_of_birth": string,"email": string,"first_name": string,"gender": string,"is_own": boolean,"last_name": string,"may_complete": boolean,"needed": boolean,"patient_id": string,"phone": string,"postcode": string,"sex": string
            }[]
                           },
"online_booking_clinicians":
{ Args: Record<PropertyKey, never>; Returns: {
              "full_name": string,"job_title": string,"profile_id": string,"staff_id": string
            }[]
                           },
"online_busy":
{ Args: { "_from": string,"_staff": string,"_to": string }; Returns: {
              "ends_at": string,"starts_at": string
            }[]
                           },
"open_direct_message":
{ Args: { "_people": (string)[] }; Returns: string
                           },
"order_follow_ups":
{ Args: Record<PropertyKey, never>; Returns: {
              "lapsed_at": string,"next_appointment": string,"order_id": string,"order_ref": string,"patient_id": string,"patient_name": string
            }[]
                           },
"patient_message_inbox":
{ Args: Record<PropertyKey, never>; Returns: {
              "clinic_ref": string,"last_at": string,"last_channel": string,"last_direction": string,"patient_id": string,"patient_name": string,"preview": string,"unread": number
            }[]
                           },
"possible_duplicates":
{ Args: { "_patient": string }; Returns: {
              "clinic_ref": string,"patient_id": string,"reason": string
            }[]
                           },
"post_chat_message":
{ Args: { "_body": string,"_channel": string,"_files": Json,"_mentions": (string)[],"_parent": string }; Returns: string
                           },
"queue_feedback":
{ Args: Record<PropertyKey, never>; Returns: {
              "feedback_id": string,"patient_id": string
            }[]
                           },
"receive_lab_file":
{ Args: { "_dob": string,"_email": string,"_external_id": string,"_name": string,"_patient": string,"_provider": string,"_sample_date": string,"_storage_path": string,"_test_name": string,"_title": string }; Returns: {
              "import_id": string,"is_new": boolean
            }[]
                           },
"record_feedback_follow_up":
{ Args: { "_feedback": string,"_note": string }; Returns: undefined
                           },
"record_lab_order_refund":
{ Args: { "_amount": number,"_by": string,"_order": string,"_refund": string }; Returns: boolean
                           },
"record_my_opens":
{ Args: { "_entity": string,"_ids": (string)[] }; Returns: undefined
                           },
"record_order_follow_up":
{ Args: { "_note": string,"_order": string }; Returns: undefined
                           },
"record_part_refund":
{ Args: { "_amount": number,"_by": string,"_order": string,"_reason": string,"_refund": string,"_request": string }; Returns: boolean
                           },
"record_patient_card":
{ Args: { "_brand": string,"_by": string,"_consent": string,"_customer": string,"_exp_month": number,"_exp_year": number,"_last4": string,"_method": string,"_patient": string,"_session": string }; Returns: boolean
                           },
"record_repeat_request_refund":
{ Args: { "_amount": number,"_by": string,"_refund": string,"_request": string }; Returns: boolean
                           },
"record_sample_taken":
{ Args: { "_order": string }; Returns: undefined
                           },
"record_wearable_sync":
{ Args: { "_connection": string,"_error": string,"_needs_reconnect": boolean,"_through": string }; Returns: undefined
                           },
"recording_failed":
{ Args: { "_error": string,"_recording": string }; Returns: undefined
                           },
"recording_sent":
{ Args: { "_job": string,"_recording": string }; Returns: undefined
                           },
"recording_transcribed":
{ Args: { "_body": string,"_recording": string,"_title": string }; Returns: string
                           },
"refresh_signaturerx_prescription":
{ Args: { "_detailed": string,"_id": string,"_status": string }; Returns: undefined
                           },
"register_import":
{ Args: { "_document_id": string }; Returns: string
                           },
"registration_needed":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"reject_lab_file":
{ Args: { "_import": string,"_reason": string }; Returns: undefined
                           },
"release_report":
{ Args: { "_action_note"?: string,"_comment"?: string,"_outcome"?: string,"_report": string }; Returns: undefined
                           },
"remove_chat_message":
{ Args: { "_message": string }; Returns: undefined
                           },
"remove_google_calendar_connection":
{ Args: { "_user": string }; Returns: undefined
                           },
"remove_my_card":
{ Args: { "_patient": string }; Returns: string
                           },
"reorder_course":
{ Args: { "_course": string,"_order": Json }; Returns: undefined
                           },
"reply_to_question":
{ Args: { "_body": string,"_question": string }; Returns: boolean
                           },
"request_repeat":
{ Args: { "_has_future_appointment": boolean,"_has_side_effects": boolean,"_items": Json,"_note": string,"_patient": string,"_side_effects": string,"_still_losing_weight": boolean,"_wants_appointment": boolean,"_weight_lost_last_month": string }; Returns: string
                           },
"resend_invitation":
{ Args: { "_invitation": string,"_inviter": string,"_token_hash": string }; Returns: string
                           },
"restore_dismissed_contact":
{ Args: { "_contact": string }; Returns: undefined
                           },
"revoke_invitation":
{ Args: { "_invitation": string,"_inviter": string }; Returns: undefined
                           },
"save_ghl_backfill":
{ Args: { "_backfill": Json,"_complete": boolean,"_contact": string }; Returns: undefined
                           },
"save_google_calendar_connection":
{ Args: { "_google_email": string,"_refresh_token_encrypted": string,"_scope": string,"_user": string }; Returns: undefined
                           },
"save_wearable_connection":
{ Args: { "_access_encrypted": string,"_by": string,"_expires_at": string,"_patient": string,"_provider": Database["public"]['Enums']["wearable_provider"],"_refresh_encrypted": string,"_scope": string }; Returns: string
                           },
"set_appointment_bloods":
{ Args: { "_appointment": string,"_needed": boolean }; Returns: undefined
                           },
"set_appointment_calendar_event":
{ Args: { "_appointment": string,"_event": string }; Returns: undefined
                           },
"set_my_signaturerx_code":
{ Args: { "_code": string }; Returns: undefined
                           },
"set_patient_ghl_contact":
{ Args: { "_contact": string,"_patient": string }; Returns: undefined
                           },
"share_letter":
{ Args: { "_confirmed"?: boolean,"_letter": string,"_path": string }; Returns: string
                           },
"sign_clinical_note":
{ Args: { "_note": string }; Returns: undefined
                           },
"sign_letter":
{ Args: { "_letter": string }; Returns: undefined
                           },
"sign_report":
{ Args: { "_action_note"?: string,"_outcome": string,"_report": string }; Returns: undefined
                           },
"stale_lab_files":
{ Args: { "_days": number }; Returns: {
              "import_id": string,"storage_path": string
            }[]
                           },
"start_signaturerx_send":
{ Args: { "_action": string,"_by": string,"_request": string }; Returns: string
                           },
"store_ghl_messages":
{ Args: { "_contact": string,"_messages": Json }; Returns: number
                           },
"submit_feedback":
{ Args: { "_could_improve": string,"_feedback": string,"_may_quote": boolean,"_score": number,"_wants_contact": boolean,"_went_well": string }; Returns: string
                           },
"submit_registration":
{ Args: { "_d": Json }; Returns: string
                           },
"toggle_chat_reaction":
{ Args: { "_message": string,"_reaction": string }; Returns: undefined
                           },
"unchecked_online_patients":
{ Args: Record<PropertyKey, never>; Returns: {
              "for_patient": string
            }[]
                           },
"undo_appointment_no_show":
{ Args: { "_appointment": string }; Returns: undefined
                           },
"unlink_patient_contact":
{ Args: { "_patient": string }; Returns: undefined
                           },
"unmatch_lab_file":
{ Args: { "_import": string,"_new_path": string }; Returns: undefined
                           },
"unpaid_orders_to_chase":
{ Args: Record<PropertyKey, never>; Returns: {
              "for_patient": string,"order_id": string,"reminder": number
            }[]
                           },
"update_chat_channel":
{ Args: { "_archive": boolean,"_channel": string,"_topic": string }; Returns: undefined
                           },
"update_wearable_tokens":
{ Args: { "_access_encrypted": string,"_connection": string,"_expires_at": string,"_refresh_encrypted": string }; Returns: undefined
                           },
"upsert_wearable_readings":
{ Args: { "_patient": string,"_provider": Database["public"]['Enums']["wearable_provider"],"_rows": Json }; Returns: number
                           },
"verify_invitation_identity":
{ Args: { "_date_of_birth"?: string,"_token_hash": string }; Returns: string
                           },
"waive_late_fee":
{ Args: { "_change": string,"_note": string }; Returns: undefined
                           },
"wearable_connections_due":
{ Args: { "_limit": number }; Returns: {
              "access_token_encrypted": string,"expires_at": string,"id": string,"patient_id": string,"provider": Database["public"]['Enums']["wearable_provider"],"refresh_token_encrypted": string,"synced_through": string
            }[]
                           }
          }
          Enums: {
            "account_status": "invited"|"active"|"suspended","app_role": "patient"|"doctor"|"pa"|"health_coach"|"admin"|"nurse","appt_source": "ghl"|"semble"|"clinic_hub","appt_status": "booked"|"confirmed"|"cancelled"|"completed"|"no_show","care_relationship": "primary_doctor"|"doctor"|"pa"|"health_coach"|"nurse","consent_type": "care"|"partner_labs"|"research"|"wearables","diagnosis_status": "active"|"monitoring"|"treating"|"under_investigation"|"resolved","doc_kind": "letter"|"lab_report"|"patient_upload"|"referral"|"other","document_source": "patient_upload"|"email"|"tdl"|"semble"|"staff_upload"|"lab_feed","form_kind": "feedback"|"repeat_request"|"question"|"registration","guardian_relationship": "parent"|"carer"|"power_of_attorney","import_confidence": "high"|"medium"|"low","import_decision": "pending"|"confirmed"|"rejected","import_status": "needs_match"|"matched"|"confirmed"|"rejected","invitation_kind": "patient"|"guardian"|"team","letter_status": "draft"|"signed","location_kind": "clinic"|"video","med_kind": "prescription"|"supplement","med_status": "active"|"paused"|"stopped","note_source": "typed"|"recording","note_status": "draft"|"signed","notification_channel": "email"|"whatsapp"|"sms"|"portal","notification_topic": "results"|"payments"|"appointments"|"messages","order_route": "tdl_site"|"tdl_kit","order_status": "sent_to_patient"|"paid"|"sample_taken"|"results_in"|"reviewed"|"cancelled","question_status": "awaiting_reply"|"answered"|"closed","question_urgency": "routine"|"important","recording_status": "uploading"|"transcribing"|"transcribed"|"failed","report_status": "awaiting_review"|"reviewed"|"released","request_status": "requested"|"approved"|"sent_to_pharmacy"|"declined","result_flag": "normal"|"borderline"|"low"|"high"|"critical","results_channel": "api"|"email"|"upload","safeguarding_severity": "low"|"moderate"|"high","staff_role": "doctor"|"pa"|"health_coach"|"admin"|"nurse","sync_direction": "in"|"out","sync_status": "ok"|"failed"|"retrying","sync_system": "ghl"|"semble"|"stripe"|"tdl"|"fathom","wearable_metric": "sleep_minutes"|"sleep_score"|"readiness_score"|"resting_heart_rate"|"hrv_ms"|"steps"|"active_minutes"|"weight_kg"|"body_fat_percent"|"vo2_max"|"spo2_percent"|"temperature_deviation_c","wearable_provider": "oura"|"whoop","webhook_source": "stripe"|"tdl"|"ghl"|"semble"|"fathom"|"lab_feed","webhook_status": "received"|"processed"|"failed"|"ignored"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "account_status": ["invited", "active", "suspended"],"app_role": ["patient", "doctor", "pa", "health_coach", "admin", "nurse"],"appt_source": ["ghl", "semble", "clinic_hub"],"appt_status": ["booked", "confirmed", "cancelled", "completed", "no_show"],"care_relationship": ["primary_doctor", "doctor", "pa", "health_coach", "nurse"],"consent_type": ["care", "partner_labs", "research", "wearables"],"diagnosis_status": ["active", "monitoring", "treating", "under_investigation", "resolved"],"doc_kind": ["letter", "lab_report", "patient_upload", "referral", "other"],"document_source": ["patient_upload", "email", "tdl", "semble", "staff_upload", "lab_feed"],"form_kind": ["feedback", "repeat_request", "question", "registration"],"guardian_relationship": ["parent", "carer", "power_of_attorney"],"import_confidence": ["high", "medium", "low"],"import_decision": ["pending", "confirmed", "rejected"],"import_status": ["needs_match", "matched", "confirmed", "rejected"],"invitation_kind": ["patient", "guardian", "team"],"letter_status": ["draft", "signed"],"location_kind": ["clinic", "video"],"med_kind": ["prescription", "supplement"],"med_status": ["active", "paused", "stopped"],"note_source": ["typed", "recording"],"note_status": ["draft", "signed"],"notification_channel": ["email", "whatsapp", "sms", "portal"],"notification_topic": ["results", "payments", "appointments", "messages"],"order_route": ["tdl_site", "tdl_kit"],"order_status": ["sent_to_patient", "paid", "sample_taken", "results_in", "reviewed", "cancelled"],"question_status": ["awaiting_reply", "answered", "closed"],"question_urgency": ["routine", "important"],"recording_status": ["uploading", "transcribing", "transcribed", "failed"],"report_status": ["awaiting_review", "reviewed", "released"],"request_status": ["requested", "approved", "sent_to_pharmacy", "declined"],"result_flag": ["normal", "borderline", "low", "high", "critical"],"results_channel": ["api", "email", "upload"],"safeguarding_severity": ["low", "moderate", "high"],"staff_role": ["doctor", "pa", "health_coach", "admin", "nurse"],"sync_direction": ["in", "out"],"sync_status": ["ok", "failed", "retrying"],"sync_system": ["ghl", "semble", "stripe", "tdl", "fathom"],"wearable_metric": ["sleep_minutes", "sleep_score", "readiness_score", "resting_heart_rate", "hrv_ms", "steps", "active_minutes", "weight_kg", "body_fat_percent", "vo2_max", "spo2_percent", "temperature_deviation_c"],"wearable_provider": ["oura", "whoop"],"webhook_source": ["stripe", "tdl", "ghl", "semble", "fathom", "lab_feed"],"webhook_status": ["received", "processed", "failed", "ignored"]
          }
        }
} as const
