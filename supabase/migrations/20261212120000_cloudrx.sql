-- CloudRx (Molecule), the online pharmacy that dispenses and posts medicine to the patient (clinic
-- decision, 4 December 2026). A doctor on the patient's care team sends an approved repeat request
-- to CloudRx as an order through CloudRx's own API, separately from SignatureRx and from the
-- pharmacy email. Clinic Hub keeps what was sent, CloudRx's order number and its last known state.
--
--   The order is written first ('sending'), so a send that fails half way is never invisible and a
--   second cannot start for the same request. Only server code, acting for the doctor, opens and
--   closes a send. Doctors, PAs and admins who can open the record read it. Nothing is deleted.

create table public.cloudrx_orders (
  id uuid primary key default gen_random_uuid(),
  repeat_request_id uuid not null references public.repeat_requests (id) on delete restrict,
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  -- Our reference, sent to CloudRx as clinicOrderId: unique for ever.
  clinic_order_id text not null unique check (clinic_order_id ~ '^TSC-[A-Z0-9-]{6,40}$'),
  cloudrx_order_id integer unique,
  -- 'sending' and 'failed' are ours; 'cancelled' is set when CloudRx confirms a cancellation; the
  -- rest are CloudRx's own words for the order's state.
  status text not null default 'sending' check (char_length(status) between 1 and 60),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 10),
  courier_code text not null check (courier_code in ('RMT24', 'RMNXT', 'DPDND', 'DPDSA', 'DPD12', 'DPDS2C')),
  payment_type text not null check (payment_type in ('Account', 'PatientPay')),
  tracking_id text check (char_length(tracking_id) <= 100),
  dispatched_at timestamptz,
  last_error text check (char_length(last_error) <= 300),
  cancel_reason text check (char_length(cancel_reason) <= 300),
  sent_by uuid not null references public.profiles (id) on delete restrict,
  sent_at timestamptz not null default now(),
  last_checked_at timestamptz,
  cancelled_at timestamptz
);
comment on table public.cloudrx_orders is 'A repeat request sent to CloudRx as an order: what was sent, CloudRx''s order number and its last known state.';
comment on column public.cloudrx_orders.items is 'What was sent, item by item: CloudRx product id, name, packs, quantity and directions.';
create index cloudrx_orders_request_idx on public.cloudrx_orders (repeat_request_id);
create index cloudrx_orders_patient_idx on public.cloudrx_orders (patient_id);
create index cloudrx_orders_sent_by_idx on public.cloudrx_orders (sent_by);
-- One live order for each request: a failed or cancelled one does not count.
create unique index cloudrx_orders_one_live_idx on public.cloudrx_orders (repeat_request_id)
  where status not in ('failed', 'cancelled');
create trigger cloudrx_orders_write_audit_log after insert or update or delete on public.cloudrx_orders
  for each row execute function private.write_audit_log();

alter table public.cloudrx_orders enable row level security;
alter table public.cloudrx_orders force row level security;
revoke all on table public.cloudrx_orders from public, anon, authenticated, service_role;
grant select on public.cloudrx_orders to authenticated, service_role;

create policy "Doctors, PAs and admins in scope read CloudRx orders" on public.cloudrx_orders
  for select to authenticated
  using (
    ((select private.has_role('doctor')) or (select private.has_role('pa')) or (select private.has_role('admin')))
    and private.in_scope(patient_id)
  );
-- No write policies: only the server functions below add or change a row.

-- The signed-in doctor asks whether they may send this approved request.
create function private.can_send_to_cloudrx(_request uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.repeat_requests r
    where r.id = _request and r.status = 'approved' and r.cancelled_at is null
      and private.staff_may_send_prescription((select auth.uid()), r.patient_id)
  );
$$;

