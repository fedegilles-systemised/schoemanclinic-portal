-- The library, the assistant's log and lookups, research outcomes and environmental data.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.library_documents'::regclass), 'library: row-level security forced');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.environment_readings'::regclass), 'environment: row-level security forced');
select ok(not has_table_privilege('authenticated', 'public.library_documents', 'delete'), 'library documents are never deleted');
select ok(not has_table_privilege('authenticated', 'public.environment_readings', 'insert'), 'only the server writes environment readings');
select ok(not has_function_privilege('authenticated', 'public.save_environment_reading(uuid, date, jsonb)', 'execute'), 'nor through the function');
select ok(not has_function_privilege('anon', 'public.panel_latest_marker(text, numeric, numeric)', 'execute'), 'nobody signed out looks across patients');

-- The library: doctors and admins keep it, the team reads it, patients see nothing.
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select lives_ok($$ insert into public.library_documents (title, kind, body, added_by) values ('Fictional protocol', 'protocol', 'Start low, go slow.', 'b0000000-0000-4000-8000-000000000001') $$, 'a doctor adds to the library');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select is((select count(*)::int from public.library_documents where title = 'Fictional protocol'), 1, 'a PA reads it');
select throws_ok($$ insert into public.library_documents (title, kind, body, added_by) values ('x', 'protocol', 'y', 'b0000000-0000-4000-8000-000000000003') $$, '42501', null, 'a PA cannot add to it');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000011');
select is((select count(*)::int from public.library_documents), 0, 'a patient reads nothing');
select throws_ok($$ select public.log_ai_use('ask_panel', null, 'x') $$, '42501', null, 'nor uses the assistant');
reset role;

-- The assistant's log and lookups.
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select lives_ok($$ select public.log_ai_use('ask_record', 'd0000000-0000-4000-8000-000000000001', 'claude-opus-5-5') $$, 'a doctor''s question is logged');
select throws_ok($$ select public.log_ai_use('anything', null, 'x') $$, '22023', null, 'only known uses');
select lives_ok($$ select * from public.panel_on_medicine('vit') $$, 'a doctor looks across patients');
reset role;
select ok(exists (select 1 from public.audit_log where action = 'asked_assistant' and entity_id = 'd0000000-0000-4000-8000-000000000001'), 'the log names the patient, not the question');

-- PAs use the library, not the assistant on patients.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.log_ai_use('ask_record', 'd0000000-0000-4000-8000-000000000001', 'x') $$, '42501', null, 'a PA does not ask about a patient');
select throws_ok($$ select * from public.panel_on_medicine('vit') $$, '42501', null, 'nor looks across patients');
select lives_ok($$ select public.log_ai_use('ask_library', null, 'x') $$, 'but asks the library');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select throws_ok($$ select * from public.panel_with_diagnosis('%') $$, '22023', null, 'a lookup needs a real term');
select is((select count(*)::int from public.panel_with_diagnosis('%%')), 0, 'and wildcards are taken literally');
reset role;
select ok(exists (select 1 from public.audit_log where action = 'looked_across_patients'), 'lookups are logged');

-- Research outcomes: doctors and admins only.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select * from public.research_outcomes('vitamin', 'vitamin') $$, '42501', null, 'a PA cannot see research outcomes');
select is(public.research_consent_count(), 0, 'nor the count');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select lives_ok($$ select * from public.research_outcomes('vitamin', 'vitamin') $$, 'a doctor can');
reset role;

-- Environmental data needs the patient's agreement.
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.patient_environment('d0000000-0000-4000-8000-000000000001', 14)), 0, 'nothing without the patient''s agreement');
reset role;

select * from finish();
rollback;
