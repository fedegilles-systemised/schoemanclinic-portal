-- After the consultation: follow-up steps per appointment, and the log of letters drafted by Claude.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.appointment_actions'::regclass), 'row-level security is on and forced');
select ok(not has_function_privilege('anon', 'public.set_appointment_action(uuid, text, text, text)', 'execute'), 'nobody signed out can set a step');
select ok(not has_function_privilege('anon', 'public.log_letter_draft(uuid, text)', 'execute'), 'nobody signed out can log a draft');
select ok(not has_table_privilege('authenticated', 'public.appointment_actions', 'insert'), 'steps are not written directly');
select ok(not has_table_privilege('authenticated', 'public.appointment_actions', 'update'), 'steps are not changed directly');
select ok(not has_table_privilege('authenticated', 'public.appointment_actions', 'delete'), 'steps are never deleted');

-- A PA marks a step; the patient comes from the appointment and the person from the session.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select lives_ok($$ select public.set_appointment_action('f0000000-0000-4000-8000-000000000001', 'letter', 'in_progress', 'Drafting') $$, 'a PA sets a step');
select lives_ok($$ select public.set_appointment_action('f0000000-0000-4000-8000-000000000001', 'letter', 'done', '') $$, 'and changes it');
select is((select count(*)::int from public.appointment_actions where appointment_id = 'f0000000-0000-4000-8000-000000000001'), 1, 'one row per step');
select is((select status from public.appointment_actions where appointment_id = 'f0000000-0000-4000-8000-000000000001' and kind = 'letter'), 'done', 'the latest status is kept');
select throws_ok($$ select public.set_appointment_action('f0000000-0000-4000-8000-000000000001', 'billing', 'done', '') $$, '22023', null, 'only known steps');
select throws_ok($$ select public.set_appointment_action('f0000000-0000-4000-8000-000000000001', 'letter', 'finished', '') $$, '22023', null, 'only known statuses');
select throws_ok($$ select public.set_appointment_action('f0000000-0000-4000-8000-000000000001', 'letter', 'done', repeat('x', 1001)) $$, '22023', null, 'notes are short');
reset role;

select is(
  (select s.id from public.appointment_actions a join public.staff_profiles s on s.id = a.updated_by where a.appointment_id = 'f0000000-0000-4000-8000-000000000001'),
  'b0000000-0000-4000-8000-000000000003'::uuid,
  'the step records who changed it'
);
select is(
  (select patient_id from public.appointment_actions where appointment_id = 'f0000000-0000-4000-8000-000000000001'),
  'd0000000-0000-4000-8000-000000000002'::uuid,
  'the patient is the appointment''s'
);
select ok(exists (select 1 from public.audit_log where entity = 'appointment_actions' and actor_id = 'a0000000-0000-4000-8000-000000000003'), 'changes are in the audit log under the person');

-- Patients see and change nothing.
select pg_temp.become('a0000000-0000-4000-8000-000000000011');
select is((select count(*)::int from public.appointment_actions), 0, 'a patient reads no steps');
select throws_ok($$ select public.set_appointment_action('f0000000-0000-4000-8000-000000000001', 'letter', 'done', '') $$, '42501', null, 'a patient cannot set a step');
reset role;

-- Drafting with Claude is logged by the letter's author only, and never with the note's text.
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
insert into public.clinical_notes (id, patient_id, author_id, title, body)
values ('e9000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'Consultation', 'Fictional note text.');
insert into public.letters (id, patient_id, author_id, note_id, title, content)
values ('e9000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'e9000000-0000-4000-8000-000000000001', 'Your consultation', '{}');
select lives_ok($$ select public.log_letter_draft('e9000000-0000-4000-8000-000000000002', 'claude-opus-5-5') $$, 'the author logs a draft');
reset role;
select is(
  (select metadata ->> 'note_id' from public.audit_log where action = 'sent_to_drafting' and entity_id = 'e9000000-0000-4000-8000-000000000002'),
  'e9000000-0000-4000-8000-000000000001',
  'the log names the note'
);
select ok(
  (select metadata::text not like '%Fictional note text%' from public.audit_log where action = 'sent_to_drafting' and entity_id = 'e9000000-0000-4000-8000-000000000002'),
  'but not its text'
);
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.log_letter_draft('e9000000-0000-4000-8000-000000000002', 'x') $$, '42501', null, 'a PA cannot');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000002');
select throws_ok($$ select public.log_letter_draft('e9000000-0000-4000-8000-000000000002', 'x') $$, '42501', null, 'nor another doctor');
reset role;

select * from finish();
rollback;
