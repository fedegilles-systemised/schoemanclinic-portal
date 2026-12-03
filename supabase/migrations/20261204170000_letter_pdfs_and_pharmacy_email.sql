-- Signed letters shared with the patient as PDFs, and private prescriptions emailed to pharmacies that
-- do not use SignatureRx, as a PDF with the doctor's signature (clinic, 3 December 2026).

-- A signature is always the one file of its owner. Any other path could point the server, which reads
-- signatures with its own key, at someone else's file (S-310).
alter table public.staff_profiles drop constraint staff_profiles_signature_is_own;
update public.staff_profiles set signature_path = null where signature_path is not null and signature_path <> user_id::text || '/signature';
alter table public.staff_profiles add constraint staff_profiles_signature_is_own
  check (signature_path is null or signature_path = user_id::text || '/signature');

-- 1. A letter's PDF among the patient's documents ------------------------------------------------------

alter table public.documents add column letter_id uuid references public.letters (id) on delete restrict;
comment on column public.documents.letter_id is 'The signed letter this file was made from, if any.';
create unique index documents_one_per_letter on public.documents (letter_id) where letter_id is not null and archived_at is null;
drop trigger documents_reject_client_changes on public.documents;
create trigger documents_reject_client_changes before update on public.documents
  for each row execute function private.reject_client_changes('id', 'patient_id', 'kind', 'storage_path', 'uploaded_by', 'letter_id');

-- A letter that writes about test results is never shown to the patient while a report of theirs is
-- unreleased: it could tell them what a doctor has not yet released. Nor is any other letter shared
-- again from the documents while one waits; share_letter asks a doctor to confirm the first time.
create function private.has_unreleased_report(_patient uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.lab_reports r where r.patient_id = _patient and r.status <> 'released'); $$;

create function private.letter_document_gate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.letters;
begin
  if new.letter_id is null then
    return new;
  end if;
  select * into l from public.letters where id = new.letter_id;
  if not found or l.status <> 'signed' or l.patient_id is distinct from new.patient_id or new.kind <> 'letter' then
    raise exception 'Only a signed letter of this patient can be filed this way.' using errcode = '22023';
  end if;
  if not new.shared_with_patient or new.archived_at is not null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.shared_with_patient and old.archived_at is null then
    return new;
  end if;
  if private.has_unreleased_report(l.patient_id) then
    if btrim(coalesce(l.content ->> 'blood_results', '') || coalesce(l.content ->> 'explanations', '') || coalesce(l.content ->> 'test_results', '')) <> '' then
      raise exception 'This letter writes about results, and a report for this patient is not released yet. Release it first.' using errcode = '22023';
    end if;
    if tg_op = 'UPDATE' then
      raise exception 'A report for this patient is not released yet, so this letter cannot be shared again until it is.' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;
create trigger documents_letter_gate before insert or update on public.documents
  for each row execute function private.letter_document_gate();

