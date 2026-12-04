-- After the consultation (Dr Schoeman, 4 December 2026): each appointment has five things to finish
-- (the letter, tasks, a prescription, a referral and special investigations), each with a status and a
-- short note. This replaces the separate patient tracker the clinic used beside Semble.
--
--   Everyone who may open the patient's record reads and changes them (in_scope). Nothing is deleted:
--   a step that is not needed is marked so. Every change is in the audit log. Patients see none of it.

create table public.appointment_actions (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete restrict,
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  kind text not null check (kind in ('letter', 'tasks', 'prescription', 'referral', 'investigations')),
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'done', 'not_needed')),
  note text not null default '' check (char_length(note) <= 1000),
  updated_by uuid references public.staff_profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointment_actions_one_per_kind unique (appointment_id, kind)
);
comment on table public.appointment_actions is 'What is left to do after an appointment: one row per step, created the first time someone changes it.';
comment on column public.appointment_actions.patient_id is 'The appointment''s patient, copied in by set_appointment_action so access follows the record.';

create index appointment_actions_patient_idx on public.appointment_actions (patient_id);
create index appointment_actions_updated_by_idx on public.appointment_actions (updated_by);

create trigger appointment_actions_set_updated_at before update on public.appointment_actions
  for each row execute function private.set_updated_at();
create trigger appointment_actions_write_audit_log after insert or update or delete on public.appointment_actions
  for each row execute function private.write_audit_log();

alter table public.appointment_actions enable row level security;
alter table public.appointment_actions force row level security;
revoke all on table public.appointment_actions from public, anon, authenticated, service_role;
grant select on public.appointment_actions to authenticated;

create policy "Staff who can open the record read its follow-up steps" on public.appointment_actions
  for select to authenticated
  using (private.in_scope(patient_id));

-- The only way to write: checks the person may open the record, then records the step as theirs.
create function private.set_appointment_action(_appointment uuid, _kind text, _status text, _note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  staff uuid := private.my_staff_id();
  patient uuid;
begin
  -- Only a live appointment of a current patient: not a cancelled one, not an archived record.
  select a.patient_id into patient from public.appointments a
  join public.patient_profiles p on p.id = a.patient_id and p.archived_at is null
  where a.id = _appointment and a.status <> 'cancelled';
  if staff is null or patient is null or not private.in_scope(patient) then
    raise exception 'You cannot change this appointment.' using errcode = '42501';
  end if;
  if _kind not in ('letter', 'tasks', 'prescription', 'referral', 'investigations')
    or _status not in ('not_started', 'in_progress', 'done', 'not_needed')
    or char_length(coalesce(_note, '')) > 1000 then
    raise exception 'That is not a step or status Clinic Hub knows.' using errcode = '22023';
  end if;
  insert into public.appointment_actions (appointment_id, patient_id, kind, status, note, updated_by)
  values (_appointment, patient, _kind, _status, btrim(coalesce(_note, '')), staff)
  on conflict (appointment_id, kind) do update
    set status = excluded.status, note = excluded.note, updated_by = excluded.updated_by;
end;
$$;
create function public.set_appointment_action(_appointment uuid, _kind text, _status text, _note text)
returns void language sql security invoker set search_path = ''
as $$ select private.set_appointment_action(_appointment, _kind, _status, _note); $$;

revoke all on function private.set_appointment_action(uuid, text, text, text), public.set_appointment_action(uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function private.set_appointment_action(uuid, text, text, text), public.set_appointment_action(uuid, text, text, text)
  to authenticated;

-- A letter drafted by Claude: which patient's note left Clinic Hub for Anthropic, from whose letter,
-- by whom and when. The note's text is never logged. Only the author of a draft letter written from
-- a note can log it, so the log cannot be filled with made-up entries.
create function private.log_letter_draft(_letter uuid, _model text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  l public.letters;
begin
  select * into l from public.letters where id = _letter;
  if actor is null or not found or l.note_id is null or l.status <> 'draft' or l.archived_at is not null
    or l.author_id is distinct from private.my_staff_id() or not private.has_role('doctor') or not private.in_scope(l.patient_id) then
    raise exception 'You cannot draft this letter.' using errcode = '42501';
  end if;
  insert into public.audit_log (actor_id, actor_role, action, entity, entity_id, metadata)
  values (actor, 'doctor', 'sent_to_drafting', 'letters', l.id,
    jsonb_build_object('patient_id', l.patient_id, 'note_id', l.note_id, 'service', 'anthropic', 'model', left(coalesce(_model, ''), 60)));
end;
$$;
create function public.log_letter_draft(_letter uuid, _model text)
returns void language sql security invoker set search_path = ''
as $$ select private.log_letter_draft(_letter, _model); $$;

revoke all on function private.log_letter_draft(uuid, text), public.log_letter_draft(uuid, text) from public, anon, authenticated;
grant execute on function private.log_letter_draft(uuid, text), public.log_letter_draft(uuid, text) to authenticated;
