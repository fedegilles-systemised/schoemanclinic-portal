-- Letters tied to their appointment, and letters to a patient's GP (clinic decisions of 4 December 2026).
--
--   1. A letter started from the follow-up list belongs to that appointment. When its author signs it,
--      the appointment's Letter step is marked done.
--   2. A PA records the patient's GP (practice, address, email) and whether the patient agrees to the
--      clinic sending their letters to that GP. Without that agreement nothing is sent.
--   3. A doctor or PA emails a signed letter, as a PDF, to the GP. Each sending is kept: to whom, by
--      whom, when, and whether it went. Nothing is deleted.

-- 1. Letters and appointments ------------------------------------------------------------------------

alter table public.letters add column appointment_id uuid references public.appointments (id) on delete restrict;
comment on column public.letters.appointment_id is 'The appointment the letter follows, when it was started from the follow-up list.';
create index letters_appointment_id_idx on public.letters (appointment_id);

grant insert (patient_id, author_id, note_id, appointment_id, title, letter_date, content) on public.letters to authenticated;

create function private.letter_appointment_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.appointment_id is not null and not exists (
    select 1 from public.appointments a where a.id = new.appointment_id and a.patient_id = new.patient_id
  ) then
    raise exception 'That appointment belongs to another patient.' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' and new.appointment_id is distinct from old.appointment_id then
    raise exception 'A letter cannot move to another appointment.' using errcode = '42501';
  end if;
  return new;
end;
$$;
comment on function private.letter_appointment_check() is 'Trigger: a letter follows only an appointment of the same patient, and stays with it.';
create trigger letters_appointment_check before insert or update on public.letters
  for each row execute function private.letter_appointment_check();

-- Signing the letter marks the appointment's Letter step done, in the signer's name.
create function private.letter_signed_follow_up()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'signed' and old.status = 'draft' and new.appointment_id is not null
    and exists (select 1 from public.appointments a where a.id = new.appointment_id and a.status <> 'cancelled') then
    insert into public.appointment_actions (appointment_id, patient_id, kind, status, note, updated_by)
    values (new.appointment_id, new.patient_id, 'letter', 'done', '', new.signed_by)
    on conflict (appointment_id, kind) do update
      set status = 'done', updated_by = excluded.updated_by;
  end if;
  return null;
end;
$$;
comment on function private.letter_signed_follow_up() is 'Trigger: a signed letter ticks its appointment''s Letter step.';
create trigger letters_signed_follow_up after update of status on public.letters
  for each row execute function private.letter_signed_follow_up();
revoke all on function private.letter_signed_follow_up() from public, anon, authenticated;

-- 2. The patient's GP ----------------------------------------------------------------------------------

alter table public.patient_profiles
  add column gp_practice text check (char_length(gp_practice) <= 200),
  add column gp_address text check (char_length(gp_address) <= 500),
  -- NHS mail only, so a typo cannot send a letter to a stranger's private address.
  add column gp_email text check (char_length(gp_email) <= 254 and gp_email ~* '^[^@\s]+@nhs\.net$'),
  add column gp_letters_consent boolean not null default false,
  add constraint patient_profiles_gp_consent_needs_email check (not gp_letters_consent or gp_email is not null);
comment on column public.patient_profiles.gp_email is 'The GP practice''s nhs.net email for letters.';
comment on column public.patient_profiles.gp_letters_consent is 'The patient agrees that the clinic sends their letters to this GP. Recorded by a PA.';

grant update (gp_practice, gp_address, gp_email, gp_letters_consent) on public.patient_profiles to authenticated;

-- 3. Letters sent to a GP ------------------------------------------------------------------------------

create table public.letter_deliveries (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.letters (id) on delete restrict,
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  recipient text not null default 'gp' check (recipient = 'gp'),
  recipient_name text,
  recipient_email text not null,
  sent_by uuid not null references public.staff_profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  failed_at timestamptz,
  constraint letter_deliveries_one_end check (sent_at is null or failed_at is null)
);
comment on table public.letter_deliveries is 'A signed letter emailed to the patient''s GP: to whom, by whom, when, and whether it went. Never deleted.';
create index letter_deliveries_letter_idx on public.letter_deliveries (letter_id);
create index letter_deliveries_patient_idx on public.letter_deliveries (patient_id);
create index letter_deliveries_sent_by_idx on public.letter_deliveries (sent_by);

