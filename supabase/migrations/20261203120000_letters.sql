-- Letters to patients, written, edited and signed in Clinic Hub (Dr Schoeman, 2 December 2026).
--
--   Doctors write letters for a patient: only doctors sign them (knowledge base, question 24). A letter
--   is a draft until its author signs it. Once signed it is final, for everyone: the text, the date, the person it is addressed to
--   and the name under it are kept as they were at signing. Nothing is deleted; an unwanted draft is
--   archived. Everyone who may open the patient's record reads the letters (in_scope). Patients and
--   guardians read none of this table: sending a letter to them is a later step.

create type public.letter_status as enum ('draft', 'signed');

create table public.letters (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  author_id uuid not null references public.staff_profiles (id) on delete restrict,
  note_id uuid references public.clinical_notes (id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  letter_date date not null default private.london_today(),
  -- The parts of the letter, each a piece of text under its own key (lib/letters/sections.ts).
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object' and char_length(content::text) <= 100000),
  status public.letter_status not null default 'draft',
  recipient_name text,
  recipient_address text,
  signer_name text,
  signer_job_title text,
  signer_gmc_number text,
  signed_at timestamptz,
  signed_by uuid references public.staff_profiles (id) on delete restrict,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint letters_signed_fields check (
    (status = 'signed') = (signed_at is not null and signed_by is not null and recipient_name is not null and signer_name is not null)
  ),
  constraint letters_signed_not_archived check (not (status = 'signed' and archived_at is not null))
);
comment on table public.letters is 'Letters to patients. Final once signed: nobody edits a signed letter. Patients do not read this table.';
comment on column public.letters.note_id is 'The clinical note the letter was written from, if any.';
comment on column public.letters.recipient_name is 'The patient''s name as it was when the letter was signed.';

create index letters_patient_id_idx on public.letters (patient_id, created_at desc);
create index letters_author_id_idx on public.letters (author_id);
create index letters_signed_by_idx on public.letters (signed_by);
create index letters_note_id_idx on public.letters (note_id);

create trigger letters_set_updated_at before update on public.letters
  for each row execute function private.set_updated_at();
create trigger letters_write_audit_log after insert or update or delete on public.letters
  for each row execute function private.write_audit_log();

create function private.letter_note_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.note_id is not null and not exists (
    select 1 from public.clinical_notes n where n.id = new.note_id and n.patient_id = new.patient_id
  ) then
    raise exception 'That note belongs to another patient.' using errcode = '22023';
  end if;
  return new;
end;
$$;
comment on function private.letter_note_check() is 'Trigger: a letter is written only from a note of the same patient.';
create trigger letters_note_check before insert on public.letters
  for each row execute function private.letter_note_check();

-- The lock. A signed letter never changes, whoever asks, and no letter is ever deleted.
create function private.letter_lock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Letters are never deleted. Archive a draft instead.' using errcode = '42501';
  end if;
  if old.status = 'signed' then
    raise exception 'A signed letter is final and cannot be changed.' using errcode = '42501';
  end if;
  if old.archived_at is not null then
    raise exception 'An archived draft cannot be changed.' using errcode = '42501';
  end if;
  if new.patient_id <> old.patient_id or new.author_id <> old.author_id or new.note_id is distinct from old.note_id then
    raise exception 'A letter cannot move to another patient, author or note.' using errcode = '42501';
  end if;
  return new;
end;
$$;
comment on function private.letter_lock() is 'Trigger: signed letters are locked and no letter is deleted, for every role.';
create trigger letters_lock before update or delete on public.letters
  for each row execute function private.letter_lock();

alter table public.letters enable row level security;
alter table public.letters force row level security;

revoke all on table public.letters from public, anon, authenticated, service_role;
grant select on public.letters to authenticated, service_role;
grant insert (patient_id, author_id, note_id, title, letter_date, content) on public.letters to authenticated;
grant update (title, letter_date, content, archived_at) on public.letters to authenticated;

create policy "Staff who can open the record read its letters" on public.letters
  for select to authenticated
  using (private.in_scope(patient_id));

create policy "Doctors write letter drafts" on public.letters
  for insert to authenticated
  with check (
    (select private.has_role('doctor'))
    and private.in_scope(patient_id)
    and author_id = (select private.my_staff_id())
  );

create policy "Doctors change or archive their own letter drafts" on public.letters
  for update to authenticated
  using (
    (select private.has_role('doctor'))
    and author_id = (select private.my_staff_id()) and status = 'draft' and private.in_scope(patient_id)
  )
  with check (
    (select private.has_role('doctor'))
    and author_id = (select private.my_staff_id()) and status = 'draft' and private.in_scope(patient_id)
  );

-- Signing: only the author, only a live draft with something in it. The addressee and the name under
-- the letter are copied in, so a later change to either profile leaves the signed letter as it was.
create function private.sign_letter(_letter uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  staff uuid := private.my_staff_id();
  l public.letters;
begin
  select * into l from public.letters where id = _letter for update;
  if not found or staff is null or l.author_id <> staff or not private.in_scope(l.patient_id)
    or not private.has_role('doctor') then
    raise exception 'You cannot sign this letter.' using errcode = '42501';
  end if;
  if l.status = 'signed' then
    raise exception 'This letter is already signed.' using errcode = '23505';
  end if;
  if l.archived_at is not null then
    raise exception 'This draft was archived.' using errcode = '22023';
  end if;
  -- Only a part that is printed counts: the keys of lib/letters/sections.ts, as text.
  if not exists (
    select 1 from jsonb_each(l.content) part
    where part.key in ('summary', 'concerns', 'blood_results', 'explanations', 'test_results', 'treatment_plan',
        'supplements', 'repeat_prescriptions', 'lifestyle', 'next_steps', 'follow_up')
      and jsonb_typeof(part.value) = 'string' and btrim(part.value #>> '{}', E' \t\r\n') <> ''
  ) then
    raise exception 'Write the letter before signing it.' using errcode = '22023';
  end if;
  update public.letters x
  set status = 'signed',
    signed_at = now(),
    signed_by = staff,
    recipient_name = p.first_name || ' ' || p.last_name,
    recipient_address = nullif(concat_ws(E'\n', nullif(btrim(p.address_line1), ''), nullif(btrim(p.address_line2), ''),
      nullif(btrim(p.city), ''), nullif(btrim(p.postcode), ''), nullif(btrim(p.country), '')), ''),
    signer_name = u.full_name,
    signer_job_title = s.job_title,
    signer_gmc_number = s.gmc_number
  from public.patient_profiles p, public.staff_profiles s
  join public.profiles u on u.id = s.user_id
  where x.id = _letter and p.id = x.patient_id and s.id = staff;
end;
$$;
comment on function private.sign_letter(uuid) is 'Signs a draft letter. Its author, who must be a doctor. After this the letter is locked.';

create function public.sign_letter(_letter uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.sign_letter(_letter); $$;

revoke all on function private.sign_letter(uuid), public.sign_letter(uuid),
  private.letter_note_check(), private.letter_lock()
from public, anon, authenticated;
grant execute on function private.sign_letter(uuid), public.sign_letter(uuid) to authenticated;
