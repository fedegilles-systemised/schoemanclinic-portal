-- Team messages: the clinic's own Slack, for staff only (Dr Schoeman's request, December 2026).
--
-- Channels are open (every active staff member can see, read and join them) or private (members
-- only). Direct messages are private to the people in them, one to one or a small group, and
-- nobody can be added to one later: a new group is a new conversation. Admins have no extra
-- access to private channels or direct messages.
--
-- Messages can be threaded, carry files (PDF or image) and reactions, and mention colleagues, who
-- get a notice in the bell. An author edits or removes their own message: the earlier text moves
-- to private.chat_message_history, which nobody signed in can read, so nothing is erased. Every
-- write goes through a function; signed-in people only read, through row-level security.
-- Patients never reach any of it.

-- Who may use messages: an active staff member whose account is not suspended. ---------------------

create function private.is_chat_user(_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles r
    join public.profiles p on p.id = r.user_id
    where r.user_id = _user and r.role <> 'patient' and p.status = 'active'
      and private.is_active_staff(r.user_id)
  );
$$;
comment on function private.is_chat_user(uuid) is 'An active staff member with an active account: the only people who use team messages.';

-- Tables ------------------------------------------------------------------------------------------------

create table public.chat_channels (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('channel', 'dm')),
  name text check (name is null or name ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  topic text check (topic is null or char_length(topic) <= 250),
  is_private boolean not null default false,
  dm_key text unique,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint chat_channels_shape check (
    (kind = 'channel' and name is not null and dm_key is null)
    or (kind = 'dm' and name is null and topic is null and is_private and dm_key is not null)
  )
);
comment on table public.chat_channels is 'A team channel (open or private) or a direct message between staff. Archived, never deleted.';
comment on column public.chat_channels.dm_key is 'For a direct message: its members'' ids in order, so the same people reopen the same conversation.';
-- Open channel names are unique. Private channels are not checked against anything, so a name
-- cannot reveal that a private channel exists.
create unique index chat_channels_name_key on public.chat_channels (name) where kind = 'channel' and not is_private and archived_at is null;
create index chat_channels_created_by_idx on public.chat_channels (created_by);

create table public.chat_members (
  channel_id uuid not null references public.chat_channels (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  added_by uuid references public.profiles (id) on delete restrict,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  last_read_at timestamptz not null default now(),
  primary key (channel_id, user_id)
);
comment on table public.chat_members is 'Who is in a channel or direct message, and how far they have read. Leaving keeps the row.';
create index chat_members_user_idx on public.chat_members (user_id) where left_at is null;
create index chat_members_added_by_idx on public.chat_members (added_by);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.chat_channels (id) on delete restrict,
  author_id uuid not null references public.profiles (id) on delete restrict,
  parent_id uuid references public.chat_messages (id) on delete restrict,
  body text not null check (char_length(body) <= 4000),
  mentions uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  removed_at timestamptz,
  constraint chat_messages_body check (removed_at is not null or char_length(btrim(body)) > 0 or body = '')
);
comment on table public.chat_messages is 'A message in a channel or direct message. A reply names its thread''s first message. A removed message keeps its row with an empty body; the text is kept in private.chat_message_history.';
create index chat_messages_channel_idx on public.chat_messages (channel_id, created_at);
create index chat_messages_parent_idx on public.chat_messages (parent_id, created_at) where parent_id is not null;
create index chat_messages_author_idx on public.chat_messages (author_id);

create table public.chat_reactions (
  message_id uuid not null references public.chat_messages (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  reaction text not null check (reaction in ('thumbs-up', 'done', 'seen', 'thanks', 'heart', 'question')),
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, reaction)
);
comment on table public.chat_reactions is 'A reaction from a fixed set. Taking one back sets removed_at.';
create index chat_reactions_user_idx on public.chat_reactions (user_id);

