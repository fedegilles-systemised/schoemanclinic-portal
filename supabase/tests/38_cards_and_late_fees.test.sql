-- Saved cards and late cancellation fees. Ids from supabase/seed.sql.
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
create function t.late(_received text, _start text) returns boolean language sql as $$
  select private.is_late_notice((_received::timestamp) at time zone 'Europe/London', (_start::timestamp) at time zone 'Europe/London');
$$;
grant usage on schema t to authenticated;
grant execute on all functions in schema t to authenticated;

-- Notice: weekends, bank holidays and opening hours. 7 December 2026 is a Monday.
select is(t.late('2026-12-07 10:00', '2026-12-09 11:00'), false, 'two full working days is enough');
select is(t.late('2026-12-07 10:00', '2026-12-09 09:00'), true, 'less than 48 hours is late');
select is(t.late('2026-12-11 10:00', '2026-12-14 12:00'), true, 'a weekend does not count');
select is(t.late('2026-12-10 10:00', '2026-12-14 11:00'), false, 'but the working days around it do');
select is(t.late('2026-12-05 10:00', '2026-12-09 08:00'), true, 'a weekend message is received on Monday at nine');
select is(t.late('2026-12-07 18:00', '2026-12-10 10:00'), false, 'an evening message is received the next morning');
select is(t.late('2026-12-07 18:00', '2026-12-10 08:00'), true, 'and counted from then');
select is(t.late('2026-12-23 10:00', '2026-12-29 10:00'), false, 'around Christmas');
select is(t.late('2026-12-24 10:00', '2026-12-29 12:00'), true, 'bank holidays do not count');

\set eleanor 'd0000000-0000-4000-8000-000000000001'
\set eleanor_user 'a0000000-0000-4000-8000-000000000011'
select t.who('pa') as pa, t.who('admin') as admin, t.who('health_coach') as coach \gset

insert into public.appointment_types (id, name, duration_min, location_kind, late_fee_pence)
values ('e9000000-0000-4000-8000-000000000002', 'Test paid visit', 30, 'video', 25000);
insert into public.appointments (id, patient_id, clinician_id, appointment_type_id, type, starts_at, duration_min, source)
select format('f9100000-0000-4000-8000-00000000000%s', n)::uuid, :'eleanor', 'b0000000-0000-4000-8000-000000000001', 'e9000000-0000-4000-8000-000000000002', 'Test paid visit', now() + d, 30, 'clinic_hub'
from (values (1, interval '3 hours'), (2, interval '30 days'), (3, interval '5 hours')) v (n, d);

update public.appointments set status = 'cancelled' where id = 'f9100000-0000-4000-8000-000000000001';
select is((select kind || ' ' || fee_pence from public.late_changes where appointment_id = 'f9100000-0000-4000-8000-000000000001'), 'cancelled 25000', 'a late cancellation is listed with the fee');
update public.appointments set status = 'cancelled' where id = 'f9100000-0000-4000-8000-000000000002';
select is((select count(*)::int from public.late_changes where appointment_id = 'f9100000-0000-4000-8000-000000000002'), 0, 'one with notice is not');
update public.appointments set starts_at = now() + interval '40 days' where id = 'f9100000-0000-4000-8000-000000000003';
select is((select kind from public.late_changes where appointment_id = 'f9100000-0000-4000-8000-000000000003'), 'moved', 'a late move is listed');

select is(t.n(:'eleanor_user', 'select * from public.late_changes'), 0, 'a patient does not read the list');
select is(t.n(:'coach', 'select * from public.late_changes'), 0, 'nor a coach');
select ok(t.n(:'pa', 'select * from public.late_changes') >= 2, 'a PA reads it');
select id as c1 from public.late_changes where appointment_id = 'f9100000-0000-4000-8000-000000000001' \gset
select id as c3 from public.late_changes where appointment_id = 'f9100000-0000-4000-8000-000000000003' \gset
select throws_ok(format('select t.run(%L, %L)', :'pa', format('select public.waive_late_fee(%L, %L)', :'c1', 'x')), '42501', null, 'a PA cannot waive');
select throws_ok(format('select t.run(%L, %L)', :'admin', format('select public.begin_late_fee(%L)', :'c1')), '22023', null, 'nothing is charged without a saved card');

set local role service_role;
select throws_ok(format($q$select public.record_patient_card(%L, %L, 'cus_1', 'pm_1', 'cs_1', 'visa', '4242', 4, 2030, 'v1')$q$, :'eleanor', :'pa'), '22023', null, 'only the patient or a guardian saves a card');
select is(public.record_patient_card(:'eleanor', :'eleanor_user', 'cus_1', 'pm_1', 'cs_1', 'visa', '4242', 4, 2030, 'v1'), true, 'her card is recorded');
select is(public.record_patient_card(:'eleanor', :'eleanor_user', 'cus_1', 'pm_1', 'cs_1', 'visa', '4242', 4, 2030, 'v1'), false, 'once');
select is(public.record_patient_card(:'eleanor', :'eleanor_user', 'cus_1', 'pm_2', 'cs_2', 'visa', '1111', 4, 2031, 'v1'), true, 'a newer card');
reset role;
select is((select count(*)::int from public.patient_cards where patient_id = :'eleanor' and archived_at is null), 1, 'replaces the older');
select is(t.n(:'eleanor_user', 'select id, last4 from public.patient_cards where archived_at is null'), 1, 'she sees her card');
select throws_ok(format('select t.run(%L, %L)', :'eleanor_user', 'select stripe_payment_method_id from public.patient_cards'), '42501', null, 'never Stripe''s references');

