-- Letters tied to their appointment, and letters emailed to a patient's GP.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.letter_deliveries'::regclass), 'row-level security is on and forced');
select ok(not has_table_privilege('authenticated', 'public.letter_deliveries', 'insert'), 'sendings are not written directly');
select ok(not has_table_privilege('authenticated', 'public.letter_deliveries', 'delete'), 'sendings are never deleted');
select ok(not has_function_privilege('anon', 'public.start_letter_to_gp(uuid)', 'execute'), 'nobody signed out can send');

-- A letter for another patient's appointment is refused; one for their own is kept with it.
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select throws_ok($$
  insert into public.letters (patient_id, author_id, appointment_id, title, content)
  values ('d0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'Wrong', '{}')
$$, '22023', null, 'a letter cannot follow another patient''s appointment');
insert into public.letters (id, patient_id, author_id, appointment_id, title, content)
values ('e9100000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001',
  'f0000000-0000-4000-8000-000000000001', 'Your consultation', '{"greeting": "Dear Patient,", "summary": "Thank you for coming in."}');
select lives_ok($$ select public.sign_letter('e9100000-0000-4000-8000-000000000001') $$, 'the author signs it');
reset role;
select is(
  (select status from public.appointment_actions where appointment_id = 'f0000000-0000-4000-8000-000000000001' and kind = 'letter'),
  'done',
  'signing ticks the appointment''s letter step'
);

-- The GP address must be NHS mail.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ update public.patient_profiles set gp_email = 'someone@example.test' where id = 'd0000000-0000-4000-8000-000000000002' $$, '23514', null, 'only an nhs.net address');
reset role;

-- Sending to the GP needs the patient's agreement and an email.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select * from public.start_letter_to_gp('e9100000-0000-4000-8000-000000000001') $$, '22023', null, 'not without the patient''s agreement');
update public.patient_profiles set gp_practice = 'Fictional Surgery', gp_email = 'fictional.practice@nhs.net', gp_letters_consent = true
where id = 'd0000000-0000-4000-8000-000000000002';
select is((select gp_email from public.start_letter_to_gp('e9100000-0000-4000-8000-000000000001')), 'fictional.practice@nhs.net', 'a PA starts the sending once agreed');
select throws_ok($$ select * from public.start_letter_to_gp('e9100000-0000-4000-8000-000000000001') $$, '23505', null, 'not twice');
reset role;

select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select throws_ok(
  $$ select public.finish_letter_to_gp((select id from public.letter_deliveries where letter_id = 'e9100000-0000-4000-8000-000000000001'), true) $$,
  '42501', null, 'only the person who started it finishes it'
);
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select lives_ok($$ select public.finish_letter_to_gp((select id from public.letter_deliveries where letter_id = 'e9100000-0000-4000-8000-000000000001'), true) $$, 'the PA marks it sent');
reset role;
select ok((select sent_at is not null from public.letter_deliveries where letter_id = 'e9100000-0000-4000-8000-000000000001'), 'kept as sent');

-- Patients and other roles cannot.
select pg_temp.become('a0000000-0000-4000-8000-000000000011');
select is((select count(*)::int from public.letter_deliveries), 0, 'a patient reads no sendings');
select throws_ok($$ select * from public.start_letter_to_gp('e9100000-0000-4000-8000-000000000001') $$, '42501', null, 'a patient cannot send');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000005');
select throws_ok($$ select * from public.start_letter_to_gp('e9100000-0000-4000-8000-000000000001') $$, '42501', null, 'nor a longevity coach');
reset role;

select * from finish();
rollback;
