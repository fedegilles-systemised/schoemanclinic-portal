-- Patient messages: every email and WhatsApp between a patient and the clinic, kept with the
-- patient and synced both ways with GoHighLevel (George, for the clinic, December 2026).
--
-- GoHighLevel stays the channel: Clinic Hub sends through it (a WhatsApp goes as a text, which the
-- clinic's AutoWA plug-in delivers on WhatsApp) and copies its conversations in, by a webhook when a
-- patient replies and by fetching when someone opens a conversation. Messages are matched to a
-- patient by their GoHighLevel contact. A reply from someone who is not a patient yet waits in an
-- unmatched list for a PA or admin to link to a patient or dismiss.
--
-- Who reads them: everyone who can open the patient's record (the whole team, by the clinic's
-- decision of 27 November 2026); unmatched messages, PAs and admins only. Only the server writes
-- messages; people mark them read, and PAs and admins link or dismiss unmatched ones, through
-- functions. Nothing is deleted.

create table public.patient_messages (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references public.patient_profiles (id) on delete restrict,
  ghl_contact_id text not null check (char_length(ghl_contact_id) between 1 and 100),
  ghl_message_id text not null unique check (char_length(ghl_message_id) between 1 and 100),
  ghl_conversation_id text check (ghl_conversation_id is null or char_length(ghl_conversation_id) <= 100),
  channel text not null check (channel in ('email', 'whatsapp')),
  direction text not null check (direction in ('inbound', 'outbound')),
  subject text check (subject is null or char_length(subject) <= 500),
  body text not null default '' check (char_length(body) <= 50000),
  sender_label text check (sender_label is null or char_length(sender_label) <= 200),
  sent_at timestamptz not null,
  sent_by uuid references public.profiles (id) on delete restrict,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
comment on table public.patient_messages is 'An email or WhatsApp between a patient and the clinic, copied from GoHighLevel or sent from Clinic Hub through it. Unmatched (no patient) until a PA or admin links the sender. Written by the server only; never deleted.';
comment on column public.patient_messages.sender_label is 'For an unmatched message: the sender''s name and address as GoHighLevel gives them, so a PA can tell who it is.';
comment on column public.patient_messages.sent_by is 'The team member who sent it from Clinic Hub. Empty for replies, and for messages sent from GoHighLevel itself.';
create index patient_messages_patient_idx on public.patient_messages (patient_id, sent_at desc) where patient_id is not null;
create index patient_messages_unmatched_idx on public.patient_messages (ghl_contact_id, sent_at desc) where patient_id is null and archived_at is null;
create index patient_messages_sent_by_idx on public.patient_messages (sent_by);

create table public.patient_message_reads (
  user_id uuid not null references public.profiles (id) on delete restrict,
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  read_at timestamptz not null default now(),
  primary key (user_id, patient_id)
);
comment on table public.patient_message_reads is 'How far each team member has read each patient''s messages, for their unread counts.';
create index patient_message_reads_patient_idx on public.patient_message_reads (patient_id);

-- When each contact was last fetched from GoHighLevel. Server only, not exposed.
create table private.ghl_message_sync (
  ghl_contact_id text primary key check (char_length(ghl_contact_id) between 1 and 100),
  synced_at timestamptz not null default now()
);
revoke all on table private.ghl_message_sync from public, anon, authenticated, service_role;

create trigger patient_messages_write_audit_log after insert or update or delete on public.patient_messages
  for each row execute function private.write_audit_log();

alter table public.patient_messages enable row level security;
alter table public.patient_messages force row level security;
alter table public.patient_message_reads enable row level security;
alter table public.patient_message_reads force row level security;

revoke all on table public.patient_messages, public.patient_message_reads from public, anon, authenticated, service_role;
grant select on public.patient_messages, public.patient_message_reads to authenticated;

create policy "Staff who can open the record read a patient's messages, and PAs and admins read unmatched ones" on public.patient_messages
  for select to authenticated
  using (
    (patient_id is not null and private.in_scope(patient_id))
    or (patient_id is null and ((select private.has_role('pa')) or (select private.has_role('admin'))))
  );
create policy "People read their own read markers" on public.patient_message_reads
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Server: storing what GoHighLevel holds -------------------------------------------------------------

-- Stores messages for one GoHighLevel contact, skipping any already stored. _messages is
-- [{"id","conversation","channel","direction","subject","body","from","sent_at","sent_by"}].
-- When the contact is a patient's, the contact's earlier unmatched messages join them too.
-- Returns how many were new.
create function private.store_ghl_messages(_contact text, _messages jsonb)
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
begin
  if _contact is null or char_length(_contact) not between 1 and 100 or jsonb_typeof(coalesce(_messages, '[]'::jsonb)) <> 'array' then
    raise exception 'That is not a list of messages.' using errcode = '22023';
  end if;
  perform set_config('app.system_actor', 'ghl-sync', true);
  select p.id into patient from public.patient_profiles p where p.ghl_contact_id = _contact;

  for item in select * from jsonb_array_elements(coalesce(_messages, '[]'::jsonb)) loop
    if (item ->> 'channel') not in ('email', 'whatsapp') or (item ->> 'direction') not in ('inbound', 'outbound')
      or coalesce(item ->> 'id', '') = '' or (item ->> 'sent_at') is null then
      continue;
    end if;
    insert into public.patient_messages
      (patient_id, ghl_contact_id, ghl_message_id, ghl_conversation_id, channel, direction, subject, body, sender_label, sent_at, sent_by)
    values (
      patient, _contact, left(item ->> 'id', 100), left(item ->> 'conversation', 100), item ->> 'channel', item ->> 'direction',
      nullif(left(btrim(coalesce(item ->> 'subject', '')), 500), ''), left(coalesce(item ->> 'body', ''), 50000),
      case when patient is null then nullif(left(btrim(coalesce(item ->> 'from', '')), 200), '') end,
      (item ->> 'sent_at')::timestamptz, private.try_uuid(item ->> 'sent_by')
    )
    on conflict (ghl_message_id) do update
      set sent_by = excluded.sent_by
      where public.patient_messages.sent_by is null and excluded.sent_by is not null;
    get diagnostics n = row_count;
    added := added + n;
  end loop;

  if patient is not null then
    update public.patient_messages set patient_id = patient, sender_label = null
    where ghl_contact_id = _contact and patient_id is null and archived_at is null;
  end if;

  insert into private.ghl_message_sync (ghl_contact_id, synced_at) values (_contact, now())
  on conflict (ghl_contact_id) do update set synced_at = now();
  return added;
end;
$$;

-- Which of these GoHighLevel message ids are already stored, so an email's full text is fetched once.
create function private.known_ghl_messages(_ids text[])
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select m.ghl_message_id from public.patient_messages m where m.ghl_message_id = any (coalesce(_ids, '{}'));
$$;

-- When this contact was last fetched, so a conversation opened often is not fetched every time.
create function private.ghl_synced_at(_contact text)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select s.synced_at from private.ghl_message_sync s where s.ghl_contact_id = _contact;
$$;

-- People: reading, linking and dismissing ---------------------------------------------------------------

create function private.mark_patient_messages_read(_patient uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.in_scope(_patient) then
    raise exception 'You cannot open this patient''s messages.' using errcode = '42501';
  end if;
  insert into public.patient_message_reads (user_id, patient_id, read_at)
  values ((select auth.uid()), _patient, now())
  on conflict (user_id, patient_id) do update set read_at = now();
end;
$$;

-- A PA or admin says whose an unmatched sender is. The patient takes the GoHighLevel contact, and
-- its messages, unless either already belongs elsewhere.
create function private.link_unmatched_contact(_contact text, _patient uuid)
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
  -- Dismissed messages, such as marketing replies, stay out of the record.
  update public.patient_messages set patient_id = _patient, sender_label = null
  where ghl_contact_id = _contact and patient_id is null and archived_at is null;
end;
$$;

-- A PA or admin undoes a wrong link: the patient loses the GoHighLevel contact, and that contact's
-- messages go back to the unmatched list. Nothing is deleted.
create function private.unlink_patient_contact(_patient uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  contact text;
begin
  if not ((select private.has_role('pa')) or (select private.has_role('admin'))) or not private.in_scope(_patient) then
    raise exception 'Only PAs and admins can unlink a patient''s GoHighLevel contact.' using errcode = '42501';
  end if;
  select p.ghl_contact_id into contact from public.patient_profiles p where p.id = _patient;
  if contact is null then
    raise exception 'This patient has no GoHighLevel contact.' using errcode = '22023';
  end if;
  update public.patient_profiles set ghl_contact_id = null where id = _patient;
  update public.patient_messages set patient_id = null, archived_at = null
  where patient_id = _patient and ghl_contact_id = contact;
end;
$$;

-- A PA or admin sets aside an unmatched sender's messages, such as marketing replies. They are kept.
create function private.dismiss_unmatched_contact(_contact text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not ((select private.has_role('pa')) or (select private.has_role('admin'))) then
    raise exception 'Only PAs and admins can dismiss messages.' using errcode = '42501';
  end if;
  update public.patient_messages set archived_at = now()
  where ghl_contact_id = _contact and patient_id is null and archived_at is null;
end;
$$;

-- The inbox: patients with messages, newest first, with what is unread for the signed-in person.
create function private.patient_message_inbox()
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
      coalesce(nullif(left(regexp_replace(m.body, '\s+', ' ', 'g'), 140), ''), m.subject, '') as preview
    from public.patient_messages m
    where m.patient_id is not null
    order by m.patient_id, m.sent_at desc
  )
  select l.patient_id, p.first_name || ' ' || p.last_name, p.clinic_ref, l.sent_at, l.channel, l.direction, l.preview,
    (select count(*)::integer from public.patient_messages x
      where x.patient_id = l.patient_id and x.direction = 'inbound'
        and x.sent_at > coalesce((select r.read_at from public.patient_message_reads r
                                  where r.patient_id = l.patient_id and r.user_id = (select auth.uid())), '-infinity'::timestamptz))
  from latest l
  join public.patient_profiles p on p.id = l.patient_id
  where private.in_scope(l.patient_id)
  order by l.sent_at desc
  limit 300;
$$;

-- Wrappers ------------------------------------------------------------------------------------------------

create function public.store_ghl_messages(_contact text, _messages jsonb)
returns integer language sql security invoker set search_path = ''
as $$ select private.store_ghl_messages(_contact, _messages); $$;
create function public.known_ghl_messages(_ids text[])
returns setof text language sql security invoker set search_path = ''
as $$ select * from private.known_ghl_messages(_ids); $$;
create function public.ghl_synced_at(_contact text)
returns timestamptz language sql security invoker set search_path = ''
as $$ select private.ghl_synced_at(_contact); $$;
create function public.mark_patient_messages_read(_patient uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.mark_patient_messages_read(_patient); $$;
create function public.link_unmatched_contact(_contact text, _patient uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.link_unmatched_contact(_contact, _patient); $$;
create function public.unlink_patient_contact(_patient uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.unlink_patient_contact(_patient); $$;
create function public.dismiss_unmatched_contact(_contact text)
returns void language sql security invoker set search_path = ''
as $$ select private.dismiss_unmatched_contact(_contact); $$;
create function public.patient_message_inbox()
returns table (patient_id uuid, patient_name text, clinic_ref text, last_at timestamptz, last_channel text, last_direction text, preview text, unread integer)
language sql security invoker set search_path = ''
as $$ select * from private.patient_message_inbox(); $$;

revoke all on function
  private.store_ghl_messages(text, jsonb), public.store_ghl_messages(text, jsonb),
  private.ghl_synced_at(text), public.ghl_synced_at(text),
  private.known_ghl_messages(text[]), public.known_ghl_messages(text[]),
  private.mark_patient_messages_read(uuid), public.mark_patient_messages_read(uuid),
  private.link_unmatched_contact(text, uuid), public.link_unmatched_contact(text, uuid),
  private.dismiss_unmatched_contact(text), public.dismiss_unmatched_contact(text),
  private.unlink_patient_contact(uuid), public.unlink_patient_contact(uuid),
  private.patient_message_inbox(), public.patient_message_inbox()
  from public, anon, authenticated;

-- The server stores and checks; signed-in people read, link and dismiss.
grant execute on function
  private.store_ghl_messages(text, jsonb), public.store_ghl_messages(text, jsonb),
  private.ghl_synced_at(text), public.ghl_synced_at(text),
  private.known_ghl_messages(text[]), public.known_ghl_messages(text[])
  to service_role;
grant execute on function
  private.mark_patient_messages_read(uuid), public.mark_patient_messages_read(uuid),
  private.link_unmatched_contact(text, uuid), public.link_unmatched_contact(text, uuid),
  private.dismiss_unmatched_contact(text), public.dismiss_unmatched_contact(text),
  private.unlink_patient_contact(uuid), public.unlink_patient_contact(uuid),
  private.patient_message_inbox(), public.patient_message_inbox()
  to authenticated;
