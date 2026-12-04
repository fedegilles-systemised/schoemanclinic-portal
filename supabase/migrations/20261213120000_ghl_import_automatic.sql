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
insert into private.ghl_import_progress (id) values (true) on conflict do nothing;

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
  if _contact is null or char_length(_contact) not between 1 and 100 then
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
