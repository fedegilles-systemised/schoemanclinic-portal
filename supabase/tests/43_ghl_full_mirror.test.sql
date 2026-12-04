-- The full GoHighLevel mirror: every channel, sync times, and dismissed contacts staying dismissed.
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

select pg_temp.become_server();
select is(public.store_ghl_messages('ghl_contact_demo_eh', '[
  {"id":"f1","channel":"facebook","direction":"inbound","body":"Hello from Facebook","sent_at":"2026-12-04T09:00:00Z"},
  {"id":"f2","channel":"instagram","direction":"inbound","body":"Hi","sent_at":"2026-12-04T09:01:00Z"},
  {"id":"f3","channel":"live_chat","direction":"inbound","body":"Website chat","sent_at":"2026-12-04T09:02:00Z"},
  {"id":"f4","channel":"google","direction":"inbound","body":"Opening hours?","sent_at":"2026-12-04T09:03:00Z"},
  {"id":"f5","channel":"call","direction":"outbound","body":"","sent_at":"2026-12-04T09:04:00Z"},
  {"id":"f6","channel":"tiktok","direction":"inbound","body":"x","sent_at":"2026-12-04T09:05:00Z"}
]'::jsonb), 5, 'every GoHighLevel channel is stored, and nothing else');
select is((select count(*)::int from public.ghl_sync_times(array['ghl_contact_demo_eh', 'nobody'])), 1, 'the server reads when contacts were fetched');
reset role;

select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select is((select preview from public.patient_message_inbox() where patient_id = 'd0000000-0000-4000-8000-000000000001'), 'Phone call', 'a call is previewed as a phone call');
select is((select unread from public.patient_message_inbox() where patient_id = 'd0000000-0000-4000-8000-000000000001'), 4, 'calls do not count as unread');
select throws_ok($$ select * from public.ghl_sync_times(array['ghl_contact_demo_eh']) $$, '42501', null, 'staff cannot read fetch times');
reset role;

-- A dismissed contact stays dismissed as messages arrive.
select pg_temp.become_server();
select lives_ok($$ select public.store_ghl_messages('ghl_lead_x', '[{"id":"l1","channel":"email","direction":"inbound","body":"Offer","sent_at":"2026-12-04T10:00:00Z"}]'::jsonb) $$, 'a lead''s message');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000006');
select lives_ok($$ select public.dismiss_unmatched_contact('ghl_lead_x') $$, 'dismissed');
reset role;
select pg_temp.become_server();
select lives_ok($$ select public.store_ghl_messages('ghl_lead_x', '[{"id":"l2","channel":"email","direction":"inbound","body":"Another offer","sent_at":"2026-12-04T11:00:00Z"}]'::jsonb) $$, 'another from them');
reset role;
select ok((select archived_at is not null from public.patient_messages where ghl_message_id = 'l2'), 'stays dismissed');

-- A dismissal can be undone, and a contact who turns out to be a patient brings everything.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select lives_ok($$ select public.restore_dismissed_contact('ghl_lead_x') $$, 'a PA restores a dismissed contact');
select is((select count(*)::int from public.patient_messages where ghl_contact_id = 'ghl_lead_x' and archived_at is null), 2, 'its messages are back');
select lives_ok($$ select public.dismiss_unmatched_contact('ghl_lead_x') $$, 'dismissed again');
select lives_ok($$ select public.link_unmatched_contact('ghl_lead_x', (select id from public.patient_profiles where ghl_contact_id is null and archived_at is null and user_id is distinct from 'a0000000-0000-4000-8000-000000000003' limit 1)) $$, 'then linked to a patient');
reset role;
select is((select count(*)::int from public.patient_messages where ghl_contact_id = 'ghl_lead_x' and patient_id is not null and archived_at is null), 2, 'all their messages join the record');

-- One GoHighLevel check at a time; the server keeps how far a history has come.
select pg_temp.become_server();
select ok(public.claim_ghl_mirror_run(90), 'the first check goes ahead');
select ok(not public.claim_ghl_mirror_run(90), 'a second within the gap does not');
select lives_ok($$ select public.save_ghl_backfill('ghl_contact_demo_eh', '{"c1":"m50"}'::jsonb, false) $$, 'progress saved');
select is((select backfill ->> 'c1' from public.ghl_sync_times(array['ghl_contact_demo_eh'])), 'm50', 'and read back');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.claim_ghl_mirror_run(90) $$, '42501', null, 'staff cannot claim the check directly');
reset role;

select * from finish();
rollback;