create trigger letter_deliveries_write_audit_log after insert or update or delete on public.letter_deliveries
  for each row execute function private.write_audit_log();

alter table public.letter_deliveries enable row level security;
alter table public.letter_deliveries force row level security;
revoke all on table public.letter_deliveries from public, anon, authenticated, service_role;
grant select on public.letter_deliveries to authenticated;

create policy "Staff who can open the record read its letters to the GP" on public.letter_deliveries
  for select to authenticated
  using (private.in_scope(patient_id));

-- Starting: checks everything, keeps the address as it was, and returns where to send it.
create function private.start_letter_to_gp(_letter uuid)
returns table (delivery_id uuid, gp_email text, gp_practice text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  staff uuid := private.my_staff_id();
  l public.letters;
  p public.patient_profiles;
  new_id uuid;
begin
  if staff is null or not ((select private.has_role('doctor')) or (select private.has_role('pa'))) then
    raise exception 'Only doctors and PAs send letters to a GP.' using errcode = '42501';
  end if;
  select * into l from public.letters where id = _letter;
  if not found or not private.in_scope(l.patient_id) then
    raise exception 'You cannot send this letter.' using errcode = '42501';
  end if;
  if l.status <> 'signed' or l.archived_at is not null then
    raise exception 'Only a signed letter can be sent.' using errcode = '22023';
  end if;
  select * into p from public.patient_profiles where id = l.patient_id and archived_at is null;
  if not found then
    raise exception 'That patient could not be found.' using errcode = '22023';
  end if;
  if not p.gp_letters_consent then
    raise exception 'The patient has not agreed to letters going to their GP. A PA records that on their record.' using errcode = '22023';
  end if;
  if p.gp_email is null then
    raise exception 'There is no GP email on the patient''s record.' using errcode = '22023';
  end if;
  -- Once per address: a letter sent to a wrong address can go again once the address is corrected.
  if exists (
    select 1 from public.letter_deliveries d
    where d.letter_id = _letter and lower(d.recipient_email) = lower(p.gp_email) and d.failed_at is null
      and (d.sent_at is not null or d.created_at > now() - interval '5 minutes')
  ) then
    raise exception 'This letter has already been sent to this GP address.' using errcode = '23505';
  end if;
  insert into public.letter_deliveries (letter_id, patient_id, recipient_name, recipient_email, sent_by)
  values (_letter, l.patient_id, p.gp_practice, p.gp_email, staff)
  returning id into new_id;
  return query select new_id, p.gp_email, p.gp_practice;
end;
$$;
create function public.start_letter_to_gp(_letter uuid)
returns table (delivery_id uuid, gp_email text, gp_practice text)
language sql security invoker set search_path = ''
as $$ select * from private.start_letter_to_gp(_letter); $$;

-- Finishing: only by the person who started it, and only once.
create function private.finish_letter_to_gp(_delivery uuid, _sent boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.letter_deliveries
  set sent_at = case when _sent then now() end, failed_at = case when _sent then null else now() end
  where id = _delivery and sent_by = private.my_staff_id() and sent_at is null and failed_at is null;
  if not found then
    raise exception 'That sending cannot be changed.' using errcode = '42501';
  end if;
end;
$$;
create function public.finish_letter_to_gp(_delivery uuid, _sent boolean)
returns void language sql security invoker set search_path = ''
as $$ select private.finish_letter_to_gp(_delivery, _sent); $$;

revoke all on function
  private.start_letter_to_gp(uuid), public.start_letter_to_gp(uuid),
  private.finish_letter_to_gp(uuid, boolean), public.finish_letter_to_gp(uuid, boolean)
  from public, anon, authenticated;
grant execute on function
  private.start_letter_to_gp(uuid), public.start_letter_to_gp(uuid),
  private.finish_letter_to_gp(uuid, boolean), public.finish_letter_to_gp(uuid, boolean)
  to authenticated;
