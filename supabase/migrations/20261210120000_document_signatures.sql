-- Electronic signature of documents, in place of DocuSign (agreed 19 November 2026, built 4 December).
--
--   A doctor, nurse or PA asks the patient to sign a PDF already on their record; the document is
--   shared with them if it was not. The patient, or a guardian who can act for them, reads it and signs
--   by typing their full name and confirming. Each request keeps the SHA-256 fingerprint of the file as
--   it was asked for, who signed, as whom and when; a signature record (a PDF) is added to their
--   documents. A request can be withdrawn before it is signed. Nothing is deleted.

create table public.document_signatures (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id) on delete restrict,
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  requested_by uuid not null references public.staff_profiles (id) on delete restrict,
  requested_at timestamptz not null default now(),
  document_sha256 text not null check (document_sha256 ~ '^[0-9a-f]{64}$'),
  signed_at timestamptz,
  signed_by uuid references public.profiles (id) on delete restrict,
  signer_name text check (char_length(btrim(signer_name)) between 2 and 200),
  signer_role text check (signer_role in ('patient', 'guardian')),
  certificate_document_id uuid references public.documents (id) on delete restrict,
  withdrawn_at timestamptz,
  constraint document_signatures_signed_fields check ((signed_at is null) = (signed_by is null and signer_name is null and signer_role is null)),
  constraint document_signatures_one_end check (signed_at is null or withdrawn_at is null)
);
comment on table public.document_signatures is 'A request for a patient to sign a document, and their signature: who, as whom, when, and the file''s fingerprint.';
comment on column public.document_signatures.document_sha256 is 'The SHA-256 of the file when the signature was asked for, so the signed version can be proved.';
create unique index document_signatures_one_open on public.document_signatures (document_id) where signed_at is null and withdrawn_at is null;
create index document_signatures_patient_idx on public.document_signatures (patient_id);
create index document_signatures_requested_by_idx on public.document_signatures (requested_by);
create index document_signatures_signed_by_idx on public.document_signatures (signed_by);
create index document_signatures_certificate_idx on public.document_signatures (certificate_document_id);

create trigger document_signatures_write_audit_log after insert or update or delete on public.document_signatures
  for each row execute function private.write_audit_log();

alter table public.document_signatures enable row level security;
alter table public.document_signatures force row level security;
revoke all on table public.document_signatures from public, anon, authenticated, service_role;
grant select on public.document_signatures to authenticated;
grant select on public.document_signatures to service_role;

create policy "Staff who can open the record, and the patient and their guardians, read signature requests" on public.document_signatures
  for select to authenticated
  using (private.in_scope(patient_id) or patient_id in (select private.my_patient_ids()));

