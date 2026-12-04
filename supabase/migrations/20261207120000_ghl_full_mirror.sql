-- Patient messages mirror everything GoHighLevel holds (George, for the clinic, 4 December 2026):
-- every contact's conversations, on every channel, as far back as GoHighLevel keeps them. A
-- patient's go on their record; everyone else's (leads and other contacts) wait for PAs and admins
-- as before. Clinic Hub still sends only email and WhatsApp; the other channels are answered in
-- GoHighLevel and appear here.

alter table public.patient_messages drop constraint patient_messages_channel_check;
alter table public.patient_messages add constraint patient_messages_channel_check
  check (channel in ('email', 'whatsapp', 'facebook', 'instagram', 'google', 'live_chat', 'call'));
comment on column public.patient_messages.channel is 'email; whatsapp (GoHighLevel texts, which AutoWA delivers on WhatsApp, and WhatsApp itself); facebook; instagram; google (Business Profile chat); live_chat (the website chat); call (a phone call, with no text).';

-- When each contact was last fetched, and how far its history has come: defined below.


-- The inbox previews a call, which has no text, as "Phone call".
create or replace function private.patient_message_inbox()
returns table (
  patient_id uuid,
  patient_name text,
  clinic_ref text,
  last_at timestamptz,
  last_channel text,
  last_direction text,
  preview text,
  unread integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with latest as (
    select distinct on (m.patient_id) m.patient_id, m.sent_at, m.channel, m.direction,
      coalesce(nullif(left(regexp_replace(m.body, '\s+', ' ', 'g'), 140), ''), m.subject, case when m.channel = 'call' then 'Phone call' end, '') as preview
    from public.patient_messages m
    where m.patient_id is not null
    order by m.patient_id, m.sent_at desc
  )
  select l.patient_id, p.first_name || ' ' || p.last_name, p.clinic_ref, l.sent_at, l.channel, l.direction, l.preview,
    (select count(*)::integer from public.patient_messages x
      where x.patient_id = l.patient_id and x.direction = 'inbound' and x.channel <> 'call'
        and x.sent_at > coalesce((select r.read_at from public.patient_message_reads r
                                  where r.patient_id = l.patient_id and r.user_id = (select auth.uid())), '-infinity'::timestamptz))
  from latest l
  join public.patient_profiles p on p.id = l.patient_id
  where private.in_scope(l.patient_id)
  order by l.sent_at desc
  limit 300;
$$;

-- Storing accepts every channel now, and a dismissed contact's new messages stay dismissed.
create or replace function private.store_ghl_messages(_contact text, _messages jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  patient uuid;
  item jsonb;
  added integer := 0;
  n integer;
  muted boolean;
begin
  if _contact is null or char_length(_contact) not between 1 and 100 or jsonb_typeof(coalesce(_messages, '[]'::jsonb)) <> 'array' then
    raise exception 'That is not a list of messages.' using errcode = '22023';
  end if;
  perform set_config('app.system_actor', 'ghl-sync', true);
  select p.id into patient from public.patient_profiles p where p.ghl_contact_id = _contact;
  -- A contact a PA or admin dismissed (a marketing lead, say) stays dismissed as new messages arrive.
  muted := patient is null and exists (
    select 1 from public.patient_messages m where m.ghl_contact_id = _contact and m.patient_id is null and m.archived_at is not null
  );

  for item in select * from jsonb_array_elements(coalesce(_messages, '[]'::jsonb)) loop
    if (item ->> 'channel') not in ('email', 'whatsapp', 'facebook', 'instagram', 'google', 'live_chat', 'call') or (item ->> 'direction') not in ('inbound', 'outbound')
      or coalesce(item ->> 'id', '') = '' or (item ->> 'sent_at') is null then
      continue;
    end if;
    insert into public.patient_messages
      (patient_id, ghl_contact_id, ghl_message_id, ghl_conversation_id, channel, direction, subject, body, sender_label, sent_at, sent_by, archived_at)
    values (
      patient, _contact, left(item ->> 'id', 100), left(item ->> 'conversation', 100), item ->> 'channel', item ->> 'direction',
      nullif(left(btrim(coalesce(item ->> 'subject', '')), 500), ''), left(coalesce(item ->> 'body', ''), 50000),
      case when patient is null then nullif(left(btrim(coalesce(item ->> 'from', '')), 200), '') end,
      (item ->> 'sent_at')::timestamptz, private.try_uuid(item ->> 'sent_by'), case when muted then now() end
    )
    on conflict (ghl_message_id) do update
      set sent_by = excluded.sent_by
      where public.patient_messages.sent_by is null and excluded.sent_by is not null;
    get diagnostics n = row_count;
    added := added + n;
  end loop;

  -- A contact who is a patient brings all their messages to the record, dismissed ones included.
  if patient is not null then
    update public.patient_messages set patient_id = patient, sender_label = null, archived_at = null
    where ghl_contact_id = _contact and patient_id is null;
  end if;

  insert into private.ghl_message_sync (ghl_contact_id, synced_at) values (_contact, now())
  on conflict (ghl_contact_id) do update set synced_at = now();
  return added;
end;
$$;

-- How far each contact's history has been fetched, so a long history is fetched over several runs
-- instead of starting again each time: per conversation, the GoHighLevel message to carry on from,
-- or "done". `complete` once every conversation is done.
alter table private.ghl_message_sync
  add column backfill jsonb not null default '{}'::jsonb,
  add column complete boolean not null default false;
-- Contacts already fetched under the first version took up to five pages; they are fetched again in full.

create function private.ghl_sync_times(_contacts text[])
returns table (ghl_contact_id text, synced_at timestamptz, complete boolean, backfill jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select s.ghl_contact_id, s.synced_at, s.complete, s.backfill from private.ghl_message_sync s where s.ghl_contact_id = any (coalesce(_contacts, '{}'));
$$;
create function public.ghl_sync_times(_contacts text[])
returns table (ghl_contact_id text, synced_at timestamptz, complete boolean, backfill jsonb)
language sql security invoker set search_path = ''
as $$ select * from private.ghl_sync_times(_contacts); $$;

-- Saves how far a contact's history has been fetched.
create function private.save_ghl_backfill(_contact text, _backfill jsonb, _complete boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.ghl_message_sync (ghl_contact_id, synced_at, backfill, complete)
  values (_contact, now(), coalesce(_backfill, '{}'::jsonb), coalesce(_complete, false))
  on conflict (ghl_contact_id) do update set backfill = excluded.backfill, complete = excluded.complete;
$$;
create function public.save_ghl_backfill(_contact text, _backfill jsonb, _complete boolean)
returns void language sql security invoker set search_path = ''
as $$ select private.save_ghl_backfill(_contact, _backfill, _complete); $$;

-- One check of GoHighLevel at a time for the whole clinic: true, and the time noted, if the last
-- started more than _gap_seconds ago. Every staff tab asks; only one in each gap goes ahead.
create table private.ghl_mirror_runs (
  id boolean primary key default true check (id),
  started_at timestamptz not null
);
revoke all on table private.ghl_mirror_runs from public, anon, authenticated, service_role;

create function private.claim_ghl_mirror_run(_gap_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  insert into private.ghl_mirror_runs (id, started_at) values (true, now())
  on conflict (id) do update set started_at = now()
  where private.ghl_mirror_runs.started_at < now() - make_interval(secs => greatest(_gap_seconds, 10));
  get diagnostics n = row_count;
  return n > 0;
end;
$$;
create function public.claim_ghl_mirror_run(_gap_seconds integer)
returns boolean language sql security invoker set search_path = ''
as $$ select private.claim_ghl_mirror_run(_gap_seconds); $$;

-- A PA or admin brings back a contact they dismissed, with all its messages.
create function private.restore_dismissed_contact(_contact text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not ((select private.has_role('pa')) or (select private.has_role('admin'))) then
    raise exception 'Only PAs and admins can restore a contact.' using errcode = '42501';
  end if;
  update public.patient_messages set archived_at = null
  where ghl_contact_id = _contact and patient_id is null and archived_at is not null;
end;
$$;
create function public.restore_dismissed_contact(_contact text)
returns void language sql security invoker set search_path = ''
as $$ select private.restore_dismissed_contact(_contact); $$;

-- Linking a contact to a patient brings all their messages, dismissed ones included: a message
-- from someone who turned out to be a patient belongs on their record.
create or replace function private.link_unmatched_contact(_contact text, _patient uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_contact text;
begin
  if not ((select private.has_role('pa')) or (select private.has_role('admin'))) or not private.in_scope(_patient) then
    raise exception 'Only PAs and admins can link messages to a patient.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.patient_messages m where m.ghl_contact_id = _contact and m.patient_id is null) then
    raise exception 'Those messages have already been linked.' using errcode = '22023';
  end if;
  select p.ghl_contact_id into current_contact from public.patient_profiles p where p.id = _patient and p.archived_at is null;
  if not found then
    raise exception 'That patient could not be found.' using errcode = '22023';
  end if;
  if current_contact is not null and current_contact <> _contact then
    raise exception 'That patient is already linked to another GoHighLevel contact.' using errcode = '22023';
  end if;
  if exists (select 1 from public.patient_profiles p where p.ghl_contact_id = _contact and p.id <> _patient) then
    raise exception 'That sender is already linked to another patient.' using errcode = '22023';
  end if;
  update public.patient_profiles set ghl_contact_id = _contact where id = _patient and ghl_contact_id is null;
  update public.patient_messages set patient_id = _patient, sender_label = null, archived_at = null
  where ghl_contact_id = _contact and patient_id is null;
end;
$$;

revoke all on function
  private.ghl_sync_times(text[]), public.ghl_sync_times(text[]),
  private.save_ghl_backfill(text, jsonb, boolean), public.save_ghl_backfill(text, jsonb, boolean),
  private.claim_ghl_mirror_run(integer), public.claim_ghl_mirror_run(integer),
  private.restore_dismissed_contact(text), public.restore_dismissed_contact(text)
  from public, anon, authenticated;
grant execute on function
  private.ghl_sync_times(text[]), public.ghl_sync_times(text[]),
  private.save_ghl_backfill(text, jsonb, boolean), public.save_ghl_backfill(text, jsonb, boolean),
  private.claim_ghl_mirror_run(integer), public.claim_ghl_mirror_run(integer)
  to service_role;
grant execute on function private.restore_dismissed_contact(text), public.restore_dismissed_contact(text) to authenticated;
