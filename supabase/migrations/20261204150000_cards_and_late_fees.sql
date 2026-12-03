-- A card saved at booking, and the late cancellation fee (Dr Schoeman, 2 and 3 December 2026).
--
--   The fee is the consultation fee of the appointment type. It applies when less than 48 hours'
--   notice is given, not counting weekends and UK (England and Wales) bank holidays, with a message
--   outside Monday to Friday 9am to 5pm received when the clinic next opens, or when the patient does
--   not attend. Nothing is ever charged on its own: Clinic Hub lists each late change and an admin
--   charges the saved card or waives it. Card numbers stay with Stripe; Clinic Hub keeps Stripe's
--   references, the brand, the last four digits and the patient's consent.

alter table public.appointment_types add column late_fee_pence integer check (late_fee_pence between 0 and 500000);
comment on column public.appointment_types.late_fee_pence is 'The consultation fee, charged for a late cancellation or a missed appointment. Empty: no fee.';
update public.appointment_types t set late_fee_pence = f.pence
from (values ('%initial%', 45, 35000), ('%initial%', 60, 50000), ('%initial%', 90, 75000), ('%follow%', 15, 12500), ('%follow%', 30, 25000), ('%follow%', 45, 35000)) as f (name, minutes, pence)
where t.name ilike f.name and t.duration_min = f.minutes;
grant insert (late_fee_pence), update (late_fee_pence) on public.appointment_types to authenticated;

create table public.bank_holidays (
  day date primary key,
  name text not null
);
comment on table public.bank_holidays is 'Bank holidays in England and Wales, which do not count towards notice. Add years by migration.';
alter table public.bank_holidays enable row level security;
alter table public.bank_holidays force row level security;
revoke all on table public.bank_holidays from public, anon, authenticated;
grant select on public.bank_holidays to authenticated;
create policy "Signed-in people read bank holidays" on public.bank_holidays for select to authenticated using (true);
insert into public.bank_holidays (day, name) values
  ('2026-12-25', 'Christmas Day'), ('2026-12-28', 'Boxing Day (substitute)'),
  ('2027-01-01', 'New Year''s Day'), ('2027-03-26', 'Good Friday'), ('2027-03-29', 'Easter Monday'), ('2027-05-03', 'Early May'),
  ('2027-05-31', 'Spring'), ('2027-08-30', 'Summer'), ('2027-12-27', 'Christmas Day (substitute)'), ('2027-12-28', 'Boxing Day (substitute)'),
  ('2028-01-03', 'New Year''s Day (substitute)'), ('2028-04-14', 'Good Friday'), ('2028-04-17', 'Easter Monday'), ('2028-05-01', 'Early May'),
  ('2028-05-29', 'Spring'), ('2028-08-28', 'Summer'), ('2028-12-25', 'Christmas Day'), ('2028-12-26', 'Boxing Day');

create function private.is_working_day(_day date)
returns boolean language sql stable security definer set search_path = ''
as $$ select extract(isodow from _day) < 6 and not exists (select 1 from public.bank_holidays h where h.day = _day); $$;

-- Was a message at _received late for an appointment at _start?
create function private.is_late_notice(_received timestamptz, _start timestamptz)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  local_received timestamp := _received at time zone 'Europe/London';
  local_start timestamp := _start at time zone 'Europe/London';
  d date := local_received::date;
  counted interval := interval '0';
begin
  -- Outside opening hours: received when the clinic next opens.
  if not private.is_working_day(d) or local_received::time >= time '17:00' then
    loop
      d := d + 1;
      exit when private.is_working_day(d);
    end loop;
    local_received := d + time '09:00';
  elsif local_received::time < time '09:00' then
    local_received := d + time '09:00';
  end if;
  while d <= local_start::date and counted < interval '48 hours' loop
    if private.is_working_day(d) then
      counted := counted + greatest(least(local_start, (d + 1)::timestamp) - greatest(local_received, d::timestamp), interval '0');
    end if;
    d := d + 1;
  end loop;
  return counted < interval '48 hours';
end;
$$;

-- Saved cards --------------------------------------------------------------------------------------