-- Asking: a doctor, nurse or PA, for a PDF on a record they can open. The document is shared.
create function private.request_signature(_document uuid, _sha256 text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  staff uuid := private.my_staff_id();
  d public.documents;
  new_id uuid;
begin
  if staff is null or not ((select private.has_role('doctor')) or (select private.has_role('nurse')) or (select private.has_role('pa'))) then
    raise exception 'Only doctors, nurses and PAs ask for a signature.' using errcode = '42501';
  end if;
  select * into d from public.documents where id = _document;
  if not found or d.patient_id is null or not private.in_scope(d.patient_id)
    or not exists (select 1 from public.patient_profiles p where p.id = d.patient_id and p.archived_at is null) then
    raise exception 'You cannot open this document.' using errcode = '42501';
  end if;
  if d.archived_at is not null or d.file_removed_at is not null or lower(d.storage_path) not like '%.pdf'
    or d.kind not in ('letter', 'referral', 'other') then
    raise exception 'Only a letter, referral or other PDF on the record can be signed.' using errcode = '22023';
  end if;
  if _sha256 is null or _sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'The file could not be read.' using errcode = '22023';
  end if;
  if exists (select 1 from public.document_signatures s where s.document_id = _document and s.signed_at is null and s.withdrawn_at is null) then
    raise exception 'A signature has already been asked for on this document.' using errcode = '23505';
  end if;
  update public.documents set shared_with_patient = true, shared_at = coalesce(shared_at, now())
  where id = _document and not shared_with_patient;
  insert into public.document_signatures (document_id, patient_id, requested_by, document_sha256)
  values (_document, d.patient_id, staff, _sha256)
  returning id into new_id;
  return new_id;
end;
$$;
create function public.request_signature(_document uuid, _sha256 text)
returns uuid language sql security invoker set search_path = ''
as $$ select private.request_signature(_document, _sha256); $$;

-- Signing: the patient, or a guardian who can act for them, once, before it is withdrawn.
create function private.sign_document(_request uuid, _name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  s public.document_signatures;
begin
  select * into s from public.document_signatures where id = _request for update;
  if me is null or not found or not private.can_act_for(s.patient_id) then
    raise exception 'You cannot sign this document.' using errcode = '42501';
  end if;
  if s.signed_at is not null then
    raise exception 'This document is already signed.' using errcode = '23505';
  end if;
  if s.withdrawn_at is not null then
    raise exception 'The clinic withdrew this request.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.documents d
    where d.id = s.document_id and d.archived_at is null and d.file_removed_at is null and d.shared_with_patient
  ) then
    raise exception 'This document is no longer available. Please contact the clinic.' using errcode = '22023';
  end if;
  if _name is null or char_length(btrim(_name)) not between 2 and 200 then
    raise exception 'Type your full name to sign.' using errcode = '22023';
  end if;
  update public.document_signatures
  set signed_at = now(), signed_by = me, signer_name = btrim(_name),
      signer_role = case when private.is_own_patient(s.patient_id) then 'patient' else 'guardian' end
  where id = _request;
end;
$$;
create function public.sign_document(_request uuid, _name text)
returns void language sql security invoker set search_path = ''
as $$ select private.sign_document(_request, _name); $$;

-- Withdrawing: staff who can open the record, before it is signed.
create function private.withdraw_signature(_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.document_signatures;
begin
  select * into s from public.document_signatures where id = _request for update;
  if not found or private.my_staff_id() is null or not private.in_scope(s.patient_id)
    or not ((select private.has_role('doctor')) or (select private.has_role('nurse')) or (select private.has_role('pa'))) then
    raise exception 'You cannot withdraw this request.' using errcode = '42501';
  end if;
  if s.signed_at is not null then
    raise exception 'It is already signed.' using errcode = '22023';
  end if;
  update public.document_signatures set withdrawn_at = now() where id = _request and withdrawn_at is null;
end;
$$;
create function public.withdraw_signature(_request uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.withdraw_signature(_request); $$;

-- Filing the signature record: by the person who signed, once, with a PDF the server uploaded into the
-- patient's folder. Written in their name, so the audit log shows who it was.
create function private.file_signature_record(_request uuid, _path text, _title text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  s public.document_signatures;
  new_id uuid;
begin
  select * into s from public.document_signatures where id = _request for update;
  if me is null or not found or s.signed_by is distinct from me or s.certificate_document_id is not null then
    raise exception 'You cannot file this signature record.' using errcode = '42501';
  end if;
  if _path is null or split_part(_path, '/', 1) <> s.patient_id::text or _path !~ '\.pdf$' or char_length(_path) > 200 then
    raise exception 'That is not a file in the patient''s folder.' using errcode = '22023';
  end if;
  insert into public.documents (patient_id, kind, title, storage_path, uploaded_by, shared_with_patient, shared_at)
  values (s.patient_id, 'other', left(coalesce(nullif(btrim(_title), ''), 'Signature record'), 200), _path, me, true, now())
  returning id into new_id;
  update public.document_signatures set certificate_document_id = new_id where id = _request;
  return new_id;
end;
$$;
create function public.file_signature_record(_request uuid, _path text, _title text)
returns uuid language sql security invoker set search_path = ''
as $$ select private.file_signature_record(_request, _path, _title); $$;

revoke all on function private.file_signature_record(uuid, text, text), public.file_signature_record(uuid, text, text) from public, anon, authenticated;
grant execute on function private.file_signature_record(uuid, text, text), public.file_signature_record(uuid, text, text) to authenticated;

revoke all on function
  private.request_signature(uuid, text), public.request_signature(uuid, text),
  private.sign_document(uuid, text), public.sign_document(uuid, text),
  private.withdraw_signature(uuid), public.withdraw_signature(uuid)
  from public, anon, authenticated;
grant execute on function
  private.request_signature(uuid, text), public.request_signature(uuid, text),
  private.sign_document(uuid, text), public.sign_document(uuid, text),
  private.withdraw_signature(uuid), public.withdraw_signature(uuid)
  to authenticated;
