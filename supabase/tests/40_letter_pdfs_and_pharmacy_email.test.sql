-- Sharing a letter's PDF behind the release gate, and prescriptions emailed to pharmacies. Seed: Gina
-- (doctor a..01, on Eleanor's care team), Priya (PA a..03), admin a..06, Eleanor patient d..01 (account a..11).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

create temp table ids as select
  (select id from public.staff_profiles where user_id = 'a0000000-0000-4000-8000-000000000001') as gina,
  (select id from public.pharmacies where name = 'Specialist Pharmacy') as pharmacy;
grant select on ids to public;
update public.staff_profiles set gmc_number = '1234567', signature_path = 'a0000000-0000-4000-8000-000000000001/signature' where id = (select gina from ids);
update public.patient_profiles set address_line1 = '1 Example Road' where id = 'd0000000-0000-4000-8000-000000000001';
insert into public.lab_reports (id, patient_id, status) values ('f4000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'awaiting_review');
insert into public.letters (id, patient_id, author_id, title, content) values
  ('f4000000-0000-4000-8000-0000000000a1', 'd0000000-0000-4000-8000-000000000001', (select gina from ids), 'With results', '{"blood_results": "Ferritin low"}'),
  ('f4000000-0000-4000-8000-0000000000a2', 'd0000000-0000-4000-8000-000000000001', (select gina from ids), 'Plan only', '{"next_steps": "Rest"}'),
  ('f4000000-0000-4000-8000-0000000000a3', 'd0000000-0000-4000-8000-000000000001', (select gina from ids), 'Draft', '{"next_steps": "Rest"}');
insert into storage.objects (bucket_id, name, owner_id) values
  ('documents', 'd0000000-0000-4000-8000-000000000001/f4000000-0000-4000-8000-0000000000c1.pdf', 'a0000000-0000-4000-8000-000000000001'),
  ('documents', 'd0000000-0000-4000-8000-000000000001/f4000000-0000-4000-8000-0000000000c2.pdf', 'a0000000-0000-4000-8000-000000000003');
select throws_ok($$ update public.staff_profiles set signature_path = 'a0000000-0000-4000-8000-000000000001/../../identity/x' where id = (select gina from ids) $$, '23514', null, 'a signature is only ever the owner''s one file');
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select public.sign_letter('f4000000-0000-4000-8000-0000000000a1');
select public.sign_letter('f4000000-0000-4000-8000-0000000000a2');

select throws_ok($$ insert into public.documents (patient_id, kind, title, storage_path, source, uploaded_by, letter_id) values ('d0000000-0000-4000-8000-000000000001', 'letter', 'Letter', 'd0000000-0000-4000-8000-000000000001/x.pdf', 'staff_upload', 'a0000000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-0000000000a2') $$, '42501', null, 'nobody files a letter by hand');
select throws_ok($$ select public.share_letter('f4000000-0000-4000-8000-0000000000a1', 'd0000000-0000-4000-8000-000000000001/f4000000-0000-4000-8000-0000000000c1.pdf', true) $$, '22023', null, 'a letter about results waits for the release');
select throws_ok($$ select public.share_letter('f4000000-0000-4000-8000-0000000000a3', 'd0000000-0000-4000-8000-000000000001/f4000000-0000-4000-8000-0000000000c1.pdf', true) $$, '22023', 'Only a signed letter of this patient can be filed this way.', 'a draft is never filed');
select throws_ok($$ select public.share_letter('f4000000-0000-4000-8000-0000000000a2', 'd0000000-0000-4000-8000-000000000001/f4000000-0000-4000-8000-0000000000c1.pdf') $$, '22023', null, 'while a report waits, a doctor confirms');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.share_letter('f4000000-0000-4000-8000-0000000000a2', 'd0000000-0000-4000-8000-000000000001/f4000000-0000-4000-8000-0000000000c2.pdf', true) $$, '22023', null, 'a PA cannot confirm for them');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.share_letter('f4000000-0000-4000-8000-0000000000a2', 'd0000000-0000-4000-8000-000000000001/f4000000-0000-4000-8000-0000000000c2.pdf', true) $$, '22023', 'The file was not uploaded.', 'only a file they uploaded');
select lives_ok($$ select public.share_letter('f4000000-0000-4000-8000-0000000000a2', 'd0000000-0000-4000-8000-000000000001/f4000000-0000-4000-8000-0000000000c1.pdf', true) $$, 'a doctor who confirms shares it');
select throws_ok($$ select public.share_letter('f4000000-0000-4000-8000-0000000000a2', 'd0000000-0000-4000-8000-000000000001/f4000000-0000-4000-8000-0000000000c1.pdf', true) $$, '23505', null, 'once');
select lives_ok($$ update public.documents set shared_with_patient = false where letter_id = 'f4000000-0000-4000-8000-0000000000a2' $$, 'it can be taken back');
select throws_ok($$ update public.documents set shared_with_patient = true where letter_id = 'f4000000-0000-4000-8000-0000000000a2' $$, '22023', null, 'and not shared again while a report waits');
reset role;

