-- The full GoHighLevel history comes across by itself (George, for the clinic, 4 December 2026):
-- no admin button. Clinic Hub remembers how far back through GoHighLevel's conversations it has
-- come and carries on a page at a time, in the regular check while the team uses Clinic Hub and in
-- the daily run, until it reaches the oldest conversation.

create table private.ghl_import_progress (
  id boolean primary key default true check (id),
  -- The lastMessageDate (milliseconds) to carry on before; null to start from the newest.
  cursor_ms bigint,
  finished_at timestamptz,
  updated_at timestamptz not null default now()
);
revoke all on table private.ghl_import_progress from public, anon, authenticated, service_role;
insert into private.ghl_import_progress (id, updated_at) values (true, '-infinity') on conflict do nothing;

create function private.ghl_import_state()
returns table (cursor_ms bigint, finished_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$ select p.cursor_ms, p.finished_at from private.ghl_import_progress p where p.id; $$;

create function private.save_ghl_import(_cursor_ms bigint, _finished boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.ghl_import_progress
  set cursor_ms = _cursor_ms, finished_at = case when _finished then now() else null end, updated_at = now()
  where id;
$$;

-- One import step at a time for the whole clinic, as for the regular check: true, and the time noted,
-- if the last step started more than _gap_seconds ago.
create function private.claim_ghl_import_run(_gap_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  update private.ghl_import_progress set updated_at = now()
  where id and finished_at is null and updated_at < now() - make_interval(secs => greatest(_gap_seconds, 30));
  get diagnostics n = row_count;
  return n > 0;
end;
$$;
create function public.claim_ghl_import_run(_gap_seconds integer)
returns boolean language sql security invoker set search_path = ''
as $$ select private.claim_ghl_import_run(_gap_seconds); $$;

-- For admins, through their own session: how far the import has come.
create function private.ghl_import_progress_for_admin()
returns table (cursor_ms bigint, finished_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$ select p.cursor_ms, p.finished_at from private.ghl_import_progress p where p.id and (select private.has_role('admin')); $$;
create function public.ghl_import_progress_for_admin()
returns table (cursor_ms bigint, finished_at timestamptz) language sql stable security invoker set search_path = ''
as $$ select * from private.ghl_import_progress_for_admin(); $$;
revoke all on function private.ghl_import_progress_for_admin(), public.ghl_import_progress_for_admin(), private.claim_ghl_import_run(integer), public.claim_ghl_import_run(integer)
  from public, anon, authenticated;
grant execute on function private.ghl_import_progress_for_admin(), public.ghl_import_progress_for_admin() to authenticated;
grant execute on function private.claim_ghl_import_run(integer), public.claim_ghl_import_run(integer) to service_role;

create function public.ghl_import_state()
returns table (cursor_ms bigint, finished_at timestamptz) language sql stable security invoker set search_path = ''
as $$ select * from private.ghl_import_state(); $$;
create function public.save_ghl_import(_cursor_ms bigint, _finished boolean)
returns void language sql security invoker set search_path = ''
as $$ select private.save_ghl_import(_cursor_ms, _finished); $$;

revoke all on function private.ghl_import_state(), public.ghl_import_state(), private.save_ghl_import(bigint, boolean), public.save_ghl_import(bigint, boolean)
  from public, anon, authenticated;
grant execute on function private.ghl_import_state(), public.ghl_import_state(), private.save_ghl_import(bigint, boolean), public.save_ghl_import(bigint, boolean)
  to service_role;

-- Unread counts for everyone in the inbox, not only patients: how far each PA or admin has read each
-- GoHighLevel contact who is not linked to a patient.
create table public.contact_message_reads (
  user_id uuid not null references public.profiles (id) on delete restrict,
  ghl_contact_id text not null check (char_length(ghl_contact_id) between 1 and 100),
  read_at timestamptz not null default now(),
  primary key (user_id, ghl_contact_id)
);
comment on table public.contact_message_reads is 'How far each PA or admin has read each GoHighLevel contact''s messages, for their unread counts.';
alter table public.contact_message_reads enable row level security;
alter table public.contact_message_reads force row level security;
revoke all on table public.contact_message_reads from public, anon, authenticated, service_role;
grant select on public.contact_message_reads to authenticated;
create policy "People read their own contact read markers" on public.contact_message_reads
  for select to authenticated
  using (user_id = (select auth.uid()));

create function private.mark_contact_messages_read(_contact text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not ((select private.has_role('pa')) or (select private.has_role('admin'))) or (select auth.uid()) is null then
    raise exception 'Only PAs and admins open contacts.' using errcode = '42501';
  end if;
  if _contact is null or _contact !~ '^[A-Za-z0-9_-]{1,100}$' then
    raise exception 'That is not a contact.' using errcode = '22023';
  end if;
  insert into public.contact_message_reads (user_id, ghl_contact_id, read_at)
  values ((select auth.uid()), _contact, now())
  on conflict (user_id, ghl_contact_id) do update set read_at = now();
end;
$$;
create function public.mark_contact_messages_read(_contact text)
returns void language sql security invoker set search_path = ''
as $$ select private.mark_contact_messages_read(_contact); $$;
revoke all on function private.mark_contact_messages_read(text), public.mark_contact_messages_read(text) from public, anon, authenticated;
grant execute on function private.mark_contact_messages_read(text), public.mark_contact_messages_read(text) to authenticated;

-- For the sidebar: how many contacts (not patients) have written in the last 30 days since this PA
-- or admin last opened them. Older history, such as the imported years, is not counted as unread.
create function private.contact_unread_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when (select private.has_role('pa')) or (select private.has_role('admin')) then
    (select count(distinct m.ghl_contact_id)::integer
     from public.patient_messages m
     left join public.contact_message_reads r on r.ghl_contact_id = m.ghl_contact_id and r.user_id = (select auth.uid())
     where m.patient_id is null and m.archived_at is null and m.direction = 'inbound' and m.channel <> 'call'
       and m.sent_at > now() - interval '30 days'
       and m.sent_at > coalesce(r.read_at, '-infinity'::timestamptz))
  else 0 end;
$$;
create function public.contact_unread_count()
returns integer language sql stable security invoker set search_path = ''
as $$ select private.contact_unread_count(); $$;
revoke all on function private.contact_unread_count(), public.contact_unread_count() from public, anon, authenticated;
grant execute on function private.contact_unread_count(), public.contact_unread_count() to authenticated;

-- A team member leaves (flow 13): an admin switches their account off, or back on, from Team and
-- settings. Nothing is deleted; their records stay, signed in their name. Switching off withdraws
-- their Google access too (the existing leaver trigger). An admin cannot switch themselves off.
create function private.list_team_members()
returns table (profile_id uuid, full_name text, email text, roles text[], suspended boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.email,
    array(select r.role::text from public.user_roles r where r.user_id = p.id and r.role <> 'patient' order by r.role::text),
    p.status = 'suspended'
  from public.profiles p
  where (select private.has_role('admin'))
    and exists (select 1 from public.user_roles r where r.user_id = p.id and r.role <> 'patient')
  order by p.status = 'suspended', p.full_name;
$$;
create function public.list_team_members()
returns table (profile_id uuid, full_name text, email text, roles text[], suspended boolean)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_team_members(); $$;

create function private.set_team_member_suspended(_user uuid, _suspended boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.has_role('admin')) or (select auth.uid()) is null then
    raise exception 'Only admins switch team accounts on or off.' using errcode = '42501';
  end if;
  if _user = (select auth.uid()) then
    raise exception 'You cannot switch off your own account.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.user_roles r where r.user_id = _user and r.role <> 'patient') then
    raise exception 'That is not a member of the team.' using errcode = '22023';
  end if;
  if exists (select 1 from public.profiles p where p.id = _user and p.status = 'invited') then
    raise exception 'They have not accepted their invitation yet. Withdraw the invitation instead.' using errcode = '22023';
  end if;
  update public.profiles set status = case when _suspended then 'suspended' else 'active' end::public.account_status
  where id = _user;
end;
$$;
create function public.set_team_member_suspended(_user uuid, _suspended boolean)
returns void language sql security invoker set search_path = ''
as $$ select private.set_team_member_suspended(_user, _suspended); $$;

revoke all on function private.list_team_members(), public.list_team_members(), private.set_team_member_suspended(uuid, boolean), public.set_team_member_suspended(uuid, boolean)
  from public, anon, authenticated;
grant execute on function private.list_team_members(), public.list_team_members(), private.set_team_member_suspended(uuid, boolean), public.set_team_member_suspended(uuid, boolean)
  to authenticated;

-- Patients' unread counts, like contacts', cover the last 30 days only.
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
        -- Only the last 30 days: the imported years of history are not unread for everyone.
        and x.sent_at > now() - interval '30 days'
        and x.sent_at > coalesce((select r.read_at from public.patient_message_reads r
                                  where r.patient_id = l.patient_id and r.user_id = (select auth.uid())), '-infinity'::timestamptz))
  from latest l
  join public.patient_profiles p on p.id = l.patient_id
  where private.in_scope(l.patient_id)
  order by l.sent_at desc
  limit 300;
$$;
