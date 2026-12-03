-- Dr Schoeman's changes of 3 December 2026:
--  1. Anyone on the team who can open a record can open the photo ID, to confirm who is on screen. Each
--     opening is still logged, and checking it stays with PAs and admins.
--  2. Allergies are added and changed by doctors, nurses and longevity coaches. PAs read them only.
--  3. An admin can close an unpaid blood test order by hand, for example when the bloods were done
--     elsewhere. An order that closes unpaid is flagged until someone has followed it up.
--  4. When a patient or guardian opens a document or a released result, the first time is kept.
--  5. Refunds can be partial as well as whole.

-- 1. Photo ID -------------------------------------------------------------------------------------

create or replace function private.log_identity_view(_patient uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  reg uuid;
  role_held public.app_role;
begin
  select r.role into role_held from public.user_roles r
  where r.user_id = actor and r.role in ('doctor', 'nurse', 'health_coach', 'pa', 'admin')
  order by r.role limit 1;
  if actor is null or role_held is null or not private.in_scope(_patient) then
    raise exception 'You cannot open this identity document.' using errcode = '42501';
  end if;
  select r.id into reg from public.patient_registrations r where r.patient_id = _patient;
  if reg is null then
    raise exception 'This patient has no registration.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.audit_log a
    where a.actor_id = actor and a.action = 'viewed' and a.entity = 'patient_registrations' and a.entity_id = reg
      and a.created_at > now() - interval '10 minutes'
  ) then
    return;
  end if;
  insert into public.audit_log (actor_id, actor_role, action, entity, entity_id, metadata)
  values (actor, role_held, 'viewed', 'patient_registrations', reg, jsonb_build_object('patient_id', _patient, 'file', 'identity'));
end;
$$;

-- 2. Allergies ------------------------------------------------------------------------------------

alter policy "Doctors and PAs add allergies" on public.patient_allergies
  with check (
    ((select private.has_role('doctor')) or (select private.has_role('nurse')) or (select private.has_role('health_coach')))
    and private.in_scope(patient_id)
    and recorded_by = (select private.my_staff_id())
  );
alter policy "Doctors and PAs add allergies" on public.patient_allergies rename to "Doctors, nurses and coaches add allergies";
alter policy "Doctors and PAs change allergies" on public.patient_allergies
  using (
    ((select private.has_role('doctor')) or (select private.has_role('nurse')) or (select private.has_role('health_coach')))
    and private.in_scope(patient_id)
    and archived_at is null
  )
  with check (
    ((select private.has_role('doctor')) or (select private.has_role('nurse')) or (select private.has_role('health_coach')))
    and private.in_scope(patient_id)
  );
alter policy "Doctors and PAs change allergies" on public.patient_allergies rename to "Doctors, nurses and coaches change allergies";

-- 3. Unpaid orders --------------------------------------------------------------------------------

alter table public.lab_orders
  add column lapsed_at timestamptz,
  add column closed_by uuid references public.profiles (id) on delete restrict,
  add column closed_note text check (char_length(closed_note) <= 500),
  add column followed_up_at timestamptz,
  add column followed_up_by uuid references public.profiles (id) on delete restrict,
  add column follow_up_note text check (char_length(follow_up_note) <= 500);
create index lab_orders_closed_by_idx on public.lab_orders (closed_by);
create index lab_orders_followed_up_by_idx on public.lab_orders (followed_up_by);
create index lab_orders_follow_up_idx on public.lab_orders (lapsed_at) where lapsed_at is not null and followed_up_at is null;
comment on column public.lab_orders.lapsed_at is 'Closed unpaid by the daily job. Flagged until followed up. For staff, read through order_follow_ups().';
comment on column public.lab_orders.closed_note is 'Why an admin closed an unpaid order by hand. For staff.';

create or replace function private.lapse_unpaid_lab_orders()
returns table (order_id uuid, for_patient uuid)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.system_actor', 'order-lapse', true);
  return query
    update public.lab_orders o set status = 'cancelled', cancelled_at = now(), lapsed_at = now()
    where o.status = 'sent_to_patient' and o.paid_at is null and o.created_at <= now() - interval '30 days'
    returning o.id, o.patient_id;
  perform set_config('app.system_actor', '', true);
