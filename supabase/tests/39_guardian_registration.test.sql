-- A guardian who can act registers a child or a patient they look after. Seed: Mark guards d..0a and can act;
-- Ruth guards d..06 and may only view. Thomas (a..12) is another patient.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

update public.patient_profiles set registration_required = true where id in ('d0000000-0000-4000-8000-00000000000a', 'd0000000-0000-4000-8000-000000000006');
create temp table who as select
  (select g.guardian_user_id from public.patient_guardians g where g.patient_id = 'd0000000-0000-4000-8000-00000000000a' and g.can_act and g.verified_by is not null limit 1) as acts,
  (select g.guardian_user_id from public.patient_guardians g where g.patient_id = 'd0000000-0000-4000-8000-000000000006' and not g.can_act and g.can_view and g.verified_by is not null limit 1) as views;
grant select on who to public;
create temp table payload as select jsonb_build_object(
  'patient_id', 'd0000000-0000-4000-8000-00000000000a', 'sex', 'F', 'next_of_kin_name', 'Sam Hart', 'next_of_kin_relationship', 'Brother', 'next_of_kin_phone', '07700 900222',
  'gp_name', 'Dr A. Smith', 'gp_practice', 'Example Surgery', 'occupation', 'School', 'main_reason', 'Tired', 'concern_duration', 'A year', 'already_tried', 'Nothing', 'health_goals', 'Energy',
  'identity_path', 'd0000000-0000-4000-8000-00000000000a/f1000000-0000-4000-8000-0000000000dd.png', 'agreed', true, 'whatsapp_consent', true, 'version', '2026-11') as d;
grant select on payload to public;
create temp table prefs as select count(*)::int as n from public.notification_preferences where user_id = (select acts from who) and channel = 'whatsapp';

select pg_temp.become('a0000000-0000-4000-8000-000000000012');
select is((select count(*)::int from public.my_registration('d0000000-0000-4000-8000-00000000000a')), 0, 'another patient sees nothing of the form');
select throws_ok($$ select public.submit_registration((select d from payload)) $$, '42501', null, 'nor completes it');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('identity', 'd0000000-0000-4000-8000-00000000000a/f1000000-0000-4000-8000-0000000000dd.png') $$, '42501', null, 'nor adds an ID');
reset role;

select pg_temp.become((select views from who));
select is((select count(*)::int from public.my_registration('d0000000-0000-4000-8000-000000000006')), 0, 'a view-only guardian is not shown the form''s details');
select throws_ok($$ select public.submit_registration((select d || '{"patient_id": "d0000000-0000-4000-8000-000000000006"}'::jsonb from payload)) $$, '42501', null, 'and cannot');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('identity', 'd0000000-0000-4000-8000-000000000006/f1000000-0000-4000-8000-0000000000dd.png') $$, '42501', null, 'nor add an ID');
reset role;

select pg_temp.become((select acts from who));
select is((select needed and may_complete and not is_own from public.my_registration('d0000000-0000-4000-8000-00000000000a')), true, 'a guardian who can act is asked');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('identity', 'd0000000-0000-4000-8000-00000000000a/f1000000-0000-4000-8000-0000000000dd.png') $$, 'adds the ID');
select lives_ok($$ select public.submit_registration((select d from payload)) $$, 'and completes the form');
select throws_ok($$ select public.submit_registration((select d from payload)) $$, '22023', 'This form is already complete.', 'once');
reset role;

select ok((select completed_by from public.patient_registrations where patient_id = 'd0000000-0000-4000-8000-00000000000a') like '%, %', 'who completed it is kept');
select is((select submitted_by from public.patient_registrations where patient_id = 'd0000000-0000-4000-8000-00000000000a'), (select acts from who), 'with their account');
select is((select count(*)::int from public.notification_preferences where user_id = (select acts from who) and channel = 'whatsapp'), (select n from prefs), 'the guardian''s own choices are left alone');
select is((select count(*)::int from public.form_submissions f, jsonb_array_elements(f.answers) a where f.patient_id = 'd0000000-0000-4000-8000-00000000000a' and f.kind = 'registration' and a ->> 'question' = 'Completed on their behalf by'), 1, 'and the permanent copy says so');

-- An adult with an account of their own completes it themselves.
update public.patient_profiles set registration_required = true, date_of_birth = '1980-01-01' where id = 'd0000000-0000-4000-8000-000000000001';
insert into public.patient_guardians (patient_id, guardian_user_id, relationship, can_view, can_act, verified_by)
select 'd0000000-0000-4000-8000-000000000001', (select acts from who), 'parent', true, true, g.verified_by from public.patient_guardians g where g.patient_id = 'd0000000-0000-4000-8000-00000000000a' limit 1;
select pg_temp.become((select acts from who));
select is((select may_complete from public.my_registration('d0000000-0000-4000-8000-000000000001')), false, 'not by a guardian of an adult with an account');
select throws_ok($$ select public.submit_registration((select d || '{"patient_id": "d0000000-0000-4000-8000-000000000001"}'::jsonb from payload)) $$, '42501', null, 'who cannot send it');
reset role;

select * from finish();
rollback;