create table public.patient_cards (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  stripe_customer_id text not null,
  stripe_payment_method_id text not null,
  stripe_session_id text not null unique,
  brand text not null,
  last4 text not null check (last4 ~ '^[0-9]{4}$'),
  exp_month smallint not null check (exp_month between 1 and 12),
  exp_year smallint not null,
  consent_version text not null,
  consented_by uuid not null references public.profiles (id) on delete restrict,
  consented_at timestamptz not null default now(),
  archived_at timestamptz
);
create unique index patient_cards_one_active on public.patient_cards (patient_id) where archived_at is null;
create index patient_cards_patient_idx on public.patient_cards (patient_id);
create index patient_cards_consented_by_idx on public.patient_cards (consented_by);
comment on table public.patient_cards is 'A card a patient or guardian saved with Stripe for the cancellation fee, with their consent. A newer card archives the older.';
create trigger patient_cards_write_audit_log after insert or update or delete on public.patient_cards
  for each row execute function private.write_audit_log();
alter table public.patient_cards enable row level security;
alter table public.patient_cards force row level security;
revoke all on table public.patient_cards from public, anon, authenticated, service_role;
grant select (id, patient_id, brand, last4, exp_month, exp_year, consent_version, consented_at, archived_at) on public.patient_cards to authenticated;
grant select on public.patient_cards to service_role;
create policy "Patients, guardians, PAs and admins read saved cards" on public.patient_cards
  for select to authenticated
  using (
    patient_id in (select private.my_patient_ids())
    or (((select private.has_role('pa')) or (select private.has_role('admin'))) and private.in_scope(patient_id))
  );

-- Server only, from Stripe's signed message. The person who consented must be the patient or a guardian who can act.
create function private.record_patient_card(
  _patient uuid, _by uuid, _customer text, _method text, _session text, _brand text, _last4 text, _exp_month int, _exp_year int, _consent text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.patient_cards c where c.stripe_session_id = _session) then
    return false;
  end if;
  if not exists (select 1 from public.patient_profiles p where p.id = _patient and p.user_id = _by)
    and not exists (select 1 from public.patient_guardians g where g.patient_id = _patient and g.guardian_user_id = _by and g.can_act and g.verified_by is not null) then
    raise exception 'Only the patient or their guardian can save a card.' using errcode = '22023';
  end if;
  perform set_config('app.system_actor', 'card-saved', true);
  perform set_config('app.actor_id', _by::text, true);
  update public.patient_cards set archived_at = now() where patient_id = _patient and archived_at is null;
  insert into public.patient_cards (patient_id, stripe_customer_id, stripe_payment_method_id, stripe_session_id, brand, last4, exp_month, exp_year, consent_version, consented_by)
  values (_patient, _customer, _method, _session, _brand, _last4, _exp_month, _exp_year, _consent, _by);
  perform set_config('app.actor_id', '', true);
  perform set_config('app.system_actor', '', true);
  return true;
end;
$$;

-- Late changes -------------------------------------------------------------------------------------

create table public.late_changes (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete restrict,
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  kind text not null check (kind in ('cancelled', 'moved', 'missed')),
  original_start timestamptz not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references public.profiles (id) on delete restrict,
  fee_pence integer,
  decision text check (decision in ('charged', 'waived', 'withdrawn')),
  decided_by uuid references public.profiles (id) on delete restrict,
  decided_at timestamptz,
  decision_note text check (char_length(decision_note) <= 500),
  card_id uuid references public.patient_cards (id) on delete restrict,
  stripe_payment_intent_id text unique,
  constraint late_changes_decided check ((decision is null) = (decided_at is null))
);
create unique index late_changes_one_open on public.late_changes (appointment_id) where decision is null;
create index late_changes_appointment_idx on public.late_changes (appointment_id);
create index late_changes_patient_idx on public.late_changes (patient_id);
create index late_changes_decided_by_idx on public.late_changes (decided_by);
create index late_changes_card_idx on public.late_changes (card_id);
create index late_changes_changed_by_idx on public.late_changes (changed_by);
comment on table public.late_changes is 'A cancellation or move with less than 48 hours'' notice, or a missed appointment, for an admin to charge or waive.';
comment on column public.late_changes.card_id is 'The card a charge was started on. A retry uses the same one, so nothing is charged twice.';
create trigger late_changes_write_audit_log after insert or update or delete on public.late_changes
  for each row execute function private.write_audit_log();
