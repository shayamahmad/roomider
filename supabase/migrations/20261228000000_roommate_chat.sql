-- Private chat between registered roommates (WhatsApp-style).
-- Run in the Supabase SQL Editor after 20261227000000_private_roommates.sql. Safe to run more than once.
--
-- - Only the two roommates in a connection can read or send messages in it.
-- - New messages can be sent only while the connection is accepted; after it ends the history stays read-only.
-- - Ticks: sent (row exists) → delivered (their app received it) → read (they opened the chat).
-- - Replies, emoji reactions, and "delete for everyone" (sender, within 48 hours).
-- - Delivery, read, reactions and deletes go through the functions below; no direct update/delete policies.

-- ---------------------------------------------------------------------------
-- 1. Messages
-- ---------------------------------------------------------------------------
create table if not exists public.roommate_messages (
  id             uuid primary key default gen_random_uuid(),
  connection_id  uuid not null references public.roommate_connections(id) on delete cascade,
  sender_id      uuid not null references auth.users(id) on delete cascade,
  body           text,
  reply_to       uuid references public.roommate_messages(id) on delete set null,
  reactions      jsonb not null default '{}'::jsonb,   -- { "<user id>": "👍" }
  created_at     timestamptz not null default now(),
  delivered_at   timestamptz,
  read_at        timestamptz,
  deleted_at     timestamptz,
  check ((deleted_at is null and char_length(body) between 1 and 4000) or (deleted_at is not null and body is null))
);
create index if not exists roommate_messages_conn_idx on public.roommate_messages (connection_id, created_at);
create index if not exists roommate_messages_unread_idx on public.roommate_messages (connection_id, sender_id) where read_at is null;

alter table public.roommate_messages enable row level security;

-- Is the signed-in user one of the two people in this connection?
create or replace function public.is_roommate_member(p_connection uuid, p_only_active boolean default false)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.roommate_connections c
     where c.id = p_connection
       and auth.uid() in (c.requester_id, c.addressee_id)
       and (c.status = 'accepted' or (not p_only_active and c.status = 'ended'))
  )
$$;

drop policy if exists "roommate_messages_read_member" on public.roommate_messages;
create policy "roommate_messages_read_member" on public.roommate_messages
  for select to authenticated
  using (public.is_roommate_member(connection_id));

drop policy if exists "roommate_messages_send_member" on public.roommate_messages;
create policy "roommate_messages_send_member" on public.roommate_messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_roommate_member(connection_id, true)
    and delivered_at is null and read_at is null and deleted_at is null
    and reactions = '{}'::jsonb
  );

-- A reply must point at a message in the same chat; timestamps are set by the server.
create or replace function public.check_roommate_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.reply_to is not null and not exists (
    select 1 from public.roommate_messages m where m.id = new.reply_to and m.connection_id = new.connection_id
  ) then
    new.reply_to := null;
  end if;
  new.created_at := now();
  return new;
end $$;

drop trigger if exists before_roommate_message on public.roommate_messages;
create trigger before_roommate_message
  before insert on public.roommate_messages
  for each row execute function public.check_roommate_message();

-- ---------------------------------------------------------------------------
-- 2. Last seen (shown only to your registered roommates)
-- ---------------------------------------------------------------------------
create table if not exists public.roommate_last_seen (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  last_seen_at  timestamptz not null default now()
);
alter table public.roommate_last_seen enable row level security; -- no policies: read through roommate_chat_peer()

-- ---------------------------------------------------------------------------
-- 3. Functions
-- ---------------------------------------------------------------------------