end;
$$;

create function private.close_unpaid_order(_order uuid, _note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.lab_orders;
begin
  select * into o from public.lab_orders where id = _order for update;
  if not found or not (select private.has_role('admin')) or not private.in_scope(o.patient_id) then
    raise exception 'Only an admin can close an order by hand.' using errcode = '42501';
  end if;
  if o.status <> 'sent_to_patient' or o.paid_at is not null then
    raise exception 'Only an unpaid order can be closed by hand.' using errcode = '22023';
  end if;
  if nullif(btrim(_note), '') is null or char_length(btrim(_note)) > 500 then
    raise exception 'Say why, in up to 500 characters.' using errcode = '22023';
  end if;
  update public.lab_orders
  set status = 'cancelled', cancelled_at = now(), closed_by = (select auth.uid()), closed_note = btrim(_note)
  where id = _order;
end;
$$;

-- Orders that closed unpaid and have not been followed up, with whether the patient has since booked.
create function private.order_follow_ups()
returns table (order_id uuid, order_ref text, patient_id uuid, patient_name text, lapsed_at timestamptz, next_appointment timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not ((select private.has_role('doctor')) or (select private.has_role('pa')) or (select private.has_role('admin'))) then
    raise exception 'Only the team reads this.' using errcode = '42501';
  end if;
  return query
    select o.id, o.order_ref, o.patient_id, p.first_name || ' ' || p.last_name, o.lapsed_at,
      (select min(a.starts_at) from public.appointments a where a.patient_id = o.patient_id and a.status in ('booked', 'confirmed') and a.starts_at > now())
    from public.lab_orders o
    join public.patient_profiles p on p.id = o.patient_id
    where o.lapsed_at is not null and o.followed_up_at is null and private.in_scope(o.patient_id)
    order by o.lapsed_at;
end;
$$;

create function private.record_order_follow_up(_order uuid, _note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.lab_orders;
begin
  select * into o from public.lab_orders where id = _order for update;
  if not found or not ((select private.has_role('doctor')) or (select private.has_role('pa')) or (select private.has_role('admin'))) or not private.in_scope(o.patient_id) then
    raise exception 'You cannot change this order.' using errcode = '42501';
  end if;
  if o.lapsed_at is null or o.followed_up_at is not null then
    raise exception 'This order is not waiting to be followed up.' using errcode = '22023';
  end if;
  if nullif(btrim(_note), '') is null or char_length(btrim(_note)) > 500 then
    raise exception 'Say what happened, in up to 500 characters.' using errcode = '22023';
  end if;
  update public.lab_orders set followed_up_at = now(), followed_up_by = (select auth.uid()), follow_up_note = btrim(_note) where id = _order;
end;
$$;

-- 4. What a patient has opened --------------------------------------------------------------------

create table public.patient_opens (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  entity text not null check (entity in ('documents', 'lab_reports')),
  entity_id uuid not null,
  opened_by uuid not null references public.profiles (id) on delete restrict,
  first_opened_at timestamptz not null default now(),
  constraint patient_opens_once unique (entity, entity_id, opened_by)
);
create index patient_opens_patient_idx on public.patient_opens (patient_id);
create index patient_opens_opened_by_idx on public.patient_opens (opened_by);
comment on table public.patient_opens is 'The first time a patient or guardian opened a shared document or a released result. Written by record_my_opens; never changed.';

alter table public.patient_opens enable row level security;
alter table public.patient_opens force row level security;
revoke all on table public.patient_opens from public, anon, authenticated, service_role;
grant select on public.patient_opens to authenticated, service_role;
create policy "Staff who can open the record read what was opened" on public.patient_opens
  for select to authenticated
  using (private.in_scope(patient_id));

-- Only what the person is shown as patient or guardian: a shared document, a released report.
create function private.record_my_opens(_entity text, _ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
begin
  if actor is null or _entity not in ('documents', 'lab_reports') or coalesce(array_length(_ids, 1), 0) > 500 then
    raise exception 'That cannot be recorded.' using errcode = '22023';
  end if;
  if _entity = 'documents' then
    insert into public.patient_opens (patient_id, entity, entity_id, opened_by)
    select d.patient_id, 'documents', d.id, actor from public.documents d
    where d.id = any (_ids) and d.shared_with_patient and d.archived_at is null and d.patient_id in (select private.my_patient_ids())
      and not exists (select 1 from public.lab_reports r where r.document_id = d.id and r.released_at is null)
    on conflict on constraint patient_opens_once do nothing;
  else
    insert into public.patient_opens (patient_id, entity, entity_id, opened_by)
    select r.patient_id, 'lab_reports', r.id, actor from public.lab_reports r
    where r.id = any (_ids) and r.released_at is not null and r.patient_id in (select private.my_patient_ids())
    on conflict on constraint patient_opens_once do nothing;
  end if;
end;
$$;

-- 5. Part refunds ---------------------------------------------------------------------------------

create table public.part_refunds (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  lab_order_id uuid references public.lab_orders (id) on delete restrict,
  repeat_request_id uuid references public.repeat_requests (id) on delete restrict,
  amount_pence integer not null check (amount_pence > 0),
  stripe_refund_id text not null unique,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  refunded_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint part_refunds_one_target check (num_nonnulls(lab_order_id, repeat_request_id) = 1)
);
create index part_refunds_patient_idx on public.part_refunds (patient_id);
create index part_refunds_order_idx on public.part_refunds (lab_order_id);
create index part_refunds_request_idx on public.part_refunds (repeat_request_id);
create index part_refunds_refunded_by_idx on public.part_refunds (refunded_by);
comment on table public.part_refunds is 'Part refunds an admin made from Clinic Hub. Whole refunds stay on the order or request. Never changed.';
create trigger part_refunds_write_audit_log after insert or update or delete on public.part_refunds
  for each row execute function private.write_audit_log();

alter table public.part_refunds enable row level security;
alter table public.part_refunds force row level security;
revoke all on table public.part_refunds from public, anon, authenticated, service_role;
grant select on public.part_refunds to authenticated, service_role;
create policy "Admins and staff who can open the record read part refunds" on public.part_refunds
  for select to authenticated
  using ((select private.has_role('admin')) or private.in_scope(patient_id));

create function private.part_refunded(_order uuid, _request uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(p.amount_pence), 0)::integer from public.part_refunds p
  where p.lab_order_id = _order or p.repeat_request_id = _request;
$$;

-- Server only, after Stripe has refunded. _by is the admin's profile id. True the first time.
create function private.record_part_refund(_order uuid, _request uuid, _refund text, _amount integer, _by uuid, _reason text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  patient uuid;
  paid integer;
begin
  if num_nonnulls(_order, _request) <> 1 then
    raise exception 'Say what is being refunded.' using errcode = '22023';
  end if;
  if _order is not null then
    select o.patient_id, o.price_pence into patient, paid from public.lab_orders o
    where o.id = _order and o.paid_at is not null and o.stripe_payment_intent_id <> '' and o.refunded_at is null for update;
  else
    select r.patient_id, r.fee_pence into patient, paid from public.repeat_requests r
    where r.id = _request and r.paid_at is not null and r.stripe_payment_intent_id <> '' and r.refunded_at is null for update;
  end if;
  if exists (select 1 from public.part_refunds p where p.stripe_refund_id = _refund) then
    return false;
  end if;
  if patient is null then
    raise exception 'Only a paid payment that has not been refunded in full can be part refunded.' using errcode = '22023';
  end if;
  if _amount is null or _amount <= 0 or _amount >= paid - private.part_refunded(_order, _request) then
    raise exception 'A part refund is less than what is left. To return the rest, refund it in full.' using errcode = '22023';
  end if;
  if coalesce(_refund, '') = '' or not exists (select 1 from public.user_roles u where u.user_id = _by and u.role = 'admin') then
    raise exception 'The refund needs its Stripe id and who asked.' using errcode = '22023';
  end if;
  perform set_config('app.system_actor', 'part-refund', true);
  perform set_config('app.actor_id', _by::text, true);
  insert into public.part_refunds (patient_id, lab_order_id, repeat_request_id, amount_pence, stripe_refund_id, reason, refunded_by)
  values (patient, _order, _request, _amount, _refund, btrim(_reason), _by);
  perform set_config('app.actor_id', '', true);
  perform set_config('app.system_actor', '', true);
  return true;
end;
$$;

create or replace function private.record_lab_order_refund(_order uuid, _refund text, _amount integer, _by uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.lab_orders;
  by_stripe boolean := _by is null;
  cancel_it boolean;
begin
  perform set_config('app.system_actor', case when by_stripe then 'stripe-refund' else 'order-refund' end, true);
  select * into o from public.lab_orders where id = _order for update;
  if not found then
    perform set_config('app.system_actor', '', true);
    raise exception 'That order was not found.' using errcode = '22023';
  end if;
  if o.refunded_at is not null then
    -- Stripe's own message can arrive before the admin's record is made. The refund is already recorded; the
    -- admin who asked is then added, so the audit trail still says who it was.
    if not by_stripe and o.refunded_by is null and exists (
      select 1 from public.staff_profiles s join public.user_roles r on r.user_id = s.user_id where s.id = _by and r.role = 'admin'
    ) then
      perform set_config('app.actor_id', (select s.user_id::text from public.staff_profiles s where s.id = _by), true);
      update public.lab_orders set refunded_by = _by where id = _order;
      perform set_config('app.actor_id', '', true);
    end if;
    perform set_config('app.system_actor', '', true);
    return false;
  end if;
  if o.paid_at is null or o.stripe_payment_intent_id is null or o.stripe_payment_intent_id = ''
    or (not by_stripe and o.status not in ('paid', 'sample_taken')) then
    perform set_config('app.system_actor', '', true);
    raise exception 'Only a paid order whose results have not arrived can be refunded.' using errcode = '22023';
  end if;
  -- After part refunds, the whole refund is what was left (or, read back from Stripe, the whole price).
  if _amount is distinct from o.price_pence and _amount is distinct from o.price_pence - private.part_refunded(_order, null) then
    perform set_config('app.system_actor', '', true);
    raise exception 'The refund does not match the price paid.' using errcode = '22023';
  end if;
  if coalesce(_refund, '') = '' or (not by_stripe and not exists (
    select 1 from public.staff_profiles s join public.user_roles r on r.user_id = s.user_id
    where s.id = _by and r.role = 'admin'
  )) then
    perform set_config('app.system_actor', '', true);
    raise exception 'The refund needs its Stripe id and who asked.' using errcode = '22023';
  end if;
  cancel_it := o.status in ('paid', 'sample_taken');
  if not by_stripe then
    perform set_config('app.actor_id', (select s.user_id::text from public.staff_profiles s where s.id = _by), true);
  end if;
  update public.lab_orders
  set status = case when cancel_it then 'cancelled'::public.order_status else status end,
      cancelled_at = case when cancel_it then now() else cancelled_at end,
      refunded_at = now(),
      refund_pence = _amount,
      stripe_refund_id = _refund,
      refunded_by = _by
  where id = _order;
  perform set_config('app.actor_id', '', true);
  perform set_config('app.system_actor', '', true);
  return true;
end;
$$;

-- The fee of a repeat prescription request. Asked from Clinic Hub (_by is an admin's profile id): only the
-- fee of a declined request. Made in Stripe (_by empty): recorded whatever the request's state.
create or replace function private.record_repeat_request_refund(_request uuid, _refund text, _amount integer, _by uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.repeat_requests;
  by_stripe boolean := _by is null;
begin
  perform set_config('app.system_actor', case when by_stripe then 'stripe-refund' else 'request-refund' end, true);
  select * into r from public.repeat_requests where id = _request for update;
  if not found then
    perform set_config('app.system_actor', '', true);
    raise exception 'That request was not found.' using errcode = '22023';
  end if;
  if r.refunded_at is not null then
    if not by_stripe and r.refunded_by is null and exists (select 1 from public.user_roles ur where ur.user_id = _by and ur.role = 'admin') then
      perform set_config('app.actor_id', _by::text, true);
      update public.repeat_requests set refunded_by = _by where id = _request;
      perform set_config('app.actor_id', '', true);
    end if;
    perform set_config('app.system_actor', '', true);
    return false;
  end if;
  if r.paid_at is null or r.stripe_payment_intent_id is null or r.stripe_payment_intent_id = '' then
    perform set_config('app.system_actor', '', true);
    raise exception 'Only a paid request can be refunded.' using errcode = '22023';
  end if;
  if not by_stripe and r.status <> 'declined' then
    perform set_config('app.system_actor', '', true);
    raise exception 'Only the fee of a declined request can be refunded.' using errcode = '22023';
  end if;
  if _amount is distinct from r.fee_pence and _amount is distinct from r.fee_pence - private.part_refunded(null, _request) then
    perform set_config('app.system_actor', '', true);
    raise exception 'The refund does not match the fee paid.' using errcode = '22023';
  end if;
  if coalesce(_refund, '') = '' or (not by_stripe and not exists (
    select 1 from public.user_roles ur where ur.user_id = _by and ur.role = 'admin'
  )) then
    perform set_config('app.system_actor', '', true);
    raise exception 'The refund needs its Stripe id and who asked.' using errcode = '22023';
  end if;
  if not by_stripe then
    perform set_config('app.actor_id', _by::text, true);
  end if;
  update public.repeat_requests
  set refunded_at = now(), refund_pence = _amount, stripe_refund_id = _refund, refunded_by = _by
  where id = _request;
  perform set_config('app.actor_id', '', true);
  perform set_config('app.system_actor', '', true);
  return true;
end;
$$;
-- Wrappers and grants ------------------------------------------------------------------------------

create function public.close_unpaid_order(_order uuid, _note text)
returns void language sql security invoker set search_path = '' as $$ select private.close_unpaid_order(_order, _note); $$;
create function public.order_follow_ups()
returns table (order_id uuid, order_ref text, patient_id uuid, patient_name text, lapsed_at timestamptz, next_appointment timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from private.order_follow_ups(); $$;
create function public.record_order_follow_up(_order uuid, _note text)
returns void language sql security invoker set search_path = '' as $$ select private.record_order_follow_up(_order, _note); $$;
create function public.record_my_opens(_entity text, _ids uuid[])
returns void language sql security invoker set search_path = '' as $$ select private.record_my_opens(_entity, _ids); $$;
create function public.record_part_refund(_order uuid, _request uuid, _refund text, _amount integer, _by uuid, _reason text)
returns boolean language sql security invoker set search_path = '' as $$ select private.record_part_refund(_order, _request, _refund, _amount, _by, _reason); $$;

revoke all on function
  private.close_unpaid_order(uuid, text), public.close_unpaid_order(uuid, text),
  private.order_follow_ups(), public.order_follow_ups(),
  private.record_order_follow_up(uuid, text), public.record_order_follow_up(uuid, text),
  private.record_my_opens(text, uuid[]), public.record_my_opens(text, uuid[]),
  private.part_refunded(uuid, uuid),
  private.record_part_refund(uuid, uuid, text, integer, uuid, text), public.record_part_refund(uuid, uuid, text, integer, uuid, text)
from public, anon, authenticated;
grant execute on function
  private.close_unpaid_order(uuid, text), public.close_unpaid_order(uuid, text),
  private.order_follow_ups(), public.order_follow_ups(),
  private.record_order_follow_up(uuid, text), public.record_order_follow_up(uuid, text),
  private.record_my_opens(text, uuid[]), public.record_my_opens(text, uuid[])
to authenticated;
grant execute on function
  private.record_part_refund(uuid, uuid, text, integer, uuid, text), public.record_part_refund(uuid, uuid, text, integer, uuid, text)
to service_role;
