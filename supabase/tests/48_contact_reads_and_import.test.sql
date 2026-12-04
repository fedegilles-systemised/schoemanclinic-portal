-- Contacts' read markers and unread count, and the automatic history import's place.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.contact_message_reads'::regclass), 'row-level security is on and forced');
select ok(not has_table_privilege('authenticated', 'public.contact_message_reads', 'insert'), 'markers are not written directly');
select ok(not has_function_privilege('authenticated', 'public.save_ghl_import(bigint, boolean)', 'execute'), 'only the server moves the import on');
select ok(not has_function_privilege('anon', 'public.contact_unread_count()', 'execute'), 'nobody signed out counts');

insert into public.patient_messages (ghl_contact_id, ghl_message_id, channel, direction, body, sent_at)
values ('ghl_lead_test48', 'msg_test48', 'email', 'inbound', 'Hello', now() - interval '1 hour');

select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select ok(public.contact_unread_count() >= 1, 'a new message from a lead counts as unread');
select lives_ok($$ select public.mark_contact_messages_read('ghl_lead_test48') $$, 'opening it marks it read');
select is((select count(*)::int from public.contact_message_reads where ghl_contact_id = 'ghl_lead_test48'), 1, 'the PA sees their own marker');
select throws_ok($$ select public.mark_contact_messages_read('not a contact id!') $$, '22023', null, 'only a real contact id is accepted');
select ok(not has_function_privilege('authenticated', 'public.ghl_import_state()', 'execute'), 'staff cannot read the import directly');
reset role;

select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select is(public.contact_unread_count(), 0, 'a doctor does not count contacts');
select throws_ok($$ select public.mark_contact_messages_read('ghl_lead_test48') $$, '42501', null, 'nor opens them');
select is((select count(*)::int from public.contact_message_reads), 0, 'and reads nobody else''s markers');
reset role;

-- A team member leaves: an admin switches their account off, never their own.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok($$ select public.set_team_member_suspended('a0000000-0000-4000-8000-000000000004', true) $$, '42501', null, 'a PA cannot switch accounts off');
select is((select count(*)::int from public.list_team_members()), 0, 'nor list the team');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000006');
select throws_ok($$ select public.set_team_member_suspended('a0000000-0000-4000-8000-000000000006', true) $$, '22023', null, 'an admin cannot switch themselves off');
select throws_ok($$ select public.set_team_member_suspended('a0000000-0000-4000-8000-000000000011', true) $$, '22023', null, 'nor a patient');
select lives_ok($$ select public.set_team_member_suspended('a0000000-0000-4000-8000-000000000004', true) $$, 'an admin switches a PA off');
select ok((select suspended from public.list_team_members() where profile_id = 'a0000000-0000-4000-8000-000000000004'), 'and the list shows it');
reset role;
select is((select status::text from public.profiles where id = 'a0000000-0000-4000-8000-000000000004'), 'suspended', 'the account is suspended');

select * from finish();
rollback;