-- My chats with roommates (current and past), newest activity first.
create or replace function public.my_roommate_chats()
returns table (
  connection_id uuid, status text, other_id uuid, other_name text, other_avatar text,
  last_body text, last_deleted boolean, last_from_me boolean, last_at timestamptz,
  last_delivered boolean, last_read boolean, unread int, connected_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select c.id, c.status, o.uid,
         coalesce(nullif(trim(p.name), ''), 'Roomider member'), p.avatar_url,
         lm.body, lm.deleted_at is not null, lm.sender_id = auth.uid(), lm.created_at,
         lm.delivered_at is not null, lm.read_at is not null,
         (select count(*)::int from public.roommate_messages u
           where u.connection_id = c.id and u.sender_id <> auth.uid() and u.read_at is null and u.deleted_at is null),
         c.responded_at
    from public.roommate_connections c
    cross join lateral (
      select case when c.requester_id = auth.uid() then c.addressee_id else c.requester_id end as uid
    ) o
    left join public.profiles p on p.user_id = o.uid
    left join lateral (
      select m.* from public.roommate_messages m where m.connection_id = c.id order by m.created_at desc limit 1
    ) lm on true
   where auth.uid() in (c.requester_id, c.addressee_id)
     and c.status in ('accepted', 'ended')
   order by coalesce(lm.created_at, c.responded_at, c.created_at) desc
$$;

-- The other person in one chat, plus when they were last seen. Also records that I'm here now.
create or replace function public.roommate_chat_peer(p_connection uuid)
returns table (other_id uuid, other_name text, other_avatar text, other_city text, status text, last_seen_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_roommate_member(p_connection) then
    raise exception 'This chat is not available.';
  end if;
  insert into public.roommate_last_seen (user_id, last_seen_at) values (auth.uid(), now())
  on conflict (user_id) do update set last_seen_at = now();

  return query
    select o.uid, coalesce(nullif(trim(p.name), ''), 'Roomider member'), p.avatar_url, p.city, c.status,
           case when c.status = 'accepted' then ls.last_seen_at end
      from public.roommate_connections c
      cross join lateral (
        select case when c.requester_id = auth.uid() then c.addressee_id else c.requester_id end as uid
      ) o
      left join public.profiles p on p.user_id = o.uid
      left join public.roommate_last_seen ls on ls.user_id = o.uid
     where c.id = p_connection;
end $$;

-- I'm still here (called every minute while a chat is open, and when leaving).
create or replace function public.touch_roommate_last_seen()
returns void language sql security definer set search_path = public as $$
  insert into public.roommate_last_seen (user_id, last_seen_at) values (auth.uid(), now())
  on conflict (user_id) do update set last_seen_at = now()
$$;

-- My app received their messages (grey double tick). Pass null for all my chats.
create or replace function public.mark_roommate_delivered(p_connection uuid default null)
returns void language sql security definer set search_path = public as $$
  update public.roommate_messages m set delivered_at = now()
   where m.delivered_at is null and m.sender_id <> auth.uid()
     and (p_connection is null or m.connection_id = p_connection)
     and exists (select 1 from public.roommate_connections c
                  where c.id = m.connection_id and auth.uid() in (c.requester_id, c.addressee_id))
$$;

-- I opened the chat (blue double tick). Also clears the chat's notification.
create or replace function public.mark_roommate_read(p_connection uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_roommate_member(p_connection) then
    return;
  end if;
  update public.roommate_messages
     set read_at = now(), delivered_at = coalesce(delivered_at, now())
   where connection_id = p_connection and sender_id <> auth.uid() and read_at is null;
  update public.notifications set read_at = now()
   where user_id = auth.uid() and type = 'roommate' and read_at is null
     and link = '/roommates/chat/' || p_connection;
end $$;

-- React with an emoji (or remove my reaction with null).
create or replace function public.react_roommate_message(p_message uuid, p_emoji text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  m public.roommate_messages;
begin
  select * into m from public.roommate_messages where id = p_message for update;
  if not found or not public.is_roommate_member(m.connection_id, true) or m.deleted_at is not null then
    raise exception 'You can’t react to this message.';
  end if;
  if p_emoji is not null and (char_length(p_emoji) > 16 or p_emoji ~ '[A-Za-z0-9<>]') then
    raise exception 'That reaction is not allowed.';
  end if;
  update public.roommate_messages
     set reactions = case
       when p_emoji is null or reactions ->> auth.uid()::text = p_emoji then reactions - auth.uid()::text
       else reactions || jsonb_build_object(auth.uid()::text, p_emoji)
     end
   where id = p_message
   returning reactions into m.reactions;
  return m.reactions;
end $$;

-- Delete for everyone: the sender, within 48 hours. Leaves "This message was deleted".
create or replace function public.delete_roommate_message(p_message uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.roommate_messages
     set body = null, deleted_at = now(), reactions = '{}'::jsonb
   where id = p_message and sender_id = auth.uid() and deleted_at is null
     and created_at > now() - interval '48 hours';
  return found;
end $$;

-- Unread roommate messages for me (sidebar badge).
create or replace function public.roommate_unread_count()
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int
    from public.roommate_messages m
    join public.roommate_connections c on c.id = m.connection_id
   where auth.uid() in (c.requester_id, c.addressee_id)
     and m.sender_id <> auth.uid() and m.read_at is null and m.deleted_at is null
$$;

-- New message: one unread notification per chat, kept up to date (like the match chat).
create or replace function public.handle_roommate_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  recipient uuid;
  chat_link text := '/roommates/chat/' || new.connection_id;
  v_title text := 'New message from ' || coalesce(public.roomider_name(new.sender_id), 'your roommate');
  preview text := left(new.body, 120);
begin
  select case when c.requester_id = new.sender_id then c.addressee_id else c.requester_id end
    into recipient from public.roommate_connections c where c.id = new.connection_id;
  if recipient is null then
    return new;
  end if;
  update public.notifications set body = preview, title = v_title, created_at = now()
   where user_id = recipient and type = 'roommate' and link = chat_link and read_at is null;
  if not found then
    insert into public.notifications (user_id, type, title, body, link)
    values (recipient, 'roommate', v_title, preview, chat_link);
  end if;
  return new;
end $$;

drop trigger if exists on_roommate_message on public.roommate_messages;
create trigger on_roommate_message
  after insert on public.roommate_messages
  for each row execute function public.handle_roommate_message();

-- ---------------------------------------------------------------------------
-- 4. Permissions
-- ---------------------------------------------------------------------------
revoke all on function public.check_roommate_message() from public, anon, authenticated;
revoke all on function public.handle_roommate_message() from public, anon, authenticated;
revoke all on function public.is_roommate_member(uuid, boolean) from public, anon;
revoke all on function public.my_roommate_chats() from public, anon;
revoke all on function public.roommate_chat_peer(uuid) from public, anon;
revoke all on function public.touch_roommate_last_seen() from public, anon;
revoke all on function public.mark_roommate_delivered(uuid) from public, anon;
revoke all on function public.mark_roommate_read(uuid) from public, anon;
revoke all on function public.react_roommate_message(uuid, text) from public, anon;
revoke all on function public.delete_roommate_message(uuid) from public, anon;
revoke all on function public.roommate_unread_count() from public, anon;
grant execute on function public.is_roommate_member(uuid, boolean) to authenticated;
grant execute on function public.my_roommate_chats() to authenticated;
grant execute on function public.roommate_chat_peer(uuid) to authenticated;
grant execute on function public.touch_roommate_last_seen() to authenticated;
grant execute on function public.mark_roommate_delivered(uuid) to authenticated;
grant execute on function public.mark_roommate_read(uuid) to authenticated;
grant execute on function public.react_roommate_message(uuid, text) to authenticated;
grant execute on function public.delete_roommate_message(uuid) to authenticated;
grant execute on function public.roommate_unread_count() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Live updates (new messages, ticks, reactions, deletes)
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and tablename = 'roommate_messages') then
      alter publication supabase_realtime add table public.roommate_messages;
    end if;
  end if;
end $$;