alter table public.late_changes enable row level security;
alter table public.late_changes force row level security;
revoke all on table public.late_changes from public, anon, authenticated, service_role;
grant select on public.late_changes to authenticated, service_role;
create policy "Admins and PAs read late changes" on public.late_changes
  for select to authenticated
  using (((select private.has_role('pa')) or (select private.has_role('admin'))) and private.in_scope(patient_id));

create function private.note_late_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  what text;
  fee integer;
begin
  if new.source <> 'clinic_hub' then
    return new;
  end if;
  if old.status = 'no_show' and new.status <> 'no_show' then
    update public.late_changes set decision = 'withdrawn', decided_at = now() where appointment_id = new.id and kind = 'missed' and decision is null and card_id is null;
  end if;
  if new.status = 'no_show' and old.status <> 'no_show' then
    what := 'missed';
  elsif old.status in ('booked', 'confirmed') and new.status = 'cancelled' and old.starts_at > now() and private.is_late_notice(now(), old.starts_at) then
    what := 'cancelled';
  elsif old.status in ('booked', 'confirmed') and new.starts_at <> old.starts_at and old.starts_at > now() and private.is_late_notice(now(), old.starts_at) then
    what := 'moved';
  else
    return new;
  end if;
  select t.late_fee_pence into fee from public.appointment_types t where t.id = old.appointment_type_id;
  if coalesce(fee, 0) = 0 then
    return new;
  end if;
  insert into public.late_changes (appointment_id, patient_id, kind, original_start, fee_pence, changed_by)
  values (new.id, new.patient_id, what, old.starts_at, fee, (select auth.uid()))
  on conflict (appointment_id) where decision is null do nothing;
  return new;
end;
$$;
create trigger appointments_note_late_change after update of status, starts_at on public.appointments
  for each row execute function private.note_late_change();

create function private.late_change_for_admin(_change uuid)
returns public.late_changes
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.late_changes;
begin
  select * into c from public.late_changes x where x.id = _change for update;
  if not found or not (select private.has_role('admin')) or not private.in_scope(c.patient_id) then
    raise exception 'Only an admin can decide on this fee.' using errcode = '42501';
  end if;
  if c.decision is not null then
    raise exception 'This has already been decided.' using errcode = '23505';
  end if;
  return c;
end;
$$;