-- The only way a letter's PDF is filed as such: signed-in people are not granted documents.letter_id.
create function private.share_letter(_letter uuid, _path text, _confirmed boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  l public.letters;
  new_id uuid;
begin
  select * into l from public.letters where id = _letter;
  if not found or not ((select private.has_role('doctor')) or (select private.has_role('pa'))) or not private.in_scope(l.patient_id) then
    raise exception 'Only a doctor or PA who can open this record can share a letter.' using errcode = '42501';
  end if;
  if l.status <> 'signed' then
    raise exception 'Only a signed letter of this patient can be filed this way.' using errcode = '22023';
  end if;
  if split_part(_path, '/', 1) is distinct from l.patient_id::text or not private.storage_object_is_mine(_path) then
    raise exception 'The file was not uploaded.' using errcode = '22023';
  end if;
  if private.has_unreleased_report(l.patient_id) and not (coalesce(_confirmed, false) and (select private.has_role('doctor'))) then
    raise exception 'A report for this patient is not released yet. A doctor can share this letter after confirming it says nothing about it.' using errcode = '22023';
  end if;
  insert into public.documents (patient_id, kind, title, storage_path, source, uploaded_by, shared_with_patient, shared_at, letter_id)
  values (l.patient_id, 'letter', l.title, _path, 'staff_upload', me, true, now(), l.id)
  returning id into new_id;
  return new_id;
end;
$$;

-- 2. Pharmacies the clinic emails -----------------------------------------------------------------------

create table public.pharmacies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 1 and 120),
  email text check (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' and char_length(email) <= 254),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
comment on table public.pharmacies is 'Pharmacies a prescription is emailed to. An admin keeps their addresses.';
create trigger pharmacies_write_audit_log after insert or update or delete on public.pharmacies
  for each row execute function private.write_audit_log();
insert into public.pharmacies (name) values ('Zen Pharmacy Hampstead'), ('Zen Pharmacy Baker Street'), ('Zen Pharmacy Kensington'), ('Specialist Pharmacy');

alter table public.pharmacies enable row level security;
alter table public.pharmacies force row level security;
revoke all on table public.pharmacies from public, anon, authenticated, service_role;
grant select on public.pharmacies to authenticated, service_role;
grant insert (name, email, active) on public.pharmacies to authenticated;
grant update (name, email, active) on public.pharmacies to authenticated;
create policy "Doctors, PAs and admins read pharmacies" on public.pharmacies
  for select to authenticated
  using ((select private.has_role('doctor')) or (select private.has_role('pa')) or (select private.has_role('admin')));
create policy "Admins add pharmacies" on public.pharmacies
  for insert to authenticated with check ((select private.has_role('admin')));
create policy "Admins change pharmacies" on public.pharmacies
  for update to authenticated using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

-- 3. Prescriptions sent by email --------------------------------------------------------------------------

create table public.pharmacy_prescriptions (
  id uuid primary key default gen_random_uuid(),
  repeat_request_id uuid not null references public.repeat_requests (id) on delete restrict,
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  pharmacy_id uuid not null references public.pharmacies (id) on delete restrict,
  pharmacy_name text not null,
  pharmacy_email text not null,
  prescriber_staff_id uuid not null references public.staff_profiles (id) on delete restrict,
  prescriber_name text not null,
  prescriber_gmc text not null,
  patient_name text not null,
  patient_dob date not null,
  patient_address text not null,
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 10),
  document_id uuid references public.documents (id) on delete restrict,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  failed_at timestamptz,
  constraint pharmacy_prescriptions_one_end check (sent_at is null or failed_at is null)
);
comment on table public.pharmacy_prescriptions is 'A private prescription emailed to a pharmacy, as it was written. Never changed apart from how the sending ended.';
create unique index pharmacy_prescriptions_one_live on public.pharmacy_prescriptions (repeat_request_id) where failed_at is null;
create index pharmacy_prescriptions_patient_idx on public.pharmacy_prescriptions (patient_id);
create index pharmacy_prescriptions_pharmacy_idx on public.pharmacy_prescriptions (pharmacy_id);
create index pharmacy_prescriptions_prescriber_idx on public.pharmacy_prescriptions (prescriber_staff_id);
create index pharmacy_prescriptions_document_idx on public.pharmacy_prescriptions (document_id);
create trigger pharmacy_prescriptions_write_audit_log after insert or update or delete on public.pharmacy_prescriptions
  for each row execute function private.write_audit_log();

alter table public.pharmacy_prescriptions enable row level security;
alter table public.pharmacy_prescriptions force row level security;
revoke all on table public.pharmacy_prescriptions from public, anon, authenticated, service_role;
grant select on public.pharmacy_prescriptions to authenticated, service_role;
create policy "Doctors, PAs and admins in scope read emailed prescriptions" on public.pharmacy_prescriptions
  for select to authenticated
  using (
    ((select private.has_role('doctor')) or (select private.has_role('pa')) or (select private.has_role('admin')))
    and private.in_scope(patient_id)
  );