-- Emailed prescriptions
insert into public.repeat_requests (id, patient_id, requested_by, status, has_future_appointment)
values ('f4000000-0000-4000-8000-0000000000b1', 'd0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000011', 'approved', true);
create temp table items as select '[{"name": "Example medicine", "directions": "One daily", "quantity": "28"}]'::jsonb as i;
grant select on items to public;

select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.create_pharmacy_prescription('f4000000-0000-4000-8000-0000000000b1', (select pharmacy from ids), (select i from items)) $$, '42501', null, 'a PA writes no prescription');
update public.pharmacies set email = 'pa@example.test' where name = 'Specialist Pharmacy';
reset role;
select is((select email from public.pharmacies where name = 'Specialist Pharmacy'), null, 'a PA changes no pharmacy address');
select pg_temp.become('a0000000-0000-4000-8000-000000000006');
update public.pharmacies set email = 'pharmacy@example.test' where name = 'Specialist Pharmacy';
reset role;
select is((select email from public.pharmacies where name = 'Specialist Pharmacy'), 'pharmacy@example.test', 'an admin does');

select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.create_pharmacy_prescription('f4000000-0000-4000-8000-0000000000b1', (select pharmacy from ids), '[{"name": "x"}]') $$, '22023', 'Give each medicine its name, directions and quantity.', 'each line is complete');
select lives_ok($$ select public.create_pharmacy_prescription('f4000000-0000-4000-8000-0000000000b1', (select pharmacy from ids), (select i from items)) $$, 'the care team doctor writes it');
select throws_ok($$ select public.create_pharmacy_prescription('f4000000-0000-4000-8000-0000000000b1', (select pharmacy from ids), (select i from items)) $$, '23505', null, 'one at a time');
select throws_ok($$ update public.pharmacy_prescriptions set pharmacy_email = 'other@example.test' $$, '42501', null, 'it cannot be rewritten');
select throws_ok($$ select public.start_signaturerx_send('f4000000-0000-4000-8000-0000000000b1', 'create', 'a0000000-0000-4000-8000-000000000001') $$, '42501', null, 'signed-in people do not start a SignatureRx send');
reset role;
select throws_ok($$ select public.start_signaturerx_send('f4000000-0000-4000-8000-0000000000b1', 'create', 'a0000000-0000-4000-8000-000000000001') $$, '23505', null, 'nor does SignatureRx take one already emailed');
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.finish_pharmacy_prescription((select id from public.pharmacy_prescriptions where repeat_request_id = 'f4000000-0000-4000-8000-0000000000b1'), true) $$, '22023', null, 'nothing is sent before its copy is filed');
insert into public.documents (patient_id, kind, title, storage_path, source, uploaded_by) values ('d0000000-0000-4000-8000-000000000001', 'other', 'Copy', 'd0000000-0000-4000-8000-000000000001/copy.pdf', 'staff_upload', 'a0000000-0000-4000-8000-000000000001');
select lives_ok($$ select public.attach_pharmacy_copy((select id from public.pharmacy_prescriptions where repeat_request_id = 'f4000000-0000-4000-8000-0000000000b1'), (select id from public.documents where storage_path = 'd0000000-0000-4000-8000-000000000001/copy.pdf')) $$, 'the copy is filed');
select throws_ok($$ update public.documents set shared_with_patient = true where storage_path = 'd0000000-0000-4000-8000-000000000001/copy.pdf' $$, '22023', null, 'and never shared');
select lives_ok($$ select public.finish_pharmacy_prescription((select id from public.pharmacy_prescriptions where repeat_request_id = 'f4000000-0000-4000-8000-0000000000b1'), true) $$, 'and is marked sent');
select throws_ok($$ select public.finish_pharmacy_prescription((select id from public.pharmacy_prescriptions where repeat_request_id = 'f4000000-0000-4000-8000-0000000000b1'), false) $$, '22023', null, 'once');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000011');
select is((select count(*)::int from public.pharmacy_prescriptions), 0, 'a patient reads none of this table');
select is((select count(*)::int from public.pharmacies), 0, 'nor the pharmacies');
reset role;

select * from finish();
rollback;