-- Consent must have been in place when the appointment was changed.
update public.late_changes set changed_at = now() - interval '1 hour' where id = :'c1';
select throws_ok(format('select t.run(%L, %L)', :'admin', format('select public.begin_late_fee(%L)', :'c1')), '22023', null, 'a card saved afterwards is not charged');
update public.late_changes set changed_at = now() where id = :'c1';
-- Nor is someone else's card, saved after the change.
update public.patient_cards set consented_at = now() - interval '2 hours', archived_at = now() - interval '30 minutes' where patient_id = :'eleanor' and archived_at is null;
insert into public.patient_cards (patient_id, stripe_customer_id, stripe_payment_method_id, stripe_session_id, brand, last4, exp_month, exp_year, consent_version, consented_by)
values (:'eleanor', 'cus_9', 'pm_9', 'cs_9', 'visa', '9999', 4, 2031, 'v1', :'pa');
insert into public.patient_guardians (patient_id, guardian_user_id, relationship, can_view, can_act, verified_by)
select :'eleanor', :'pa', 'parent', true, true, g.verified_by from public.patient_guardians g where g.verified_by is not null limit 1;
update public.patient_cards set archived_at = now() - interval '2 hours' where patient_id = :'eleanor' and archived_at = now() - interval '30 minutes';
update public.patient_cards set consented_at = now() + interval '1 minute' where stripe_session_id = 'cs_9';
select throws_ok(format('select t.run(%L, %L)', :'admin', format('select public.begin_late_fee(%L)', :'c1')), '22023', null, 'a card someone else saved afterwards is not charged');
delete from public.patient_guardians where patient_id = :'eleanor' and guardian_user_id = :'pa';
delete from public.patient_cards where stripe_session_id = 'cs_9';
update public.patient_cards set consented_at = now(), archived_at = null where stripe_session_id = 'cs_2';
select throws_ok(format('select t.run(%L, %L)', :'eleanor_user', format('select public.remove_my_card(%L)', :'eleanor')), '22023', null, 'a card is not removed while a fee waits');
select is(t.run(:'admin', format('select public.begin_late_fee(%L)', :'c1')), 1, 'an admin starts a charge');
select throws_ok(format('select t.run(%L, %L)', :'admin', format('select public.waive_late_fee(%L, %L)', :'c1', 'x')), '22023', null, 'a started charge cannot be waived');
select throws_ok(format('select t.run(%L, %L)', :'admin', format('select public.finish_late_fee(%L, %L, %L)', :'c1', 'pi_x', :'admin')), '42501', null, 'no signed-in person records a payment');
set local role service_role;
select lives_ok(format($q$select public.finish_late_fee(%L, 'pi_late_1', %L)$q$, :'c1', :'admin'), 'the server records it');
reset role;
select is((select decision from public.late_changes where id = :'c1'), 'charged', 'charged');
select is(t.run(:'admin', format('select public.waive_late_fee(%L, %L)', :'c3', 'Clinic asked to move it')), 1, 'an admin waives the other');
select throws_ok(format('select t.run(%L, %L)', :'admin', format('select public.begin_late_fee(%L)', :'c3')), '23505', null, 'and it is closed');

insert into public.appointments (id, patient_id, clinician_id, appointment_type_id, type, starts_at, duration_min, source)
values ('f9100000-0000-4000-8000-000000000004', :'eleanor', 'b0000000-0000-4000-8000-000000000001', 'e9000000-0000-4000-8000-000000000002', 'Test paid visit', now() - interval '1 day', 30, 'clinic_hub');
update public.appointments set status = 'no_show' where id = 'f9100000-0000-4000-8000-000000000004';
update public.appointments set status = 'booked' where id = 'f9100000-0000-4000-8000-000000000004';
select is((select kind || ' ' || decision from public.late_changes where appointment_id = 'f9100000-0000-4000-8000-000000000004'), 'missed withdrawn', 'a no-show undone is withdrawn');

update public.appointments set status = 'cancelled' where patient_id = :'eleanor' and source = 'clinic_hub' and status in ('booked', 'confirmed') and starts_at > now() + interval '20 days';
update public.late_changes set decision = 'withdrawn', decided_at = now() where patient_id = :'eleanor' and decision is null;
update public.appointments set status = 'completed' where patient_id = :'eleanor' and status in ('booked', 'confirmed') and appointment_type_id = 'e9000000-0000-4000-8000-000000000002';
select throws_ok(format('select t.run(%L, %L)', :'pa', format('select public.remove_my_card(%L)', :'eleanor')), '42501', null, 'nobody else removes it');
select is(t.run(:'eleanor_user', format('select public.remove_my_card(%L)', :'eleanor')), 1, 'once all is settled she removes it');
select is((select count(*)::int from public.patient_cards where patient_id = :'eleanor' and archived_at is null), 0, 'and none is left');

select * from finish();
rollback;
