-- Team messages. Ids from supabase/seed.sql: Gina (doctor) a..01, Priya (PA) a..03, admin a..06,
-- Nora (nurse) a..07, Eleanor (patient) a..11.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;
create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;

-- An open channel, a private channel and a direct message.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
insert into ids values ('open', public.create_chat_channel('Front Desk', 'Daily admin', false, '{}'));
insert into ids values ('private', public.create_chat_channel('doctors-only', null, true, array['a0000000-0000-4000-8000-000000000001'::uuid]));
insert into ids values ('dm', public.open_direct_message(array['a0000000-0000-4000-8000-000000000001'::uuid]));
select is(public.open_direct_message(array['a0000000-0000-4000-8000-000000000001'::uuid]), (select id from ids where name = 'dm'), 'the same people reopen the same direct message');
select is((select name from public.chat_channels where id = (select id from ids where name = 'open')), 'front-desk', 'a channel name is tidied');
select throws_ok($$ select public.create_chat_channel('front-desk', null, false, '{}') $$, '23505', null, 'names are unique');
select throws_ok($$ select public.create_chat_channel('x', null, false, array['a0000000-0000-4000-8000-000000000011'::uuid]) $$, '22023', null, 'a patient cannot be added');
insert into ids values ('m1', public.post_chat_message((select id from ids where name = 'dm'), 'Can you call SC-004821 back?', null, array['a0000000-0000-4000-8000-000000000001'::uuid], null));
insert into ids values ('p1', public.post_chat_message((select id from ids where name = 'private'), 'Private note', null, null, null));
insert into ids values ('o1', public.post_chat_message((select id from ids where name = 'open'), 'Morning all', null, null, null));
reset role;

select ok(exists (select 1 from public.notifications where user_id = 'a0000000-0000-4000-8000-000000000001' and title = 'You were mentioned'), 'a mention tells the colleague');
-- One test transaction shares one clock, so the reader's marker is moved back to before the message.
update public.chat_members set last_read_at = now() - interval '1 minute' where user_id = 'a0000000-0000-4000-8000-000000000001';

-- Direct messages and private channels are for their members only, admins included.
select pg_temp.become('a0000000-0000-4000-8000-000000000006');
select is((select count(*)::int from public.chat_messages where channel_id = (select id from ids where name = 'dm')), 0, 'an admin cannot read a direct message between others');
select is((select count(*)::int from public.chat_messages where channel_id = (select id from ids where name = 'private')), 0, 'an admin cannot read a private channel they are not in');
select is((select count(*)::int from public.chat_channels where id in (select id from ids where name in ('dm', 'private'))), 0, 'nor see that they exist');
select is((select count(*)::int from public.chat_messages where channel_id = (select id from ids where name = 'open')), 1, 'every staff member reads an open channel');
select throws_ok($$ select public.post_chat_message((select id from ids where name = 'open'), 'Hi', null, null, null) $$, '42501', null, 'but posts only after joining');
select lives_ok($$ select public.join_chat_channel((select id from ids where name = 'open')) $$, 'joining an open channel');
select lives_ok($$ select public.post_chat_message((select id from ids where name = 'open'), 'Hi', null, null, null) $$, 'then posting');
select throws_ok($$ select public.join_chat_channel((select id from ids where name = 'private')) $$, '42501', null, 'a private channel cannot be joined');
select throws_ok($$ select public.post_chat_message((select id from ids where name = 'dm'), 'Hi', null, null, null) $$, '42501', null, 'nor a direct message written in');
select throws_ok($$ select public.add_chat_members((select id from ids where name = 'private'), array['a0000000-0000-4000-8000-000000000006'::uuid]) $$, '42501', null, 'nobody adds themselves to a private channel');
select throws_ok($$ insert into public.chat_messages (channel_id, author_id, body) values ((select id from ids where name = 'dm'), 'a0000000-0000-4000-8000-000000000006', 'x') $$, '42501', null, 'messages are written only through the functions');
reset role;

select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.chat_messages where channel_id = (select id from ids where name = 'dm')), 1, 'the other person in the direct message reads it');
select is((select unread from public.my_chat_conversations() where channel_id = (select id from ids where name = 'dm')), 1, 'and sees it as unread');
select lives_ok($$ select public.mark_chat_read((select id from ids where name = 'dm')) $$, 'marking it read');
select is((select unread from public.my_chat_conversations() where channel_id = (select id from ids where name = 'dm')), 0, 'clears the count');
select is((select people from public.my_chat_conversations() where channel_id = (select id from ids where name = 'dm')), 'Priya Shah', 'a direct message is named after the others in it');
select lives_ok($$ select public.post_chat_message((select id from ids where name = 'dm'), 'Will do', (select id from ids where name = 'm1'), null, null) $$, 'a reply in a thread');
select throws_ok($$ select public.edit_chat_message((select id from ids where name = 'm1'), 'changed') $$, '42501', null, 'nobody edits another person''s message');
select throws_ok($$ select public.remove_chat_message((select id from ids where name = 'm1')) $$, '42501', null, 'or removes it');
select lives_ok($$ select public.toggle_chat_reaction((select id from ids where name = 'm1'), 'done') $$, 'a reaction');
select is((select count(*)::int from public.chat_reactions where message_id = (select id from ids where name = 'm1') and removed_at is null), 1, 'is shown');
select lives_ok($$ select public.toggle_chat_reaction((select id from ids where name = 'm1'), 'done') $$, 'taken back');
select is((select count(*)::int from public.chat_reactions where message_id = (select id from ids where name = 'm1') and removed_at is null), 0, 'is hidden');
select throws_ok($$ select public.toggle_chat_reaction((select id from ids where name = 'm1'), 'party') $$, '23514', null, 'only the fixed reactions');
select throws_ok($$ select public.leave_chat_channel((select id from ids where name = 'dm')) $$, '22023', null, 'a direct message cannot be left');
reset role;

