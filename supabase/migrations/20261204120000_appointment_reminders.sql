-- Reminders before an appointment (Dr Schoeman, 2 and 3 December 2026).
--
--   An appointment type says whether bloods are needed before the visit (initial appointments are);
--   for one appointment a doctor, nurse, PA or admin can say otherwise. While they are not in, the
--   patient is reminded about 4, 2 and 1 weeks before, and the team is told a week before. Three days
--   before, every patient is reminded of the appointment itself. Only bookings made in Clinic Hub:
--   Semble still reminds its own. Each reminder is written down, so it goes once for each date.

alter table public.appointment_types add column needs_bloods boolean not null default false;
comment on column public.appointment_types.needs_bloods is 'Bloods are needed before this kind of appointment.';
update public.appointment_types set needs_bloods = true where name ilike '%initial%';
grant insert (needs_bloods), update (needs_bloods) on public.appointment_types to authenticated;

alter table public.appointments add column bloods_needed boolean;
comment on column public.appointments.bloods_needed is 'Said for this one appointment. Empty: its type decides.';

create table public.appointment_reminders (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete restrict,
  kind text not null check (kind in ('bloods_4_weeks', 'bloods_2_weeks', 'bloods_1_week', 'team_bloods', 'three_days')),
  for_start timestamptz not null,
  sent_at timestamptz not null default now(),
  constraint appointment_reminders_once unique (appointment_id, kind, for_start)
);
comment on table public.appointment_reminders is 'Which reminders went for which appointment date. Written by the daily job.';

alter table public.appointment_reminders enable row level security;
alter table public.appointment_reminders force row level security;
revoke all on table public.appointment_reminders from public, anon, authenticated, service_role;
grant select on public.appointment_reminders to authenticated, service_role;
grant insert (appointment_id, kind, for_start) on public.appointment_reminders to service_role;

create policy "Staff who can open the record read its reminders" on public.appointment_reminders
  for select to authenticated
  using (exists (select 1 from public.appointments a where a.id = appointment_id and private.in_scope(a.patient_id)));

-- Bloods count as in when an order for this visit has its sample taken, or the patient has a report
-- from the 90 days before it (bloods taken elsewhere).
create function private.bloods_are_in(_appointment uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.appointments a
    where a.id = _appointment and (
      exists (select 1 from public.lab_orders o where o.appointment_id = a.id and o.status in ('sample_taken', 'results_in', 'reviewed'))
      or exists (
        select 1 from public.lab_reports r
        where r.patient_id = a.patient_id
          and coalesce(r.sample_date, (r.received_at at time zone 'Europe/London')::date) >= (a.starts_at at time zone 'Europe/London')::date - 90
      )
    )
  );
$$;
comment on function private.bloods_are_in(uuid) is 'Are the bloods for this appointment already in?';

create function private.upcoming_appointments(_days int)
returns table (
  appointment_id uuid, patient_id uuid, starts_at timestamptz, days int, needs_bloods boolean, bloods_in boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.patient_id, a.starts_at,
    (a.starts_at at time zone 'Europe/London')::date - private.london_today(),
    coalesce(a.bloods_needed, t.needs_bloods, false),
    private.bloods_are_in(a.id)
  from public.appointments a
  join public.patient_profiles p on p.id = a.patient_id and p.archived_at is null
  left join public.appointment_types t on t.id = a.appointment_type_id
  where a.source = 'clinic_hub' and a.status in ('booked', 'confirmed') and a.starts_at > now()
    and (a.starts_at at time zone 'Europe/London')::date - private.london_today() <= _days;
$$;

-- What is due today and has not gone yet. A booking made late gets only the reminder for the time left.
create function private.due_appointment_reminders()
returns table (appointment_id uuid, patient_id uuid, kind text, starts_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select u.appointment_id, u.patient_id, k.kind, u.starts_at
  from private.upcoming_appointments(28) u
  join (values
    ('bloods_4_weeks', 15, 28, true),
    ('bloods_2_weeks', 8, 14, true),
    ('bloods_1_week', 4, 7, true),
    ('team_bloods', 0, 7, true),
    ('three_days', 1, 3, false)
  ) as k (kind, first_day, last_day, for_bloods)
    on u.days between k.first_day and k.last_day
  where (not k.for_bloods or (u.needs_bloods and not u.bloods_in))
    and not exists (
      select 1 from public.appointment_reminders r
      where r.appointment_id = u.appointment_id and r.kind = k.kind and r.for_start = u.starts_at
    )
  order by u.starts_at, k.kind;
$$;
comment on function private.due_appointment_reminders() is 'Reminders due today. Server only.';

-- For the dashboard: appointments within a week whose bloods are not in.
create function private.appointments_missing_bloods()
returns table (appointment_id uuid, patient_id uuid, patient_name text, starts_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.my_staff_id() is null then
    raise exception 'Only the team reads this.' using errcode = '42501';
  end if;
  return query
    select u.appointment_id, u.patient_id, p.first_name || ' ' || p.last_name, u.starts_at
    from private.upcoming_appointments(7) u
    join public.patient_profiles p on p.id = u.patient_id
    where u.needs_bloods and not u.bloods_in and private.in_scope(u.patient_id)
    order by u.starts_at;
end;
$$;

create function private.set_appointment_bloods(_appointment uuid, _needed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.appointments;
begin
  select * into a from public.appointments x where x.id = _appointment for update;
  if not found or not private.in_scope(a.patient_id)
    or not (private.has_role('doctor') or private.has_role('nurse') or private.has_role('pa') or private.has_role('admin')) then
    raise exception 'You cannot change this appointment.' using errcode = '42501';
  end if;
  if a.status not in ('booked', 'confirmed') then
    raise exception 'This appointment is not open.' using errcode = '22023';
  end if;
  update public.appointments set bloods_needed = _needed where id = _appointment;
end;
$$;

create function public.due_appointment_reminders()
returns table (appointment_id uuid, patient_id uuid, kind text, starts_at timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from private.due_appointment_reminders(); $$;
create function public.appointments_missing_bloods()
returns table (appointment_id uuid, patient_id uuid, patient_name text, starts_at timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from private.appointments_missing_bloods(); $$;
create function public.set_appointment_bloods(_appointment uuid, _needed boolean)
returns void language sql security invoker set search_path = ''
as $$ select private.set_appointment_bloods(_appointment, _needed); $$;

revoke all on function private.bloods_are_in(uuid), private.upcoming_appointments(int), private.due_appointment_reminders(),
  private.appointments_missing_bloods(), private.set_appointment_bloods(uuid, boolean),
  public.due_appointment_reminders(), public.appointments_missing_bloods(), public.set_appointment_bloods(uuid, boolean)
from public, anon, authenticated;
grant execute on function private.due_appointment_reminders(), public.due_appointment_reminders() to service_role;
grant execute on function private.appointments_missing_bloods(), public.appointments_missing_bloods(),
  private.set_appointment_bloods(uuid, boolean), public.set_appointment_bloods(uuid, boolean) to authenticated;