create table public.chat_files (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages (id) on delete restrict,
  storage_path text not null unique check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|png|jpg)$'),
  file_name text not null check (char_length(btrim(file_name)) between 1 and 200),
  content_type text not null check (content_type in ('application/pdf', 'image/png', 'image/jpeg')),
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  created_at timestamptz not null default now()
);
comment on table public.chat_files is 'A file sent with a message, in the private chat bucket at <channel id>/<random id>.<ext>.';
create index chat_files_message_idx on public.chat_files (message_id);

-- Earlier text of edited and removed messages. Not exposed: no grants, read only by the database owner.
create table private.chat_message_history (
  id bigint generated always as identity primary key,
  message_id uuid not null references public.chat_messages (id) on delete restrict,
  body text not null,
  reason text not null check (reason in ('edited', 'removed')),
  replaced_by uuid not null references public.profiles (id) on delete restrict,
  replaced_at timestamptz not null default now()
);
comment on table private.chat_message_history is 'The text a message had before it was edited or removed. Kept, never shown in the app.';
create index chat_message_history_message_idx on private.chat_message_history (message_id);
create index chat_message_history_replaced_by_idx on private.chat_message_history (replaced_by);
revoke all on table private.chat_message_history from public, anon, authenticated, service_role;

-- Audit: who created and changed what (column names only, never the text).
create trigger chat_channels_write_audit_log after insert or update or delete on public.chat_channels
  for each row execute function private.write_audit_log();
create trigger chat_members_write_audit_log after insert or update of left_at or delete on public.chat_members
  for each row execute function private.write_audit_log();
create trigger chat_messages_write_audit_log after insert or update or delete on public.chat_messages
  for each row execute function private.write_audit_log();
create trigger chat_files_write_audit_log after insert or update or delete on public.chat_files
  for each row execute function private.write_audit_log();

-- Access --------------------------------------------------------------------------------------------------