-- Editing and removing keep the earlier text out of sight.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select lives_ok($$ select public.edit_chat_message((select id from ids where name = 'm1'), 'Can you call them back?') $$, 'the author edits');
select lives_ok($$ select public.remove_chat_message((select id from ids where name = 'p1')) $$, 'and removes');
select is((select body from public.chat_messages where id = (select id from ids where name = 'p1')), '', 'a removed message shows no text');
select throws_ok($$ select * from private.chat_message_history $$, '42501', null, 'the earlier text cannot be read by anyone signed in');
reset role;
select is((select count(*)::int from private.chat_message_history where message_id in (select id from ids where name in ('m1', 'p1'))), 2, 'but is kept');
select is((select count(*)::int from public.audit_log where entity = 'chat_messages' and entity_id = (select id from ids where name = 'm1')), 2, 'in the audit log, created and updated');

-- Patients, and a suspended member, have no access.
select pg_temp.become('a0000000-0000-4000-8000-000000000011');
select is((select count(*)::int from public.chat_channels), 0, 'a patient sees no channels');
select throws_ok($$ select public.open_direct_message(array['a0000000-0000-4000-8000-000000000001'::uuid]) $$, '42501', null, 'and cannot start a conversation');
reset role;
update public.profiles set status = 'suspended' where id = 'a0000000-0000-4000-8000-000000000001';
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.chat_messages), 0, 'a suspended account reads nothing');
reset role;
update public.profiles set status = 'active' where id = 'a0000000-0000-4000-8000-000000000001';

-- Files: upload into a conversation you are in, read once attached.
insert into storage.objects (bucket_id, name, owner_id) values ('chat', (select id from ids where name = 'dm')::text || '/0e000000-0000-4000-8000-000000000001.pdf', 'a0000000-0000-4000-8000-000000000003');
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select lives_ok($$ select public.post_chat_message((select id from ids where name = 'dm'), '', null, null,
  jsonb_build_array(jsonb_build_object('path', (select id from ids where name = 'dm')::text || '/0e000000-0000-4000-8000-000000000001.pdf', 'name', 'letter.pdf', 'type', 'application/pdf', 'size', 1200))) $$, 'a file is sent');
select throws_ok($$ select public.post_chat_message((select id from ids where name = 'dm'), '', null, null,
  jsonb_build_array(jsonb_build_object('path', (select id from ids where name = 'open')::text || '/0e000000-0000-4000-8000-000000000002.pdf', 'name', 'x.pdf', 'type', 'application/pdf', 'size', 10))) $$, '22023', null, 'a file from elsewhere is refused');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select ok(private.can_read_chat_object((select id from ids where name = 'dm')::text || '/0e000000-0000-4000-8000-000000000001.pdf'), 'a member reads the file');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000006');
select ok(not private.can_read_chat_object((select id from ids where name = 'dm')::text || '/0e000000-0000-4000-8000-000000000001.pdf'), 'an admin outside it does not');
reset role;

-- A removed message's files are no longer readable by anyone.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select lives_ok($$ select public.remove_chat_message((select message_id from public.chat_files where storage_path like (select id from ids where name = 'dm')::text || '/%')) $$, 'the message with the file is removed');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select ok(not private.can_read_chat_object((select id from ids where name = 'dm')::text || '/0e000000-0000-4000-8000-000000000001.pdf'), 'its file can no longer be read');
select is((select count(*)::int from public.chat_files), 0, 'nor listed');
reset role;

-- Leaving a private channel ends access at once; archiving is for its maker or an admin.
select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.update_chat_channel((select id from ids where name = 'private'), null, true) $$, '42501', null, 'a member who did not make a channel cannot archive it');
select lives_ok($$ select public.leave_chat_channel((select id from ids where name = 'private')) $$, 'leaving a private channel');
select is((select count(*)::int from public.chat_messages where channel_id = (select id from ids where name = 'private')), 0, 'its messages are gone from view');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select lives_ok($$ select public.create_chat_channel('doctors-only', null, true, '{}') $$, 'a private channel name reveals nothing about other private channels');
select lives_ok($$ select public.update_chat_channel((select id from ids where name = 'private'), null, true) $$, 'the maker archives the channel');
reset role;
select ok(not has_table_privilege('service_role', 'public.chat_messages', 'select'), 'the service role cannot read messages');

select ok(not has_function_privilege('anon', 'public.post_chat_message(uuid, text, uuid, uuid[], jsonb)', 'execute'), 'nobody signed out can post');

select * from finish();
rollback;