-- Server code opens a send for the doctor, before anything is created at CloudRx.
create function private.start_cloudrx_send(_request uuid, _by uuid, _items jsonb, _courier text, _payment text)
returns table (order_row_id uuid, clinic_order_id text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.repeat_requests;
  new_id uuid := gen_random_uuid();
  ref text := 'TSC-' || upper(replace(left(new_id::text, 13), '-', ''));
begin
  perform set_config('app.actor_id', coalesce(_by::text, ''), true);
  select * into r from public.repeat_requests where id = _request for update;
  if not found or r.status <> 'approved' or r.cancelled_at is not null then
    raise exception 'Only an approved request can be sent to CloudRx.' using errcode = '22023';
  end if;
  if not private.staff_may_send_prescription(_by, r.patient_id) then
    raise exception 'Only a doctor on this patient''s care team can send a prescription for them.' using errcode = '42501';
  end if;
  begin
    insert into public.cloudrx_orders (id, repeat_request_id, patient_id, clinic_order_id, items, courier_code, payment_type, sent_by)
    values (new_id, _request, r.patient_id, ref, _items, _courier, _payment, _by);
  exception when unique_violation then
    raise exception 'This request has already been sent to CloudRx, or is being sent. Check it before sending again.' using errcode = '23505';
  end;
  perform set_config('app.actor_id', '', true);
  return query select new_id, ref;
end;
$$;

-- Server code closes a send CloudRx accepted, with its order number.
create function private.finish_cloudrx_send(_id uuid, _order integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.system_actor', 'cloudrx', true);
  update public.cloudrx_orders set cloudrx_order_id = _order, status = 'received', last_checked_at = now()
  where id = _id and status = 'sending';
  if not found then
    perform set_config('app.system_actor', '', true);
    raise exception 'That send is not open.' using errcode = '22023';
  end if;
  perform set_config('app.system_actor', '', true);
end;
$$;

-- Server code closes a send CloudRx refused. Nothing was created there, so another try is allowed.
create function private.fail_cloudrx_send(_id uuid, _reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.system_actor', 'cloudrx', true);
  update public.cloudrx_orders set status = 'failed', last_error = left(coalesce(_reason, ''), 300)
  where id = _id and status = 'sending';
  perform set_config('app.system_actor', '', true);
end;
$$;

-- Server code stores the latest state it read from CloudRx.
create function private.refresh_cloudrx_order(_id uuid, _status text, _tracking text, _dispatched timestamptz, _cancel_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.system_actor', 'cloudrx', true);
  update public.cloudrx_orders
  -- CloudRx's own word for a cancellation, however it is spelt, is stored as ours, so the order no
  -- longer counts as live.
  set status = case when lower(coalesce(_status, '')) like 'cancel%' then 'cancelled'
                    -- Never CloudRx's word 'failed': that is ours, for a send that created nothing.
                    when lower(btrim(coalesce(_status, ''))) = 'failed' then 'failed at CloudRx'
                    else coalesce(nullif(left(btrim(coalesce(_status, '')), 60), ''), status) end,
      cancelled_at = case when lower(coalesce(_status, '')) like 'cancel%' then coalesce(cancelled_at, now()) else cancelled_at end,
      tracking_id = coalesce(nullif(left(btrim(coalesce(_tracking, '')), 100), ''), tracking_id),
      dispatched_at = coalesce(_dispatched, dispatched_at),
      cancel_reason = coalesce(nullif(left(btrim(coalesce(_cancel_reason, '')), 300), ''), cancel_reason),
      last_checked_at = now()
  where id = _id and cloudrx_order_id is not null and status not in ('failed', 'cancelled');
  perform set_config('app.system_actor', '', true);
end;
$$;

-- Server code records a cancellation CloudRx confirmed, in the name of the person who asked.
create function private.cancel_cloudrx_order(_id uuid, _reason text, _by uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.cloudrx_orders;
begin
  select * into o from public.cloudrx_orders where id = _id;
  if not found or not private.staff_may_send_prescription(_by, o.patient_id) then
    raise exception 'Only a doctor on this patient''s care team can cancel the order.' using errcode = '42501';
  end if;
  perform set_config('app.actor_id', coalesce(_by::text, ''), true);
  update public.cloudrx_orders
  set status = 'cancelled', cancelled_at = now(), cancel_reason = left(coalesce(_reason, ''), 300)
  where id = _id and cloudrx_order_id is not null and status not in ('failed', 'cancelled');
  perform set_config('app.actor_id', '', true);
end;
$$;

-- A doctor on the care team settles a send CloudRx never confirmed: either CloudRx has it (with its
-- order number, from CloudRx) or it was not created, which allows another try.
create function private.settle_cloudrx_send(_id uuid, _order integer, _by uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.cloudrx_orders;
begin
  select * into o from public.cloudrx_orders where id = _id for update;
  if not found or not private.staff_may_send_prescription(_by, o.patient_id) then
    raise exception 'Only a doctor on this patient''s care team can settle this send.' using errcode = '42501';
  end if;
  if o.status <> 'sending' then
    raise exception 'That send is already settled.' using errcode = '22023';
  end if;
  perform set_config('app.actor_id', coalesce(_by::text, ''), true);
  if _order is null then
    update public.cloudrx_orders set status = 'failed', last_error = 'Not created at CloudRx, as checked by a doctor.' where id = _id;
  else
    update public.cloudrx_orders set status = 'received', cloudrx_order_id = _order, last_checked_at = now() where id = _id;
  end if;
  perform set_config('app.actor_id', '', true);
end;
$$;
create function public.settle_cloudrx_send(_id uuid, _order integer, _by uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.settle_cloudrx_send(_id, _order, _by); $$;

create function public.can_send_to_cloudrx(_request uuid)
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.can_send_to_cloudrx(_request); $$;
create function public.start_cloudrx_send(_request uuid, _by uuid, _items jsonb, _courier text, _payment text)
returns table (order_row_id uuid, clinic_order_id text) language sql security invoker set search_path = ''
as $$ select * from private.start_cloudrx_send(_request, _by, _items, _courier, _payment); $$;
create function public.finish_cloudrx_send(_id uuid, _order integer)
returns void language sql security invoker set search_path = ''
as $$ select private.finish_cloudrx_send(_id, _order); $$;
create function public.fail_cloudrx_send(_id uuid, _reason text)
returns void language sql security invoker set search_path = ''
as $$ select private.fail_cloudrx_send(_id, _reason); $$;
create function public.refresh_cloudrx_order(_id uuid, _status text, _tracking text, _dispatched timestamptz, _cancel_reason text)
returns void language sql security invoker set search_path = ''
as $$ select private.refresh_cloudrx_order(_id, _status, _tracking, _dispatched, _cancel_reason); $$;
create function public.cancel_cloudrx_order(_id uuid, _reason text, _by uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.cancel_cloudrx_order(_id, _reason, _by); $$;

revoke all on function
  private.can_send_to_cloudrx(uuid), public.can_send_to_cloudrx(uuid),
  private.start_cloudrx_send(uuid, uuid, jsonb, text, text), public.start_cloudrx_send(uuid, uuid, jsonb, text, text),
  private.finish_cloudrx_send(uuid, integer), public.finish_cloudrx_send(uuid, integer),
  private.fail_cloudrx_send(uuid, text), public.fail_cloudrx_send(uuid, text),
  private.refresh_cloudrx_order(uuid, text, text, timestamptz, text), public.refresh_cloudrx_order(uuid, text, text, timestamptz, text),
  private.cancel_cloudrx_order(uuid, text, uuid), public.cancel_cloudrx_order(uuid, text, uuid),
  private.settle_cloudrx_send(uuid, integer, uuid), public.settle_cloudrx_send(uuid, integer, uuid)
  from public, anon, authenticated;
grant execute on function private.can_send_to_cloudrx(uuid), public.can_send_to_cloudrx(uuid) to authenticated;
grant execute on function
  private.start_cloudrx_send(uuid, uuid, jsonb, text, text), public.start_cloudrx_send(uuid, uuid, jsonb, text, text),
  private.finish_cloudrx_send(uuid, integer), public.finish_cloudrx_send(uuid, integer),
  private.fail_cloudrx_send(uuid, text), public.fail_cloudrx_send(uuid, text),
  private.refresh_cloudrx_order(uuid, text, text, timestamptz, text), public.refresh_cloudrx_order(uuid, text, text, timestamptz, text),
  private.cancel_cloudrx_order(uuid, text, uuid), public.cancel_cloudrx_order(uuid, text, uuid),
  private.settle_cloudrx_send(uuid, integer, uuid), public.settle_cloudrx_send(uuid, integer, uuid)
  to service_role;
