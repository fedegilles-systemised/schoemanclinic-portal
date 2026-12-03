-- Photo ID and allergy access, unpaid orders, what patients open, part refunds. Ids from supabase/seed.sql:
-- doctor a..001/b..001, patient Eleanor a..011/d..001; one PA, admin, coach and nurse by role.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create schema t;
create function t.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;
create function t.run(_user uuid, _sql text) returns int language plpgsql as $$
declare affected int;
begin
  perform t.become(_user);
  execute _sql;
  get diagnostics affected = row_count;
  reset role;
  return affected;
end;
$$;
create function t.n(_user uuid, _sql text) returns int language plpgsql as $$
declare result int;
begin
  perform t.become(_user);
  execute format('select count(*) from (%s) q', _sql) into result;
  reset role;
  return result;
end;
$$;
create function t.who(_role public.app_role) returns uuid language sql as $$
  select u.user_id from public.user_roles u
  where u.role = _role and not exists (select 1 from public.user_roles o where o.user_id = u.user_id and o.role <> _role)
  order by u.user_id limit 1;
$$;
create function t.staff(_user uuid) returns uuid language sql as $$ select id from public.staff_profiles where user_id = _user; $$;
grant usage on schema t to authenticated;
grant execute on all functions in schema t to authenticated;

\set eleanor 'd0000000-0000-4000-8000-000000000001'
\set eleanor_user 'a0000000-0000-4000-8000-000000000011'
select t.who('pa') as pa, t.who('admin') as admin, t.who('health_coach') as coach, t.who('nurse') as nurse \gset

-- Allergies
select throws_ok(
  format('select t.run(%L, %L)', :'pa', format('insert into public.patient_allergies (patient_id, substance, recorded_by) values (%L, %L, %L)', :'eleanor', 'Latex', t.staff(:'pa'))),
  '42501', null, 'a PA cannot add an allergy');
select is(t.run(:'coach', format('insert into public.patient_allergies (patient_id, substance, recorded_by) values (%L, %L, %L)', :'eleanor', 'Latex', t.staff(:'coach'))), 1, 'a longevity coach can');
select is(t.run(:'pa', $q$update public.patient_allergies set substance = 'Changed' where substance = 'Latex'$q$), 0, 'a PA cannot change one');
select ok(t.n(:'pa', $q$select * from public.patient_allergies where substance = 'Latex'$q$) = 1, 'a PA reads it');

-- Photo ID
insert into public.patient_registrations (patient_id, identity_path)
select :'eleanor', :'eleanor' || '/id.pdf' where false;
select throws_ok(format('select t.run(%L, %L)', :'eleanor_user', format('select public.log_identity_view(%L)', :'eleanor')), '42501', null, 'a patient cannot open an ID through the team route');
select throws_ok(format('select t.run(%L, %L)', :'coach', format('select public.log_identity_view(%L)', :'eleanor')), '22023', null, 'a coach may open one: refused only because she has no registration here');

-- Unpaid orders
insert into public.lab_orders (id, order_ref, patient_id, panel_id, lab_partner_id, ordered_by, price_pence, status, created_at)
select format('19000000-0000-4000-8000-00000000000%s', n)::uuid, 'LO-TEST-' || n, :'eleanor', p.id, p.lab_partner_id, 'b0000000-0000-4000-8000-000000000001', 10000, 'sent_to_patient', now() - interval '31 days'
from (values (1), (2)) v (n), lateral (select id, lab_partner_id from public.lab_panels order by code limit 1) p;
select throws_ok(format('select t.run(%L, %L)', :'pa', $q$select public.close_unpaid_order('19000000-0000-4000-8000-000000000001', 'Done elsewhere')$q$), '42501', null, 'a PA cannot close an order by hand');
select is(t.run(:'admin', $q$select public.close_unpaid_order('19000000-0000-4000-8000-000000000001', 'Done elsewhere')$q$), 1, 'an admin can');
select is((select status::text || ' ' || closed_note from public.lab_orders where id = '19000000-0000-4000-8000-000000000001'), 'cancelled Done elsewhere', 'with the reason');
select ok((select count(*) from private.lapse_unpaid_lab_orders() where order_id = '19000000-0000-4000-8000-000000000002') = 1, 'the daily job closes the other');
select is(t.n(:'pa', $q$select * from public.order_follow_ups() where order_id::text like '19000000%'$q$), 1, 'only the lapsed one is flagged');
select throws_ok(format('select t.n(%L, %L)', :'eleanor_user', 'select * from public.order_follow_ups()'), '42501', null, 'a patient cannot read the list');
select is(t.run(:'pa', $q$select public.record_order_follow_up('19000000-0000-4000-8000-000000000002', 'Will book in January')$q$), 1, 'a PA follows it up');
select is(t.n(:'pa', $q$select * from public.order_follow_ups() where order_id::text like '19000000%'$q$), 0, 'and the flag goes');

