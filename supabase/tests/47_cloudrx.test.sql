-- CloudRx orders: opened and closed by server code for a doctor on the care team, read by staff in scope.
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

select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.cloudrx_orders'::regclass), 'row-level security is on and forced');
select ok(not has_table_privilege('authenticated', 'public.cloudrx_orders', 'insert'), 'orders are not written directly');
select ok(not has_function_privilege('authenticated', 'public.start_cloudrx_send(uuid, uuid, jsonb, text, text)', 'execute'), 'only the server opens a send');
select ok(not has_function_privilege('anon', 'public.can_send_to_cloudrx(uuid)', 'execute'), 'nobody signed out asks');

update public.repeat_requests set status = 'approved' where id = 'e1000000-0000-4000-8000-000000000001';

select pg_temp.become('a0000000-0000-4000-8000-000000000001');
select ok(public.can_send_to_cloudrx('e1000000-0000-4000-8000-000000000001'), 'the doctor on the care team may send');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select ok(not public.can_send_to_cloudrx('e1000000-0000-4000-8000-000000000001'), 'a PA may not');
reset role;

select pg_temp.become_server();
select throws_ok(
  $$ select * from public.start_cloudrx_send('e1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', '[{"productId":1,"medication":"Fictional"}]', 'RMT24', 'PatientPay') $$,
  '42501', null, 'a doctor off the care team cannot send'
);
select lives_ok(
  $$ select * from public.start_cloudrx_send('e1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', '[{"productId":1,"medication":"Fictional"}]', 'RMT24', 'PatientPay') $$,
  'the doctor on the care team opens a send'
);
select throws_ok(
  $$ select * from public.start_cloudrx_send('e1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', '[{"productId":1,"medication":"Fictional"}]', 'RMT24', 'PatientPay') $$,
  '23505', null, 'not twice while one is live'
);
select lives_ok($$ select public.finish_cloudrx_send((select id from public.cloudrx_orders limit 1), 4242) $$, 'closed with CloudRx''s order number');
select lives_ok($$ select public.refresh_cloudrx_order((select id from public.cloudrx_orders limit 1), 'Dispatched', 'TRACK1', now(), '') $$, 'its state is kept');
reset role;
select is((select status from public.cloudrx_orders limit 1), 'Dispatched', 'the state is CloudRx''s');
select ok((select clinic_order_id ~ '^TSC-' from public.cloudrx_orders limit 1), 'our reference starts TSC-');

select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select is((select count(*)::int from public.cloudrx_orders), 1, 'a PA in scope reads it');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000011');
select is((select count(*)::int from public.cloudrx_orders), 0, 'the patient does not');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000005');
select is((select count(*)::int from public.cloudrx_orders), 0, 'nor a longevity coach');
reset role;
select pg_temp.become_server();
select throws_ok(
  $$ select public.cancel_cloudrx_order((select id from public.cloudrx_orders limit 1), 'Test', 'a0000000-0000-4000-8000-000000000002') $$,
  '42501', null, 'a doctor off the care team cannot cancel'
);
select lives_ok($$ select public.refresh_cloudrx_order((select id from public.cloudrx_orders limit 1), 'Canceled', '', null, 'At the patient''s request') $$, 'CloudRx reports a cancellation');
reset role;
select is((select status from public.cloudrx_orders limit 1), 'cancelled', 'however CloudRx spells it, it is stored as cancelled');
select ok(exists (select 1 from public.audit_log where entity = 'cloudrx_orders'), 'orders are in the audit log');

select * from finish();
rollback;