-- Is the signed-in person a current member of this conversation?
create function private.chat_is_member(_channel uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_chat_user((select auth.uid())) and exists (
    select 1 from public.chat_members m
    where m.channel_id = _channel and m.user_id = (select auth.uid()) and m.left_at is null
  );
$$;

-- Can the signed-in person see this conversation? Members always; an open channel, every staff member.
create function private.chat_can_see(_channel uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_chat_user((select auth.uid())) and (
    private.chat_is_member(_channel)
    or exists (
      select 1 from public.chat_channels c
      where c.id = _channel and c.kind = 'channel' and not c.is_private and c.archived_at is null
    )
  );
$$;

create function private.chat_message_channel(_message uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.channel_id from public.chat_messages m where m.id = _message;
$$;

-- A removed message's files are no longer shown to anyone; the rows and objects are kept.
create function private.chat_message_live(_message uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.chat_messages m where m.id = _message and m.removed_at is null);
$$;

alter table public.chat_channels enable row level security;
alter table public.chat_channels force row level security;
alter table public.chat_members enable row level security;
alter table public.chat_members force row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_messages force row level security;
alter table public.chat_reactions enable row level security;
alter table public.chat_reactions force row level security;
alter table public.chat_files enable row level security;
alter table public.chat_files force row level security;

revoke all on table public.chat_channels, public.chat_members, public.chat_messages, public.chat_reactions, public.chat_files
  from public, anon, authenticated;
-- No server code needs the chat tables: the service role gets nothing.
revoke all on public.chat_channels, public.chat_members, public.chat_messages, public.chat_reactions, public.chat_files
  from service_role;
grant select on public.chat_channels, public.chat_members, public.chat_messages, public.chat_reactions, public.chat_files to authenticated;

create policy "Staff read open channels, and members read their private channels and direct messages" on public.chat_channels
  for select to authenticated
  using (private.chat_can_see(id));
create policy "Staff read the members of conversations they can see" on public.chat_members
  for select to authenticated
  using (private.chat_can_see(channel_id));
create policy "Staff read messages in conversations they can see" on public.chat_messages
  for select to authenticated
  using (private.chat_can_see(channel_id));
create policy "Staff read reactions in conversations they can see" on public.chat_reactions
  for select to authenticated
  using (private.chat_can_see(private.chat_message_channel(message_id)));
create policy "Staff read files of messages not removed, in conversations they can see" on public.chat_files
  for select to authenticated
  using (private.chat_can_see(private.chat_message_channel(message_id)) and private.chat_message_live(message_id));

-- Writes -----------------------------------------------------------------------------------------------------

create function private.chat_require_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null or not private.is_chat_user(me) then
    raise exception 'Team messages are for staff.' using errcode = '42501';
  end if;
  return me;
end;
$$;

-- Every id must be another active staff member; returns them without duplicates or the caller.
create function private.chat_check_people(_people uuid[], _me uuid)
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  people uuid[];
begin
  select coalesce(array_agg(distinct p), '{}') into people from unnest(coalesce(_people, '{}')) p where p is distinct from _me;
  if exists (select 1 from unnest(people) p where p is null or not private.is_chat_user(p)) then
    raise exception 'Only active staff can be added.' using errcode = '22023';
  end if;
  return people;
end;
$$;

-- A new channel, open or private, with its first members.
create function private.create_chat_channel(_name text, _topic text, _private boolean, _members uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.chat_require_user();
  people uuid[] := private.chat_check_people(_members, me);
  clean text := lower(btrim(coalesce(_name, '')));
  new_id uuid;
begin
  clean := regexp_replace(regexp_replace(clean, '[^a-z0-9-]+', '-', 'g'), '^-+|-+$', '', 'g');
  if clean !~ '^[a-z0-9][a-z0-9-]{0,39}$' then
    raise exception 'Use letters, numbers and dashes for the name, up to 40.' using errcode = '22023';
  end if;
  if not coalesce(_private, false)
    and exists (select 1 from public.chat_channels c where c.kind = 'channel' and not c.is_private and c.name = clean and c.archived_at is null) then
    raise exception 'There is already a channel called %.', clean using errcode = '23505';
  end if;
  insert into public.chat_channels (kind, name, topic, is_private, created_by)
  values ('channel', clean, nullif(btrim(coalesce(_topic, '')), ''), coalesce(_private, false), me)
  returning id into new_id;
  insert into public.chat_members (channel_id, user_id, added_by)
  select new_id, p, me from unnest(array_prepend(me, people)) p;
  return new_id;
end;
$$;

-- Opens the direct message between the caller and these colleagues, making it the first time.
create function private.open_direct_message(_people uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.chat_require_user();
  people uuid[] := private.chat_check_people(_people, me);
  everyone uuid[];
  key text;
  found uuid;
begin
  if cardinality(people) < 1 or cardinality(people) > 8 then
    raise exception 'Choose between one and eight colleagues.' using errcode = '22023';
  end if;
  select array_agg(p order by p) into everyone from unnest(array_prepend(me, people)) p;
  key := array_to_string(everyone, ',');
  select c.id into found from public.chat_channels c where c.dm_key = key;
  if found is null then
    insert into public.chat_channels (kind, is_private, dm_key, created_by)
    values ('dm', true, key, me)
    returning id into found;
    insert into public.chat_members (channel_id, user_id, added_by)
    select found, p, me from unnest(everyone) p;
  end if;
  return found;
end;
$$;

-- Joins an open channel, or rejoins one left earlier.
create function private.join_chat_channel(_channel uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.chat_require_user();
begin
  if not exists (select 1 from public.chat_channels c where c.id = _channel and c.kind = 'channel' and not c.is_private and c.archived_at is null) then
    raise exception 'Only open channels can be joined.' using errcode = '42501';
  end if;
  insert into public.chat_members (channel_id, user_id, added_by)
  values (_channel, me, me)
  on conflict (channel_id, user_id) do update set left_at = null, joined_at = now(), last_read_at = now()
  where public.chat_members.left_at is not null;
end;
$$;

-- A member adds colleagues to a channel. Direct messages keep the people they started with.
create function private.add_chat_members(_channel uuid, _people uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.chat_require_user();
  people uuid[] := private.chat_check_people(_people, me);
begin
  if not private.chat_is_member(_channel)
    or not exists (select 1 from public.chat_channels c where c.id = _channel and c.kind = 'channel' and c.archived_at is null) then
    raise exception 'Only members of a channel can add people to it.' using errcode = '42501';
  end if;
  insert into public.chat_members (channel_id, user_id, added_by)
  select _channel, p, me from unnest(people) p
  on conflict (channel_id, user_id) do update set left_at = null, joined_at = now(), added_by = excluded.added_by
  where public.chat_members.left_at is not null;
end;
$$;

create function private.leave_chat_channel(_channel uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.chat_require_user();
begin
  if not exists (select 1 from public.chat_channels c where c.id = _channel and c.kind = 'channel') then
    raise exception 'You can leave channels, not direct messages.' using errcode = '22023';
  end if;
  update public.chat_members set left_at = now()
  where channel_id = _channel and user_id = me and left_at is null;
end;
$$;

-- A member changes a channel's topic. Archiving, which cannot be undone in the app, is for the person
-- who made the channel, or an admin.
create function private.update_chat_channel(_channel uuid, _topic text, _archive boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.chat_require_user();
begin
  if not private.chat_is_member(_channel)
    or not exists (select 1 from public.chat_channels c where c.id = _channel and c.kind = 'channel' and c.archived_at is null) then
    raise exception 'Only members of a channel can change it.' using errcode = '42501';
  end if;
  if coalesce(_archive, false) and not (
    exists (select 1 from public.chat_channels c where c.id = _channel and c.created_by = me) or private.has_role('admin')
  ) then
    raise exception 'Only the person who made the channel, or an admin, can archive it.' using errcode = '42501';
  end if;
  if _topic is not null and char_length(btrim(_topic)) > 250 then
    raise exception 'Use 250 characters or fewer for the topic.' using errcode = '22023';
  end if;
  update public.chat_channels
  set topic = case when _topic is null then topic else nullif(btrim(_topic), '') end,
      archived_at = case when coalesce(_archive, false) then now() else archived_at end
  where id = _channel;
end;
$$;

-- Posts a message (a reply when _parent is given), with any files already uploaded to the chat
-- bucket, and tells the members it mentions. _files is [{"path","name","type","size"}].
create function private.post_chat_message(_channel uuid, _body text, _parent uuid, _mentions uuid[], _files jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.chat_require_user();
  clean text := btrim(coalesce(_body, ''));
  files jsonb := coalesce(_files, '[]'::jsonb);
  file jsonb;
  tagged uuid[];
  new_id uuid;
  where_label text;
  me_name text;
begin
  if not private.chat_is_member(_channel)
    or exists (select 1 from public.chat_channels c where c.id = _channel and c.archived_at is not null) then
    raise exception 'You are not a member of this conversation.' using errcode = '42501';
  end if;
  if jsonb_typeof(files) <> 'array' or jsonb_array_length(files) > 10 then
    raise exception 'Attach up to ten files.' using errcode = '22023';
  end if;
  if clean = '' and jsonb_array_length(files) = 0 then
    raise exception 'Write a message or attach a file.' using errcode = '22023';
  end if;
  if char_length(clean) > 4000 then
    raise exception 'Use 4,000 characters or fewer.' using errcode = '22023';
  end if;
  if _parent is not null and not exists (
    select 1 from public.chat_messages m where m.id = _parent and m.channel_id = _channel and m.parent_id is null
  ) then
    raise exception 'That thread is not in this conversation.' using errcode = '22023';
  end if;

  -- Only current members can be mentioned.
  select coalesce(array_agg(distinct t), '{}') into tagged
  from unnest(coalesce(_mentions, '{}')) t
  join public.chat_members m on m.channel_id = _channel and m.user_id = t and m.left_at is null
  where t <> me;

  insert into public.chat_messages (channel_id, author_id, parent_id, body, mentions)
  values (_channel, me, _parent, clean, tagged)
  returning id into new_id;

  for file in select * from jsonb_array_elements(files) loop
    if (file ->> 'path') is null or split_part(file ->> 'path', '/', 1) <> _channel::text
      or not exists (select 1 from storage.objects o where o.bucket_id = 'chat' and o.name = file ->> 'path' and o.owner_id = me::text) then
      raise exception 'A file did not upload. Please try again.' using errcode = '22023';
    end if;
    insert into public.chat_files (message_id, storage_path, file_name, content_type, size_bytes)
    values (new_id, file ->> 'path', left(btrim(file ->> 'name'), 200), file ->> 'type', (file ->> 'size')::integer);
  end loop;

  update public.chat_members set last_read_at = now() where channel_id = _channel and user_id = me;

  if cardinality(tagged) > 0 then
    select coalesce(c.name, null) into where_label from public.chat_channels c where c.id = _channel;
    select p.full_name into me_name from public.profiles p where p.id = me;
    insert into public.notifications (user_id, topic, title, body, link)
    select t, 'messages'::public.notification_topic,
      'You were mentioned',
      coalesce(me_name, 'A colleague') || ' mentioned you in ' || case when where_label is null then 'a direct message' else '#' || where_label end || '.',
      '/clinic/messages/' || _channel::text || case when _parent is null then '' else '?thread=' || _parent::text end
    from unnest(tagged) t;
  end if;
  return new_id;
end;
$$;

-- An author edits their own message; the earlier text is kept.
create function private.edit_chat_message(_message uuid, _body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.chat_require_user();
  clean text := btrim(coalesce(_body, ''));
  old_body text;
begin
  select m.body into old_body from public.chat_messages m
  where m.id = _message and m.author_id = me and m.removed_at is null and private.chat_is_member(m.channel_id);
  if not found then
    raise exception 'You can edit only your own messages.' using errcode = '42501';
  end if;
  if clean = '' or char_length(clean) > 4000 then
    raise exception 'Write between 1 and 4,000 characters.' using errcode = '22023';
  end if;
  if clean = old_body then
    return;
  end if;
  insert into private.chat_message_history (message_id, body, reason, replaced_by) values (_message, old_body, 'edited', me);
  update public.chat_messages set body = clean, edited_at = now() where id = _message;
end;
$$;

-- An author removes their own message: it shows as removed; the text is kept out of sight.
create function private.remove_chat_message(_message uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.chat_require_user();
  old_body text;
begin
  select m.body into old_body from public.chat_messages m
  where m.id = _message and m.author_id = me and m.removed_at is null and private.chat_is_member(m.channel_id);
  if not found then
    raise exception 'You can remove only your own messages.' using errcode = '42501';
  end if;
  insert into private.chat_message_history (message_id, body, reason, replaced_by) values (_message, old_body, 'removed', me);
  update public.chat_messages set body = '', removed_at = now() where id = _message;
end;
$$;

-- Adds a reaction, or takes it back if it is already there.
create function private.toggle_chat_reaction(_message uuid, _reaction text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.chat_require_user();
begin
  if not private.chat_is_member(private.chat_message_channel(_message))
    or exists (select 1 from public.chat_messages m where m.id = _message and m.removed_at is not null) then
    raise exception 'You are not a member of this conversation.' using errcode = '42501';
  end if;
  insert into public.chat_reactions (message_id, user_id, reaction)
  values (_message, me, _reaction)
  on conflict (message_id, user_id, reaction) do update
    set removed_at = case when public.chat_reactions.removed_at is null then now() else null end,
        created_at = case when public.chat_reactions.removed_at is null then public.chat_reactions.created_at else now() end;
end;
$$;

create function private.mark_chat_read(_channel uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.chat_require_user();
begin
  -- Written only when something newer has arrived, so an open tab does not write on every check.
  update public.chat_members m set last_read_at = now()
  where m.channel_id = _channel and m.user_id = me and m.left_at is null
    and exists (select 1 from public.chat_messages x where x.channel_id = _channel and x.created_at > m.last_read_at);
end;
$$;

-- The signed-in person's conversations, with unread counts and, for a direct message, who is in it.
create function private.my_chat_conversations()
returns table (
  channel_id uuid,
  kind text,
  name text,
  topic text,
  is_private boolean,
  people text,
  unread integer,
  last_message_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.kind, c.name, c.topic, c.is_private,
    case when c.kind = 'dm' then (
      select string_agg(p.full_name, ', ' order by p.full_name)
      from public.chat_members o join public.profiles p on p.id = o.user_id
      where o.channel_id = c.id and o.user_id <> (select auth.uid())
    ) end,
    (select count(*)::integer from public.chat_messages x
      where x.channel_id = c.id and x.parent_id is null and x.removed_at is null
        and x.author_id <> (select auth.uid()) and x.created_at > m.last_read_at),
    (select max(x.created_at) from public.chat_messages x where x.channel_id = c.id)
  from public.chat_members m
  join public.chat_channels c on c.id = m.channel_id
  where m.user_id = (select auth.uid()) and m.left_at is null and c.archived_at is null
    and private.is_chat_user((select auth.uid()));
$$;

-- Wrappers for the API, run as the caller. --------------------------------------------------------------------

create function public.create_chat_channel(_name text, _topic text, _private boolean, _members uuid[])
returns uuid language sql security invoker set search_path = ''
as $$ select private.create_chat_channel(_name, _topic, _private, _members); $$;
create function public.open_direct_message(_people uuid[])
returns uuid language sql security invoker set search_path = ''
as $$ select private.open_direct_message(_people); $$;
create function public.join_chat_channel(_channel uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.join_chat_channel(_channel); $$;
create function public.add_chat_members(_channel uuid, _people uuid[])
returns void language sql security invoker set search_path = ''
as $$ select private.add_chat_members(_channel, _people); $$;
create function public.leave_chat_channel(_channel uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.leave_chat_channel(_channel); $$;
create function public.update_chat_channel(_channel uuid, _topic text, _archive boolean)
returns void language sql security invoker set search_path = ''
as $$ select private.update_chat_channel(_channel, _topic, _archive); $$;
create function public.post_chat_message(_channel uuid, _body text, _parent uuid, _mentions uuid[], _files jsonb)
returns uuid language sql security invoker set search_path = ''
as $$ select private.post_chat_message(_channel, _body, _parent, _mentions, _files); $$;
create function public.edit_chat_message(_message uuid, _body text)
returns void language sql security invoker set search_path = ''
as $$ select private.edit_chat_message(_message, _body); $$;
create function public.remove_chat_message(_message uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.remove_chat_message(_message); $$;
create function public.toggle_chat_reaction(_message uuid, _reaction text)
returns void language sql security invoker set search_path = ''
as $$ select private.toggle_chat_reaction(_message, _reaction); $$;
create function public.mark_chat_read(_channel uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.mark_chat_read(_channel); $$;
create function public.my_chat_conversations()
returns table (channel_id uuid, kind text, name text, topic text, is_private boolean, people text, unread integer, last_message_at timestamptz)
language sql security invoker set search_path = ''
as $$ select * from private.my_chat_conversations(); $$;

revoke all on function
  private.is_chat_user(uuid), private.chat_is_member(uuid), private.chat_can_see(uuid), private.chat_message_channel(uuid),
  private.chat_message_live(uuid), private.chat_require_user(), private.chat_check_people(uuid[], uuid),
  private.create_chat_channel(text, text, boolean, uuid[]), public.create_chat_channel(text, text, boolean, uuid[]),
  private.open_direct_message(uuid[]), public.open_direct_message(uuid[]),
  private.join_chat_channel(uuid), public.join_chat_channel(uuid),
  private.add_chat_members(uuid, uuid[]), public.add_chat_members(uuid, uuid[]),
  private.leave_chat_channel(uuid), public.leave_chat_channel(uuid),
  private.update_chat_channel(uuid, text, boolean), public.update_chat_channel(uuid, text, boolean),
  private.post_chat_message(uuid, text, uuid, uuid[], jsonb), public.post_chat_message(uuid, text, uuid, uuid[], jsonb),
  private.edit_chat_message(uuid, text), public.edit_chat_message(uuid, text),
  private.remove_chat_message(uuid), public.remove_chat_message(uuid),
  private.toggle_chat_reaction(uuid, text), public.toggle_chat_reaction(uuid, text),
  private.mark_chat_read(uuid), public.mark_chat_read(uuid),
  private.my_chat_conversations(), public.my_chat_conversations()
  from public, anon, authenticated;

-- Row-level security and the storage policy call these for signed-in people.
grant execute on function private.is_chat_user(uuid), private.chat_is_member(uuid), private.chat_can_see(uuid), private.chat_message_channel(uuid),
  private.chat_message_live(uuid)
  to authenticated;
grant execute on function
  private.chat_require_user(), private.chat_check_people(uuid[], uuid),
  private.create_chat_channel(text, text, boolean, uuid[]), public.create_chat_channel(text, text, boolean, uuid[]),
  private.open_direct_message(uuid[]), public.open_direct_message(uuid[]),
  private.join_chat_channel(uuid), public.join_chat_channel(uuid),
  private.add_chat_members(uuid, uuid[]), public.add_chat_members(uuid, uuid[]),
  private.leave_chat_channel(uuid), public.leave_chat_channel(uuid),
  private.update_chat_channel(uuid, text, boolean), public.update_chat_channel(uuid, text, boolean),
  private.post_chat_message(uuid, text, uuid, uuid[], jsonb), public.post_chat_message(uuid, text, uuid, uuid[], jsonb),
  private.edit_chat_message(uuid, text), public.edit_chat_message(uuid, text),
  private.remove_chat_message(uuid), public.remove_chat_message(uuid),
  private.toggle_chat_reaction(uuid, text), public.toggle_chat_reaction(uuid, text),
  private.mark_chat_read(uuid), public.mark_chat_read(uuid),
  private.my_chat_conversations(), public.my_chat_conversations()
  to authenticated;

-- Files: a private bucket. A member uploads into their conversation's folder; anyone who can see the
-- conversation reads a file once it is attached to a message. Nothing is replaced or deleted.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat', 'chat', false, 10485760, array['application/pdf', 'image/png', 'image/jpeg']);

create function private.can_read_chat_object(_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.chat_files f
    join public.chat_messages m on m.id = f.message_id
    where f.storage_path = _name and m.removed_at is null and private.chat_can_see(m.channel_id)
  );
$$;
revoke all on function private.can_read_chat_object(text) from public, anon, authenticated;
grant execute on function private.can_read_chat_object(text) to authenticated;

create policy "Staff read files in conversations they can see" on storage.objects
  for select to authenticated
  using (bucket_id = 'chat' and private.can_read_chat_object(name));

create policy "Members upload files into their conversations" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'chat'
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|png|jpg)$'
    and private.chat_is_member(private.try_uuid(split_part(name, '/', 1)))
  );

-- #general, an open channel for the whole team, with every current staff member in it. Made by the
-- first admin (or, failing one, the first staff member); a database with no staff yet gets none.
with maker as (
  select p.id
  from public.profiles p
  join public.user_roles r on r.user_id = p.id and r.role <> 'patient'
  where private.is_chat_user(p.id)
  order by (r.role = 'admin') desc, p.created_at
  limit 1
), made as (
  insert into public.chat_channels (kind, name, topic, is_private, created_by)
  select 'channel', 'general', 'The whole team', false, id from maker
  returning id, created_by
)
insert into public.chat_members (channel_id, user_id, added_by)
select made.id, p.id, made.created_by
from made, public.profiles p
where private.is_chat_user(p.id);
