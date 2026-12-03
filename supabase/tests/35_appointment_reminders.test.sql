-- Reminders before an appointment: what is due, once for each date, and who may change whether
-- bloods are needed. Ids from supabase/seed.sql.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create schema t;
create function t.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;
create function t.run(_user uuid, _sql text) returns int language plpgsql as $$
declare affected int;
begin
  perform t.become(_user);
  execute _sql;
  get diagnostics affected = row_count;
  reset role;
  return affected;
end;
$$;
create function t.n(_user uuid, _sql text) returns int language plpgsql as $$
declare result int;
begin
  perform t.become(_user);
  execute format('select count(*) from (%s) q', _sql) into result;
  reset role;
  return result;
end;
$$;
grant usage on schema t to authenticated;
grant execute on all functions in schema t to authenticated;

-- A patient with no results at all, so nothing counts as bloods already in.
insert into public.patient_profiles (id, clinic_ref, first_name, last_name, date_of_birth)
values ('d9000000-0000-4000-8000-000000000001', 'TSC-99001', 'Remind', 'Me', '1980-01-01');
insert into public.appointment_types (id, name, duration_min, location_kind, needs_bloods)
values ('e9000000-0000-4000-8000-000000000001', 'Test visit with bloods', 30, 'video', true);
insert into public.appointments (id, patient_id, clinician_id, appointment_type_id, type, starts_at, duration_min, source)
select format('f9000000-0000-4000-8000-00000000000%s', n)::uuid, 'd9000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
  'e9000000-0000-4000-8000-000000000001', 'Test visit with bloods', (private.london_today() + d + time '12:00') at time zone 'Europe/London', 30, 'clinic_hub'
from (values (1, 21), (2, 6), (3, 2), (4, 40)) as v (n, d);

create temporary view due as
  select right(appointment_id::text, 1) as n, kind from private.due_appointment_reminders() where patient_id = 'd9000000-0000-4000-8000-000000000001';

select results_eq(
  $$ select n || ' ' || kind from due order by 1 $$,
  array['1 bloods_4_weeks', '2 bloods_1_week', '2 team_bloods', '3 team_bloods', '3 three_days'],
  'each appointment gets the reminders for the time left, and none beyond four weeks');

select throws_ok(
  $$ select t.run('a0000000-0000-4000-8000-000000000011', 'select * from public.due_appointment_reminders()') $$,
  '42501', null, 'a signed-in person cannot list due reminders');

set local role service_role;
select ok((select count(*) from public.due_appointment_reminders()) >= 5, 'the daily job lists them with the server key');
select lives_ok($$ insert into public.appointment_reminders (appointment_id, kind, for_start) values ('f9000000-0000-4000-8000-000000000004', 'three_days', now()) $$, 'and records what it sent');
reset role;

insert into public.appointment_reminders (appointment_id, kind, for_start)
select id, 'bloods_4_weeks', starts_at from public.appointments where id = 'f9000000-0000-4000-8000-000000000001';
select is((select count(*)::int from due where n = '1'), 0, 'a reminder goes once');
update public.appointments set starts_at = starts_at + interval '1 day' where id = 'f9000000-0000-4000-8000-000000000001';
select is((select count(*)::int from due where n = '1'), 1, 'and again for a new date');

select is(t.run('a0000000-0000-4000-8000-000000000001', $q$select public.set_appointment_bloods('f9000000-0000-4000-8000-000000000002', false)$q$), 1, 'a doctor says no bloods are needed');
select is((select count(*)::int from due where n = '2' and kind <> 'three_days'), 0, 'then no blood reminder goes');
select throws_ok(
  $$ select t.run('a0000000-0000-4000-8000-000000000005', $q$select public.set_appointment_bloods('f9000000-0000-4000-8000-000000000003', false)$q$) $$,
  '42501', null, 'a longevity coach cannot change it');
select throws_ok(
  $$ select t.run('a0000000-0000-4000-8000-000000000011', $q$select public.set_appointment_bloods('f9000000-0000-4000-8000-000000000003', false)$q$) $$,
  '42501', null, 'nor a patient');

select is(t.n('a0000000-0000-4000-8000-000000000003', $q$select * from public.appointments_missing_bloods() where patient_id = 'd9000000-0000-4000-8000-000000000001'$q$), 1, 'the dashboard lists the visit within a week with no bloods');
select throws_ok(
  $$ select t.n('a0000000-0000-4000-8000-000000000011', 'select * from public.appointments_missing_bloods()') $$,
  '42501', null, 'a patient cannot read it');

insert into public.lab_reports (patient_id, sample_date, status) values ('d9000000-0000-4000-8000-000000000001', private.london_today() - 10, 'awaiting_review');
select is((select count(*)::int from due where kind <> 'three_days'), 0, 'a recent report counts as bloods in');
select is((select count(*)::int from due where kind = 'three_days'), 1, 'the appointment reminder still goes');

update public.appointments set status = 'cancelled' where id = 'f9000000-0000-4000-8000-000000000003';
select is((select count(*)::int from due), 0, 'nothing goes for a cancelled appointment');
select is(t.n('a0000000-0000-4000-8000-000000000011', 'select * from public.appointment_reminders'), 0, 'a patient reads none of the reminder log');

select * from finish();
rollback;
