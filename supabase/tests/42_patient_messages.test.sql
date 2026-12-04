-- Patient messages synced with GoHighLevel. Ids from supabase/seed.sql: Gina (doctor) a..01, Priya
-- (PA) a..03, admin a..06, Eleanor (patient) a..11 with record d..01 and contact ghl_contact_demo_eh.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;
create function pg_temp.become_server() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{}', true);
  set local role service_role;
end;
$$;
create temp table other as select id from public.patient_profiles where ghl_contact_id is null and archived_at is null and user_id is distinct from 'a0000000-0000-4000-8000-000000000003' limit 1;
grant select on other to authenticated, service_role;

-- The server stores a patient's messages once each, and an unknown sender's as unmatched.
select pg_temp.become_server();
select is(public.store_ghl_messages('ghl_contact_demo_eh', '[
  {"id":"m1","conversation":"c1","channel":"whatsapp","direction":"inbound","body":"Can I move my appointment?","sent_at":"2026-12-04T09:00:00Z"},
  {"id":"m2","conversation":"c1","channel":"email","direction":"outbound","subject":"Your results","body":"They are ready.","sent_at":"2026-12-04T09:05:00Z","sent_by":"a0000000-0000-4000-8000-000000000003"},
  {"id":"m3","channel":"sms-call","direction":"inbound","body":"x","sent_at":"2026-12-04T09:06:00Z"}
]'::jsonb), 2, 'two messages stored, anything else skipped');
select is(public.store_ghl_messages('ghl_contact_demo_eh', '[{"id":"m1","channel":"whatsapp","direction":"inbound","body":"Can I move my appointment?","sent_at":"2026-12-04T09:00:00Z"}]'::jsonb), 0, 'a message is stored once');
select is(public.store_ghl_messages('ghl_lead_1', '[{"id":"m9","channel":"email","direction":"inbound","body":"Do you offer HRT?","from":"Sam Lead <sam@example.test>","sent_at":"2026-12-04T10:00:00Z"}]'::jsonb), 1, 'a stranger''s reply is stored');
select ok(public.ghl_synced_at('ghl_contact_demo_eh') is not null, 'the fetch time is kept');
reset role;
select is((select patient_id from public.patient_messages where ghl_message_id = 'm1'), 'd0000000-0000-4000-8000-000000000001'::uuid, 'matched to the patient by contact');
select ok((select patient_id is null and sender_label is not null from public.patient_messages where ghl_message_id = 'm9'), 'the stranger''s is unmatched, with who sent it');
select is((select metadata ->> 'system' from public.audit_log where entity = 'patient_messages' order by created_at desc limit 1), 'ghl-sync', 'in the audit log as the sync job');

-- Signed-in people cannot write messages or call the server's functions.
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.store_ghl_messages('ghl_contact_demo_eh', '[]'::jsonb) $$, '42501', null, 'staff cannot store messages');
select throws_ok($$ insert into public.patient_messages (ghl_contact_id, ghl_message_id, channel, direction, sent_at) values ('x', 'y', 'email', 'inbound', now()) $$, '42501', null, 'nor write them directly');

-- The team reads a patient's messages; unmatched ones are for PAs and admins.
select is((select count(*)::int from public.patient_messages where patient_id = 'd0000000-0000-4000-8000-000000000001'), 2, 'a doctor reads the patient''s messages');
select is((select count(*)::int from public.patient_messages where patient_id is null), 0, 'but not unmatched ones');
select is((select unread from public.patient_message_inbox() where patient_id = 'd0000000-0000-4000-8000-000000000001'), 1, 'one reply is unread');
select lives_ok($$ select public.mark_patient_messages_read('d0000000-0000-4000-8000-000000000001') $$, 'opening the conversation');
select is((select unread from public.patient_message_inbox() where patient_id = 'd0000000-0000-4000-8000-000000000001'), 0, 'marks it read');
select throws_ok($$ select public.link_unmatched_contact('ghl_lead_1', (select id from other)) $$, '42501', null, 'a doctor cannot link a sender');
reset role;

select pg_temp.become('a0000000-0000-4000-8000-000000000011');
select is((select count(*)::int from public.patient_messages), 0, 'a patient does not read the clinic''s copy');
select is((select count(*)::int from public.patient_message_inbox()), 0, 'nor the inbox');
reset role;

-- A PA links an unknown sender to a patient, which brings their messages, and later ones, with them.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select is((select count(*)::int from public.patient_messages where patient_id is null), 1, 'a PA sees the unmatched message');
select throws_ok($$ select public.link_unmatched_contact('ghl_lead_1', 'd0000000-0000-4000-8000-000000000001') $$, '22023', null, 'not to a patient linked to another contact');
select lives_ok($$ select public.link_unmatched_contact('ghl_lead_1', (select id from other)) $$, 'linked');
reset role;
select is((select ghl_contact_id from public.patient_profiles where id = (select id from other)), 'ghl_lead_1', 'the patient takes the contact');
select is((select patient_id from public.patient_messages where ghl_message_id = 'm9'), (select id from other), 'and the message');
select pg_temp.become_server();
select lives_ok($$ select public.store_ghl_messages('ghl_lead_1', '[{"id":"m10","channel":"whatsapp","direction":"inbound","body":"Thanks","sent_at":"2026-12-04T11:00:00Z"}]'::jsonb) $$, 'a later message');
reset role;
select is((select patient_id from public.patient_messages where ghl_message_id = 'm10'), (select id from other), 'goes straight to the patient');

-- Dismissing keeps the messages, out of the list.
select pg_temp.become_server();
select lives_ok($$ select public.store_ghl_messages('ghl_lead_2', '[{"id":"m20","channel":"email","direction":"inbound","body":"Unsubscribe","sent_at":"2026-12-04T12:00:00Z"}]'::jsonb) $$, 'another stranger');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000006');
select lives_ok($$ select public.dismiss_unmatched_contact('ghl_lead_2') $$, 'an admin dismisses it');
select is((select count(*)::int from public.patient_messages where patient_id is null and archived_at is null), 0, 'it leaves the list');
reset role;
select is((select count(*)::int from public.patient_messages where ghl_message_id = 'm20'), 1, 'but is kept');

-- A wrong link is undone by a PA: the contact and its messages go back to unmatched.
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.unlink_patient_contact((select id from other)) $$, '42501', null, 'a doctor cannot unlink');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select lives_ok($$ select public.unlink_patient_contact((select id from other)) $$, 'a PA unlinks');
reset role;
select ok((select ghl_contact_id is null from public.patient_profiles where id = (select id from other)), 'the patient loses the contact');
select is((select count(*)::int from public.patient_messages where ghl_contact_id = 'ghl_lead_1' and patient_id is null and archived_at is null), 2, 'its messages are unmatched again');

-- The server's helpers are not for signed-in people.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select * from public.known_ghl_messages(array['m1']) $$, '42501', null, 'staff cannot list stored message ids');
select throws_ok($$ select public.ghl_synced_at('ghl_contact_demo_eh') $$, '42501', null, 'or read fetch times');
reset role;

select ok(not has_function_privilege('anon', 'public.store_ghl_messages(text, jsonb)', 'execute'), 'nobody signed out stores messages');

select * from finish();
rollback;