-- What a patient opens
select is(t.run(:'eleanor_user', $q$select public.record_my_opens('lab_reports', array(select id from public.lab_reports))$q$), 1, 'a patient records opening her results');
select ok((select count(*) from public.patient_opens) = (select count(*) from public.lab_reports where patient_id = :'eleanor' and released_at is not null), 'only her released ones are kept');
select is(t.n(:'eleanor_user', 'select * from public.patient_opens'), 0, 'she does not read the log');
select ok(t.n(:'pa', 'select * from public.patient_opens') > 0, 'the team does');
select is(t.run(:'pa', $q$select public.record_my_opens('lab_reports', array(select id from public.lab_reports where status = 'awaiting_review'))$q$), 1, 'a team member calling it');
select is((select count(*)::int from public.patient_opens where opened_by = :'pa'), 0, 'records nothing for a record that is not theirs');

-- Part refunds
insert into public.lab_orders (id, order_ref, patient_id, panel_id, lab_partner_id, ordered_by, price_pence, status, paid_at, stripe_payment_intent_id)
select '19000000-0000-4000-8000-000000000003', 'LO-TEST-3', :'eleanor', p.id, p.lab_partner_id, 'b0000000-0000-4000-8000-000000000001', 10000, 'paid', now(), 'pi_test_part'
from (select id, lab_partner_id from public.lab_panels order by code limit 1) p;
select throws_ok(format('select t.run(%L, %L)', :'admin', $q$select public.record_part_refund('19000000-0000-4000-8000-000000000003', null, 're_x', 100, null, 'x')$q$), '42501', null, 'no signed-in person records a refund');
set local role service_role;
select throws_ok(format($q$select public.record_part_refund('19000000-0000-4000-8000-000000000003', null, 're_a', 10000, %L, 'All of it')$q$, :'admin'), '22023', null, 'a part refund is less than the whole');
select throws_ok(format($q$select public.record_part_refund('19000000-0000-4000-8000-000000000003', null, 're_a', 100, %L, 'x')$q$, :'pa'), '22023', null, 'only an admin asks');
select is(public.record_part_refund('19000000-0000-4000-8000-000000000003', null, 're_a', 4000, :'admin', 'One test not done'), true, 'a part refund is recorded');
select is(public.record_part_refund('19000000-0000-4000-8000-000000000003', null, 're_a', 4000, :'admin', 'One test not done'), false, 'once');
select throws_ok(format($q$select public.record_part_refund('19000000-0000-4000-8000-000000000003', null, 're_b', 6000, %L, 'x')$q$, :'admin'), '22023', null, 'the rest is a whole refund');
select throws_ok($q$select public.record_lab_order_refund('19000000-0000-4000-8000-000000000003', 're_c', 5000, null)$q$, '22023', null, 'the whole refund is what is left, no other amount');
select is(public.record_lab_order_refund('19000000-0000-4000-8000-000000000003', 're_c', 6000, (select id from public.staff_profiles where user_id = :'admin')), true, 'refunding what is left closes it');
reset role;
select is((select status::text from public.lab_orders where id = '19000000-0000-4000-8000-000000000003'), 'cancelled', 'and cancels the order');
select is(t.n(:'eleanor_user', 'select * from public.part_refunds'), 0, 'patients do not read the ledger');

select * from finish();
rollback;
