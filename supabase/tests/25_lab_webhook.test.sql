-- Lab reports pushed by a provider: finding the patient, filing the file once, and matching a waiting file.
-- Ids from supabase/seed.sql: Eleanor (patient) a..11 / d..01, born 14 March 1974, eleanor.hart@example.test;
-- Thomas a..12 / d..02, born 2 February 1980; Priya (PA) a..03; Gina (doctor) a..01; admin a..06.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;
create function pg_temp.service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  set local role service_role;
end;
$$;

create temporary table made (name text primary key, id uuid);
grant all on made to authenticated, service_role;

-- 1. Finding the patient ---------------------------------------------------------------------------

select pg_temp.service();
select is(public.find_patient_for_lab('eleanor.hart@example.test', '1974-03-14'), 'd0000000-0000-4000-8000-000000000001'::uuid, 'the one patient with that email and date of birth is found');
select is(public.find_patient_for_lab('  ELEANOR.Hart@Example.Test ', '1974-03-14'), 'd0000000-0000-4000-8000-000000000001'::uuid, 'whatever the case or spaces');
select is(public.find_patient_for_lab('eleanor.hart@example.test', '1974-03-15'), null, 'a different date of birth finds nobody');
select is(public.find_patient_for_lab('nobody@example.test', '1974-03-14'), null, 'an unknown email finds nobody');
select is(public.find_patient_for_lab(null, '1974-03-14'), null, 'a missing email finds nobody');
select is(public.find_patient_for_lab('eleanor.hart@example.test', null), null, 'a missing date of birth finds nobody');
reset role;

-- The account email counts too, when the record has no contact email.
update public.patient_profiles set contact_email = null where id = 'd0000000-0000-4000-8000-000000000001';
select pg_temp.service();
select is(public.find_patient_for_lab('eleanor.hart@example.test', '1974-03-14'), 'd0000000-0000-4000-8000-000000000001'::uuid, 'the sign-in email of the account is used when there is no contact email');
reset role;

-- Two patients who share the email and the date of birth are never guessed between.
update public.patient_profiles set contact_email = 'eleanor.hart@example.test', date_of_birth = '1974-03-14' where id = 'd0000000-0000-4000-8000-000000000002';
select pg_temp.service();
select is(public.find_patient_for_lab('eleanor.hart@example.test', '1974-03-14'), null, 'two patients with the same email and date of birth match nobody');
reset role;
update public.patient_profiles set archived_at = now() where id = 'd0000000-0000-4000-8000-000000000002';
select pg_temp.service();
select is(public.find_patient_for_lab('eleanor.hart@example.test', '1974-03-14'), 'd0000000-0000-4000-8000-000000000001'::uuid, 'an archived record is left out');
reset role;

-- 2. Receiving a file ------------------------------------------------------------------------------