create function private.waive_late_fee(_change uuid, _note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.late_changes := private.late_change_for_admin(_change);
begin
  if nullif(btrim(_note), '') is null or char_length(btrim(_note)) > 500 then
    raise exception 'Say why, in up to 500 characters.' using errcode = '22023';
  end if;
  if c.card_id is not null then
    raise exception 'A charge was started. Press Charge again to finish it.' using errcode = '22023';
  end if;
  update public.late_changes set decision = 'waived', decided_by = (select auth.uid()), decided_at = now(), decision_note = btrim(_note) where id = _change;
end;
$$;

-- Marks the card a charge is about to be made on, before Stripe is asked.
create function private.begin_late_fee(_change uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.late_changes := private.late_change_for_admin(_change);
  card uuid := c.card_id;
begin
  -- A charge already started stays on its card. A new one needs consent that was in place when the
  -- appointment was changed, and a card whose giver may still act for the patient.
  if card is null then
    select k.id into card from public.patient_cards k where k.patient_id = c.patient_id and k.archived_at is null;
    if card is null then
      raise exception 'There is no saved card for this patient.' using errcode = '22023';
    end if;
    -- The card in place at the time, or one the same person has since replaced it with.
    if not exists (
      select 1 from public.patient_cards k join public.patient_cards now_card on now_card.id = card
      where k.patient_id = c.patient_id and k.consented_at <= c.changed_at and (k.archived_at is null or k.archived_at > c.changed_at)
        and k.consented_by = now_card.consented_by
    ) then
      raise exception 'No card was saved when this appointment was changed, so the fee cannot be taken from this one. Waive it, or ask for payment another way.' using errcode = '22023';
    end if;
    if not exists (
      select 1 from public.patient_cards k
      where k.id = card and (
        exists (select 1 from public.patient_profiles p where p.id = k.patient_id and p.user_id = k.consented_by)
        or exists (select 1 from public.patient_guardians g where g.patient_id = k.patient_id and g.guardian_user_id = k.consented_by and g.can_act and g.verified_by is not null)
      )
    ) then
      raise exception 'Whoever saved this card can no longer act for the patient, so it cannot be charged.' using errcode = '22023';
    end if;
  end if;
  update public.late_changes set card_id = card where id = _change;
  return card;
end;
$$;

-- The patient, or a guardian who can act, takes a card away. Not while a fee waits to be decided or a
-- booking that carries one is ahead: then the card is replaced instead.
create function private.remove_my_card(_patient uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  card uuid;
begin
  if not private.can_act_for(_patient) then
    raise exception 'You cannot remove this card.' using errcode = '42501';
  end if;
  select k.id into card from public.patient_cards k where k.patient_id = _patient and k.archived_at is null for update;
  if card is null then
    raise exception 'There is no saved card.' using errcode = '22023';
  end if;
  if exists (select 1 from public.late_changes c where c.patient_id = _patient and c.decision is null)
    or exists (
      select 1 from public.appointments a join public.appointment_types t on t.id = a.appointment_type_id
      where a.patient_id = _patient and a.source = 'clinic_hub' and a.status in ('booked', 'confirmed') and a.starts_at > now() and coalesce(t.late_fee_pence, 0) > 0
    ) then
    raise exception 'This card goes with a booking or a fee still to be settled. You can replace it with another card, or remove it afterwards.' using errcode = '22023';
  end if;
  update public.patient_cards set archived_at = now() where id = card;
  return card;
end;
$$;

-- Server only: what Stripe answered. A refused card frees the change for another try.
create function private.finish_late_fee(_change uuid, _intent text, _by uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.user_roles u where u.user_id = _by and u.role = 'admin') then
    raise exception 'Only an admin can decide on this fee.' using errcode = '22023';
  end if;
  perform set_config('app.system_actor', 'late-fee', true);
  perform set_config('app.actor_id', _by::text, true);
  if _intent is null then
    update public.late_changes set card_id = null where id = _change and decision is null;
  else
    update public.late_changes set decision = 'charged', decided_by = _by, decided_at = now(), stripe_payment_intent_id = _intent
    where id = _change and decision is null and card_id is not null;
  end if;
  perform set_config('app.actor_id', '', true);
  perform set_config('app.system_actor', '', true);
end;
$$;

create function public.record_patient_card(
  _patient uuid, _by uuid, _customer text, _method text, _session text, _brand text, _last4 text, _exp_month int, _exp_year int, _consent text
)
returns boolean language sql security invoker set search_path = ''
as $$ select private.record_patient_card(_patient, _by, _customer, _method, _session, _brand, _last4, _exp_month, _exp_year, _consent); $$;
create function public.waive_late_fee(_change uuid, _note text)
returns void language sql security invoker set search_path = '' as $$ select private.waive_late_fee(_change, _note); $$;
create function public.begin_late_fee(_change uuid)
returns uuid language sql security invoker set search_path = '' as $$ select private.begin_late_fee(_change); $$;
create function public.remove_my_card(_patient uuid)
returns uuid language sql security invoker set search_path = '' as $$ select private.remove_my_card(_patient); $$;
create function public.finish_late_fee(_change uuid, _intent text, _by uuid)
returns void language sql security invoker set search_path = '' as $$ select private.finish_late_fee(_change, _intent, _by); $$;

revoke all on function
  private.is_working_day(date), private.is_late_notice(timestamptz, timestamptz), private.note_late_change(), private.late_change_for_admin(uuid),
  private.record_patient_card(uuid, uuid, text, text, text, text, text, int, int, text), public.record_patient_card(uuid, uuid, text, text, text, text, text, int, int, text),
  private.waive_late_fee(uuid, text), public.waive_late_fee(uuid, text),
  private.begin_late_fee(uuid), public.begin_late_fee(uuid),
  private.finish_late_fee(uuid, text, uuid), public.finish_late_fee(uuid, text, uuid),
  private.remove_my_card(uuid), public.remove_my_card(uuid)
from public, anon, authenticated;
grant execute on function private.waive_late_fee(uuid, text), public.waive_late_fee(uuid, text), private.begin_late_fee(uuid), public.begin_late_fee(uuid), private.remove_my_card(uuid), public.remove_my_card(uuid) to authenticated;
grant execute on function
  private.record_patient_card(uuid, uuid, text, text, text, text, text, int, int, text), public.record_patient_card(uuid, uuid, text, text, text, text, text, int, int, text),
  private.finish_late_fee(uuid, text, uuid), public.finish_late_fee(uuid, text, uuid)
to service_role;