-- The doctor writes the prescription. Who may is the same rule as for SignatureRx: a doctor on the
-- patient's care team today, with a GMC number and a signature on file.
create function private.create_pharmacy_prescription(_request uuid, _pharmacy uuid, _items jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  r public.repeat_requests;
  ph public.pharmacies;
  s public.staff_profiles;
  p public.patient_profiles;
  address text;
  new_id uuid;
begin
  select * into r from public.repeat_requests where id = _request for update;
  if not found or not private.staff_may_send_prescription(me, r.patient_id) then
    raise exception 'Only a doctor on this patient''s care team can send a prescription for them.' using errcode = '42501';
  end if;
  if r.status <> 'approved' or r.cancelled_at is not null then
    raise exception 'Only an approved request can be sent to a pharmacy.' using errcode = '22023';
  end if;
  if exists (select 1 from public.signaturerx_prescriptions x where x.repeat_request_id = _request and coalesce(x.status, '') <> 'failed') then
    raise exception 'This request has already gone to SignatureRx.' using errcode = '23505';
  end if;
  select * into ph from public.pharmacies where id = _pharmacy and active and email is not null;
  if not found then
    raise exception 'Choose a pharmacy with an email address.' using errcode = '22023';
  end if;
  select * into s from public.staff_profiles where user_id = me and active;
  if btrim(coalesce(s.gmc_number, '')) = '' then
    raise exception 'Your GMC number is missing. Ask an admin to add it under Team and settings.' using errcode = '22023';
  end if;
  if s.signature_path is null then
    raise exception 'Add your signature on your profile first.' using errcode = '22023';
  end if;
  select * into p from public.patient_profiles where id = r.patient_id;
  address := concat_ws(', ', nullif(btrim(p.address_line1), ''), nullif(btrim(p.address_line2), ''), nullif(btrim(p.city), ''), nullif(btrim(p.postcode), ''), nullif(btrim(p.country), ''));
  if nullif(btrim(p.address_line1), '') is null then
    raise exception 'A prescription needs the patient''s address. Add it to their record first.' using errcode = '22023';
  end if;
  if jsonb_typeof(_items) is distinct from 'array' or jsonb_array_length(_items) not between 1 and 10 or exists (
    select 1 from jsonb_array_elements(_items) i
    where coalesce(char_length(btrim(i ->> 'name')), 0) not between 1 and 200
      or coalesce(char_length(btrim(i ->> 'directions')), 0) not between 1 and 500
      or coalesce(char_length(btrim(i ->> 'quantity')), 0) not between 1 and 100
  ) then
    raise exception 'Give each medicine its name, directions and quantity.' using errcode = '22023';
  end if;
  begin
    insert into public.pharmacy_prescriptions (repeat_request_id, patient_id, pharmacy_id, pharmacy_name, pharmacy_email, prescriber_staff_id, prescriber_name, prescriber_gmc, patient_name, patient_dob, patient_address, items)
    values (_request, r.patient_id, ph.id, ph.name, ph.email, s.id, (select u.full_name from public.profiles u where u.id = me), btrim(s.gmc_number), p.first_name || ' ' || p.last_name, p.date_of_birth, address, _items)
    returning id into new_id;
  exception when unique_violation then
    raise exception 'This request already has a prescription sent or being sent. Check with the pharmacy first.' using errcode = '23505';
  end;
  return new_id;
end;
$$;

-- The copy that goes to the pharmacy is put on the record before anything is sent.
create function private.attach_pharmacy_copy(_id uuid, _document uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.pharmacy_prescriptions;
begin
  select * into x from public.pharmacy_prescriptions where id = _id for update;
  if not found or not private.staff_may_send_prescription((select auth.uid()), x.patient_id)
    or x.prescriber_staff_id is distinct from private.my_staff_id() then
    raise exception 'Only the prescriber can file the copy.' using errcode = '42501';
  end if;
  if x.sent_at is not null or x.failed_at is not null or x.document_id is not null then
    raise exception 'This prescription already has its copy or is closed.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.documents d where d.id = _document and d.patient_id = x.patient_id
    and d.uploaded_by = (select auth.uid()) and not d.shared_with_patient and d.letter_id is null and d.archived_at is null) then
    raise exception 'That file cannot be the copy.' using errcode = '22023';
  end if;
  update public.pharmacy_prescriptions set document_id = _document where id = _id;
end;
$$;

-- How the sending ended: said by server code, or by the prescriber after checking with the pharmacy.
-- A prescription that did not go has its copy archived, so it is not mistaken for one that did.
create function private.finish_pharmacy_prescription(_id uuid, _sent boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.pharmacy_prescriptions;
begin
  select * into x from public.pharmacy_prescriptions where id = _id for update;
  if not found or not private.staff_may_send_prescription((select auth.uid()), x.patient_id)
    or x.prescriber_staff_id is distinct from private.my_staff_id() then
    raise exception 'Only the prescriber can say how this ended.' using errcode = '42501';
  end if;
  if x.sent_at is not null or x.failed_at is not null then
    raise exception 'This prescription is already closed.' using errcode = '22023';
  end if;
  if _sent is null or (_sent and x.document_id is null) then
    raise exception 'Nothing was sent for this prescription: its copy was never filed.' using errcode = '22023';
  end if;
  update public.pharmacy_prescriptions
  set sent_at = case when _sent then now() end, failed_at = case when not _sent then now() end
  where id = _id;
  if not _sent then
    update public.documents set archived_at = now() where id = x.document_id and archived_at is null;
  end if;
end;
$$;

-- The pharmacy's copy carries a signed prescription, so it is never shared with the patient.
create function private.pharmacy_copy_gate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.shared_with_patient and exists (select 1 from public.pharmacy_prescriptions x where x.document_id = new.id) then
    raise exception 'A pharmacy''s copy of a prescription is not shared with the patient.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger documents_pharmacy_copy_gate before update on public.documents
  for each row execute function private.pharmacy_copy_gate();

-- One prescription per request, whichever way it goes: SignatureRx also looks for an emailed one.
create or replace function private.start_signaturerx_send(_request uuid, _action text, _by uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.repeat_requests;
  new_id uuid;
begin
  perform set_config('app.actor_id', coalesce(_by::text, ''), true);
  select * into r from public.repeat_requests where id = _request for update;
  if not found or r.status <> 'approved' or r.cancelled_at is not null then
    raise exception 'Only an approved request can be sent to SignatureRx.' using errcode = '22023';
  end if;
  if not private.staff_may_send_prescription(_by, r.patient_id) then
    raise exception 'Only a doctor on this patient''s care team can send a prescription for them.' using errcode = '42501';
  end if;
  if exists (select 1 from public.pharmacy_prescriptions x where x.repeat_request_id = _request and x.failed_at is null) then
    raise exception 'This request has a prescription emailed to a pharmacy, or being emailed. Check with the pharmacy before sending again.' using errcode = '23505';
  end if;
  begin
    insert into public.signaturerx_prescriptions (repeat_request_id, patient_id, action, status, sent_by)
    values (_request, r.patient_id, _action, 'sending', _by)
    returning id into new_id;
  exception when unique_violation then
    raise exception 'This request has already been sent to SignatureRx, or is being sent. Check SignatureRx before sending again.' using errcode = '23505';
  end;
  perform set_config('app.actor_id', '', true);
  return new_id;
end;
$$;

create function public.create_pharmacy_prescription(_request uuid, _pharmacy uuid, _items jsonb)
returns uuid language sql security invoker set search_path = '' as $$ select private.create_pharmacy_prescription(_request, _pharmacy, _items); $$;
create function public.finish_pharmacy_prescription(_id uuid, _sent boolean)
returns void language sql security invoker set search_path = '' as $$ select private.finish_pharmacy_prescription(_id, _sent); $$;
create function public.attach_pharmacy_copy(_id uuid, _document uuid)
returns void language sql security invoker set search_path = '' as $$ select private.attach_pharmacy_copy(_id, _document); $$;
create function public.share_letter(_letter uuid, _path text, _confirmed boolean default false)
returns uuid language sql security invoker set search_path = '' as $$ select private.share_letter(_letter, _path, _confirmed); $$;

revoke all on function private.has_unreleased_report(uuid), private.letter_document_gate(), private.pharmacy_copy_gate(),
  private.create_pharmacy_prescription(uuid, uuid, jsonb), public.create_pharmacy_prescription(uuid, uuid, jsonb),
  private.finish_pharmacy_prescription(uuid, boolean), public.finish_pharmacy_prescription(uuid, boolean),
  private.attach_pharmacy_copy(uuid, uuid), public.attach_pharmacy_copy(uuid, uuid),
  private.share_letter(uuid, text, boolean), public.share_letter(uuid, text, boolean)
from public, anon, authenticated;
grant execute on function
  private.create_pharmacy_prescription(uuid, uuid, jsonb), public.create_pharmacy_prescription(uuid, uuid, jsonb),
  private.finish_pharmacy_prescription(uuid, boolean), public.finish_pharmacy_prescription(uuid, boolean),
  private.attach_pharmacy_copy(uuid, uuid), public.attach_pharmacy_copy(uuid, uuid),
  private.share_letter(uuid, text, boolean), public.share_letter(uuid, text, boolean)
to authenticated;