select pg_temp.service();
select lives_ok($$ insert into made select 'matched', import_id from public.receive_lab_file('acme-labs', 'R-1', 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001/lab-1.pdf', 'Blood panel', 'Eleanor Hart', 'eleanor.hart@example.test', '1974-03-14', '2026-11-10', 'Hormone panel') $$, 'a file for a matched patient is received');
select lives_ok($$ insert into made select 'waiting', import_id from public.receive_lab_file('acme-labs', 'R-2', null, 'unmatched/lab-2.pdf', 'Stool test', 'Someone Else', 'someone@example.test', '1990-01-01', null, 'Stool test') $$, 'a file for nobody is received too');
select is((select is_new from public.receive_lab_file('acme-labs', 'R-1', 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001/lab-1b.pdf', 'Blood panel', 'Eleanor Hart', 'eleanor.hart@example.test', '1974-03-14', null, null)), false, 'the same report sent again is not recorded twice');
select is((select import_id from public.receive_lab_file('acme-labs', 'R-1', 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001/lab-1c.pdf', 'Blood panel', null, null, null, null, null)), (select id from made where name = 'matched'), 'and it returns the same import');
select throws_ok($$ select * from public.receive_lab_file('acme-labs', 'R-3', 'd0000000-0000-4000-8000-000000000001', 'unmatched/lab-3.pdf', 'x', null, null, null, null, null) $$, '23514', null, 'a file for a patient cannot sit under unmatched');
select throws_ok($$ select * from public.receive_lab_file('acme-labs', 'R-4', null, 'd0000000-0000-4000-8000-000000000001/lab-4.pdf', 'x', null, null, null, null, null) $$, '23514', null, 'nor an unmatched file under a patient');
select throws_ok($$ select * from public.receive_lab_file('Bad Lab!', 'R-5', null, 'unmatched/lab-5.pdf', 'x', null, null, null, null, null) $$, '22023', null, 'a lab name must be a short plain word');
select throws_ok($$ select * from public.receive_lab_file('acme-labs', '  ', null, 'unmatched/lab-6.pdf', 'x', null, null, null, null, null) $$, '22023', null, 'a report needs an id');
reset role;

select is((select status::text from public.result_imports where id = (select id from made where name = 'matched')), 'matched', 'the matched file waits for entry');
select is((select patient_id::text from public.result_imports where id = (select id from made where name = 'matched')), 'd0000000-0000-4000-8000-000000000001', 'under the patient');
select is((select status::text from public.result_imports where id = (select id from made where name = 'waiting')), 'needs_match', 'the other waits for a match');
select is((select source_name from public.result_imports where id = (select id from made where name = 'waiting')), 'Someone Else', 'with what the lab said, for a PA to read');
select is((select d.source::text from public.documents d join public.result_imports i on i.document_id = d.id where i.id = (select id from made where name = 'matched')), 'lab_feed', 'the document says it came from a lab');
select is((select d.shared_with_patient from public.documents d join public.result_imports i on i.document_id = d.id where i.id = (select id from made where name = 'matched')), false, 'and is not shared with the patient');
select is((select count(*)::int from public.webhook_events where source = 'lab_feed' and external_event_id like 'acme-labs:%'), 2, 'each report is stored as one event');
select is((select count(*)::int from public.webhook_events where source = 'lab_feed' and (payload ? 'email' or payload ? 'name' or payload ? 'date_of_birth')), 0, 'and the event holds no name, email or date');

-- 3. Matching a waiting file -----------------------------------------------------------------------

select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.match_import_to_patient((select id from made where name = 'waiting'), 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001/lab-2.pdf') $$, '42501', null, 'a doctor cannot match a file');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000011');
select throws_ok($$ select public.match_import_to_patient((select id from made where name = 'waiting'), 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001/lab-2.pdf') $$, '42501', null, 'nor a patient');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.match_import_to_patient((select id from made where name = 'matched'), 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001/x.pdf') $$, '22023', null, 'only a file waiting for a match can be matched');
select throws_ok($$ select public.match_import_to_patient((select id from made where name = 'waiting'), gen_random_uuid(), 'x/lab-2.pdf') $$, '22023', null, 'a patient who does not exist is refused');
select throws_ok($$ select public.match_import_to_patient((select id from made where name = 'waiting'), 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003/lab-2.pdf') $$, '22023', null, 'the file must be stored under that patient');
select lives_ok($$ select public.match_import_to_patient((select id from made where name = 'waiting'), 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001/lab-2.pdf') $$, 'a PA matches it');
select throws_ok($$ select public.match_import_to_patient((select id from made where name = 'waiting'), 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001/lab-2b.pdf') $$, '22023', null, 'and only once');
reset role;
select is((select status::text from public.result_imports where id = (select id from made where name = 'waiting')), 'matched', 'the file is then matched');
select is((select d.patient_id::text from public.documents d join public.result_imports i on i.document_id = d.id where i.id = (select id from made where name = 'waiting')), 'd0000000-0000-4000-8000-000000000001', 'its document belongs to the patient');
select is((select d.storage_path from public.documents d join public.result_imports i on i.document_id = d.id where i.id = (select id from made where name = 'waiting')), 'd0000000-0000-4000-8000-000000000001/lab-2.pdf', 'and sits under the patient');

select ok(not has_function_privilege('authenticated', 'public.receive_lab_file(text, text, uuid, text, text, text, text, date, date, text)', 'execute'), 'a signed-in person cannot receive a lab file');
select ok(not has_function_privilege('authenticated', 'public.find_patient_for_lab(text, date)', 'execute'), 'nor look a patient up by email');
select ok(not has_function_privilege('anon', 'public.match_import_to_patient(uuid, uuid, text)', 'execute'), 'anon cannot match a file');

-- 4. Turning a file away and taking one back -------------------------------------------------------
-- Not in 25's own plan above: a separate file would repeat the setup, so it lives here.

select pg_temp.service();
select lives_ok($$ insert into made select 'to-reject', import_id from public.receive_lab_file('acme-labs', 'R-10', null, 'unmatched/lab-10.pdf', 'Stool test', 'Not Ours', 'not.ours@example.test', '1980-01-01', null, null) $$, 'a second waiting file is received');
select lives_ok($$ insert into made select 'to-unmatch', import_id from public.receive_lab_file('acme-labs', 'R-11', 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001/lab-11.pdf', 'Blood panel', 'Eleanor Hart', 'eleanor.hart@example.test', '1974-03-14', null, null) $$, 'and a matched one');
reset role;

select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.reject_lab_file((select id from made where name = 'to-reject'), 'Not a patient of ours') $$, '42501', null, 'a doctor cannot turn a file away');
select throws_ok($$ select public.unmatch_lab_file((select id from made where name = 'to-unmatch'), 'unmatched/lab-11.pdf') $$, '42501', null, 'nor take one back');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000011');
select throws_ok($$ select public.reject_lab_file((select id from made where name = 'to-reject'), 'Not a patient of ours') $$, '42501', null, 'a patient cannot either');
reset role;

select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.reject_lab_file((select id from made where name = 'to-reject'), ' ') $$, '22023', null, 'a reason is needed');
select throws_ok($$ select public.reject_lab_file((select id from made where name = 'to-reject'), repeat('x', 201)) $$, '22023', null, 'and a short one');
select throws_ok($$ select public.reject_lab_file(gen_random_uuid(), 'Not a patient of ours') $$, '22023', null, 'the file must exist');
select lives_ok($$ select public.reject_lab_file((select id from made where name = 'to-reject'), 'Not a patient of ours') $$, 'a PA turns a waiting file away');
select throws_ok($$ select public.reject_lab_file((select id from made where name = 'to-reject'), 'Again') $$, '22023', null, 'and only once');
select throws_ok($$ select public.unmatch_lab_file((select id from made where name = 'to-reject'), 'unmatched/x.pdf') $$, '22023', null, 'a rejected file cannot be taken back');
select throws_ok($$ select public.unmatch_lab_file((select id from made where name = 'to-unmatch'), 'd0000000-0000-4000-8000-000000000001/x.pdf') $$, '22023', null, 'a taken-back file must be stored as waiting');
select lives_ok($$ select public.unmatch_lab_file((select id from made where name = 'to-unmatch'), 'unmatched/lab-11b.pdf') $$, 'a PA takes a matched lab file back');
select throws_ok($$ select public.unmatch_lab_file((select id from made where name = 'to-unmatch'), 'unmatched/lab-11c.pdf') $$, '22023', null, 'which then waits, so it cannot be taken back again');
reset role;

select is((select status::text from public.result_imports where id = (select id from made where name = 'to-reject')), 'rejected', 'the turned-away file is rejected');
select is((select rejection_reason from public.result_imports where id = (select id from made where name = 'to-reject')), 'Not a patient of ours', 'with the reason');
select ok((select d.archived_at is not null from public.documents d join public.result_imports i on i.document_id = d.id where i.id = (select id from made where name = 'to-reject')), 'and its document is archived, not deleted');
select is((select status::text from public.result_imports where id = (select id from made where name = 'to-unmatch')), 'needs_match', 'the taken-back file waits for a match again');
select is((select patient_id::text from public.result_imports where id = (select id from made where name = 'to-unmatch')), null, 'under no patient');
select is((select d.storage_path from public.documents d join public.result_imports i on i.document_id = d.id where i.id = (select id from made where name = 'to-unmatch')), 'unmatched/lab-11b.pdf', 'stored as waiting');

-- A file that a report was made from is left alone.
update public.result_imports set lab_report_id = (select id from public.lab_reports limit 1), status = 'confirmed' where id = (select id from made where name = 'matched');
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.reject_lab_file((select id from made where name = 'matched'), 'Changed my mind') $$, '22023', null, 'a file with values entered cannot be turned away');
select throws_ok($$ select public.unmatch_lab_file((select id from made where name = 'matched'), 'unmatched/lab-1.pdf') $$, '22023', null, 'nor taken back');
reset role;

-- A matched file that staff registered, not a lab, is part of the patient's record and is left alone.
update public.result_imports set source_provider = null, source_report_id = null, lab_report_id = null, status = 'matched' where id = (select id from made where name = 'matched');
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.reject_lab_file((select id from made where name = 'matched'), 'Not a lab file') $$, '22023', null, 'a matched file a lab did not send cannot be turned away');
reset role;

select ok(not has_function_privilege('anon', 'public.reject_lab_file(uuid, text)', 'execute'), 'anon cannot turn a file away');
select ok(not has_function_privilege('anon', 'public.unmatch_lab_file(uuid, text)', 'execute'), 'nor take one back');

-- 5. Keeping lab files ----------------------------------------------------------------------------
-- A file waiting for a match is kept however old; one turned away is removed after 30 days.
-- The state here: 'waiting' was matched earlier, 'to-reject' and 'to-unmatch' are in section 4,
-- 'matched' is a staff-registered file now. Make fresh ones for retention.

select pg_temp.service();
select lives_ok($$ insert into made select 'old-waiting', import_id from public.receive_lab_file('acme-labs', 'R-20', null, 'unmatched/lab-20.pdf', 'Old', 'Old Waiting', 'old@example.test', '1970-01-01', null, null) $$, 'an old waiting file');
select lives_ok($$ insert into made select 'new-waiting', import_id from public.receive_lab_file('acme-labs', 'R-21', null, 'unmatched/lab-21.pdf', 'New', 'New Waiting', 'new@example.test', '1971-01-01', null, null) $$, 'a recent waiting file');
select lives_ok($$ insert into made select 'old-entered', import_id from public.receive_lab_file('acme-labs', 'R-22', 'd0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001/lab-22.pdf', 'Entered', 'Eleanor Hart', 'eleanor.hart@example.test', '1974-03-14', null, null) $$, 'a matched file');
reset role;

update public.result_imports set received_at = now() - interval '31 days' where id in (select id from made where name = 'old-waiting');
update public.result_imports set received_at = now() - interval '5 days' where id in (select id from made where name = 'new-waiting');
update public.result_imports set status = 'confirmed' where id in (select id from made where name = 'old-entered');
-- A file turned away 31 days ago, and one turned away a day ago.
update public.result_imports set rejected_at = now() - interval '31 days' where id in (select id from made where name = 'to-reject');

select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select * from public.stale_lab_files(30) $$, '42501', null, 'a PA cannot ask which files are due');
select throws_ok($$ select public.finish_lab_purge(array[gen_random_uuid()], 30) $$, '42501', null, 'nor finish a purge');
select throws_ok($$ select public.clear_entered_lab_details() $$, '42501', null, 'nor clear details');
reset role;

select pg_temp.service();
select is((select count(*)::int from public.stale_lab_files(30) where import_id = (select id from made where name = 'old-waiting')), 0, 'an old waiting file is kept');
select is((select count(*)::int from public.stale_lab_files(30) where import_id = (select id from made where name = 'to-reject')), 1, 'one turned away long ago is due');
select is((select count(*)::int from public.stale_lab_files(30) where import_id = (select id from made where name = 'new-waiting')), 0, 'a recent one is not');
select is((select count(*)::int from public.stale_lab_files(30) where import_id = (select id from made where name = 'old-entered')), 0, 'nor is a file that has become a report');
select is((select count(*)::int from public.stale_lab_files(30) where import_id = (select id from made where name = 'to-unmatch')), 0, 'nor one that waits but arrived today');

select is(public.finish_lab_purge(array[(select id from made where name = 'new-waiting')], 30), 0, 'a file that is not due is left alone, even when named');
select is(public.finish_lab_purge(array[(select id from made where name = 'old-waiting'), (select id from made where name = 'to-reject')], 30), 1, 'only the turned-away file is finished');
select is(public.finish_lab_purge(array[(select id from made where name = 'old-waiting')], 30), 0, 'and only once');
select is(public.clear_entered_lab_details(), 1, 'the details of a file with entered values are cleared');
select is(public.clear_entered_lab_details(), 0, 'and only once');
reset role;

select is((select status::text from public.result_imports where id = (select id from made where name = 'old-waiting')), 'needs_match', 'the old waiting file still waits');
select ok((select d.file_removed_at is null from public.documents d join public.result_imports i on i.document_id = d.id where i.id = (select id from made where name = 'old-waiting')), 'with its PDF');
select ok((select source_name is not null from public.result_imports where id = (select id from made where name = 'old-waiting')), 'and what the lab said, to match it by');
select ok((select source_name is null and source_email is null and source_date_of_birth is null from public.result_imports where id = (select id from made where name = 'to-reject')), 'the turned-away file loses the lab''s details');
select ok((select d.file_removed_at is not null and d.archived_at is not null from public.documents d join public.result_imports i on i.document_id = d.id where i.id = (select id from made where name = 'to-reject')), 'its document is marked removed and archived, not deleted');
select is((select source_report_id from public.result_imports where id = (select id from made where name = 'to-reject')), 'R-10', 'the report id stays, so a resend is still a duplicate');
select ok((select source_name is not null from public.result_imports where id = (select id from made where name = 'new-waiting')), 'a recent file keeps what the lab said');
select ok((select source_name is null and source_email is null from public.result_imports where id = (select id from made where name = 'old-entered')), 'a file with values entered loses what the lab said');
select ok((select d.file_removed_at is null from public.documents d join public.result_imports i on i.document_id = d.id where i.id = (select id from made where name = 'old-entered')), 'but keeps its PDF');
select is((select rejection_reason from public.result_imports where id = (select id from made where name = 'to-reject')), 'Not a patient of ours', 'a reason given by a person is not overwritten');

-- A rejected file that sits under a patient is never purged.
update public.result_imports set patient_id = 'd0000000-0000-4000-8000-000000000001', received_at = now() - interval '40 days', rejected_at = now() - interval '40 days', status = 'rejected' where id = (select id from made where name = 'new-waiting');
select pg_temp.service();
select is((select count(*)::int from public.stale_lab_files(30) where import_id = (select id from made where name = 'new-waiting')), 0, 'a turned-away file under a patient is not due');
reset role;

select ok(not has_function_privilege('authenticated', 'public.stale_lab_files(int)', 'execute'), 'a signed-in person cannot list due files');
select ok(not has_function_privilege('anon', 'public.finish_lab_purge(uuid[], int)', 'execute'), 'anon cannot finish a purge');
select ok(has_function_privilege('service_role', 'public.clear_entered_lab_details()', 'execute'), 'server code can clear details');

select * from finish();
rollback;
