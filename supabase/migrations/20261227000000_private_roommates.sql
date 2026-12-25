-- Private roommate connections by code.
-- Run in the Supabase SQL Editor after the earlier migrations. Safe to run more than once.
--
-- Every user gets a private roommate code. People who already know each other swap codes;
-- one sends a request with the other's code, the other accepts, and they are registered as roommates.
--
-- Privacy rules enforced here (not just in the app):
-- - A code can only be read by its owner.
-- - A connection can only be seen by the two people in it. Nothing appears in Discover, search or profiles.
-- - Wrong codes are rate-limited (10 per hour), so codes cannot be guessed.
-- - The person you request sees your name; you see theirs only once they accept.
-- - All changes go through the functions below; there are no insert/update/delete policies.

-- ---------------------------------------------------------------------------
-- 1. Codes
-- ---------------------------------------------------------------------------
create table if not exists public.roommate_codes (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  code        text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_at  timestamptz not null default now()
);
alter table public.roommate_codes enable row level security;

drop policy if exists "roommate_codes_read_own" on public.roommate_codes;
create policy "roommate_codes_read_own" on public.roommate_codes
  for select to authenticated using (user_id = auth.uid());

-- Failed code lookups, for rate limiting. Nobody can read this table.
create table if not exists public.roommate_code_attempts (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references auth.users(id) on delete cascade,
  attempted_at  timestamptz not null default now()
);
create index if not exists roommate_code_attempts_idx on public.roommate_code_attempts (user_id, attempted_at desc);
alter table public.roommate_code_attempts enable row level security;

-- 8 characters from 32 easy-to-read symbols (no 0/O, 1/I): 32^8 ≈ 1.1 trillion codes.
-- Uses the random part of a v4 UUID (strong randomness); 256 is a multiple of 32, so every symbol is equally likely.
create or replace function public.new_roommate_code()
returns text language plpgsql volatile set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea;
  out text;
  idx int[] := array[0, 1, 2, 3, 4, 5, 10, 11]; -- skip the UUID's version/variant bytes
  i int;
begin
  loop
    b := uuid_send(gen_random_uuid());
    out := '';
    foreach i in array idx loop
      out := out || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.roommate_codes where code = out);
  end loop;
  return out;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Connections
-- ---------------------------------------------------------------------------
create table if not exists public.roommate_connections (
  id            uuid primary key default gen_random_uuid(),
  requester_id  uuid not null references auth.users(id) on delete cascade,
  addressee_id  uuid not null references auth.users(id) on delete cascade,
  status        text not null default 'pending'
                check (status in ('pending', 'accepted', 'declined', 'cancelled', 'ended')),
  created_at    timestamptz not null default now(),
  responded_at  timestamptz,
  ended_at      timestamptz,
  ended_by      uuid references auth.users(id) on delete set null,
  check (requester_id <> addressee_id)
);
-- At most one open (pending or accepted) connection per pair, whichever way round.
create unique index if not exists roommate_connections_open_pair
  on public.roommate_connections (least(requester_id, addressee_id), greatest(requester_id, addressee_id))
  where status in ('pending', 'accepted');
create index if not exists roommate_connections_requester_idx on public.roommate_connections (requester_id);
create index if not exists roommate_connections_addressee_idx on public.roommate_connections (addressee_id);

alter table public.roommate_connections enable row level security;

drop policy if exists "roommate_connections_read_own" on public.roommate_connections;
create policy "roommate_connections_read_own" on public.roommate_connections
  for select to authenticated
  using (auth.uid() in (requester_id, addressee_id));

-- Roommate notifications.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check
  check (type in ('match', 'message', 'like', 'system', 'call', 'roommate'));

-- ---------------------------------------------------------------------------
-- 3. Functions
-- ---------------------------------------------------------------------------

-- My code (created the first time it is asked for).
create or replace function public.my_roommate_code()
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c text;
begin
  if me is null then
    raise exception 'Please sign in first.';
  end if;
  select code into c from public.roommate_codes where user_id = me;
  if c is null then
    insert into public.roommate_codes (user_id, code) values (me, public.new_roommate_code())
    on conflict (user_id) do nothing;
    select code into c from public.roommate_codes where user_id = me;
  end if;
  return c;
end $$;

-- Replace my code, e.g. if it was shared with the wrong person. The old code stops working at once.
create or replace function public.regenerate_roommate_code()
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c text := public.new_roommate_code();
begin
  if me is null then
    raise exception 'Please sign in first.';
  end if;
  insert into public.roommate_codes (user_id, code) values (me, c)
  on conflict (user_id) do update set code = excluded.code, created_at = now();
  return c;
end $$;

-- Send a request using someone's code. Returns {ok, status, error}.
-- If they had already sent me a request, entering their code accepts it (both have agreed).
create or replace function public.request_roommate(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  clean text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  other uuid;
  existing public.roommate_connections;
  new_id uuid;
begin
  if me is null then
    return jsonb_build_object('ok', false, 'error', 'Please sign in first.');
  end if;

  if (select count(*) from public.roommate_code_attempts
       where user_id = me and attempted_at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'Too many wrong codes. Please try again in an hour.');
  end if;

  select user_id into other from public.roommate_codes where code = clean;
  if other is null then
    insert into public.roommate_code_attempts (user_id) values (me);
    return jsonb_build_object('ok', false, 'error', 'That code doesn’t match anyone. Check it with your roommate and try again.');
  end if;
  if other = me then
    return jsonb_build_object('ok', false, 'error', 'That’s your own code. Enter your roommate’s code instead.');
  end if;

  select * into existing from public.roommate_connections
   where status in ('pending', 'accepted')
     and least(requester_id, addressee_id) = least(me, other)
     and greatest(requester_id, addressee_id) = greatest(me, other)
   for update;

  if found then
    if existing.status = 'accepted' then
      return jsonb_build_object('ok', false, 'error', 'You are already registered as roommates.');
    end if;
    if existing.requester_id = me then
      return jsonb_build_object('ok', false, 'error', 'You already sent this person a request. Waiting for them to accept.');
    end if;
    -- They asked me first and I entered their code: we both agree.
    update public.roommate_connections set status = 'accepted', responded_at = now() where id = existing.id;
    return jsonb_build_object('ok', true, 'status', 'accepted', 'id', existing.id);
  end if;

  if (select count(*) from public.roommate_connections where requester_id = me and status = 'pending') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'You have 10 requests waiting. Cancel some before sending more.');
  end if;

  insert into public.roommate_connections (requester_id, addressee_id) values (me, other) returning id into new_id;
  return jsonb_build_object('ok', true, 'status', 'pending', 'id', new_id);
end $$;

-- Accept or decline a request sent to me.
create or replace function public.respond_roommate(p_id uuid, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c public.roommate_connections;
begin
  select * into c from public.roommate_connections where id = p_id and addressee_id = me for update;
  if not found then
    raise exception 'This request no longer exists.';
  end if;
  if c.status <> 'pending' then
    return c.status;
  end if;
  update public.roommate_connections
     set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now()
   where id = p_id;
  return case when p_accept then 'accepted' else 'declined' end;
end $$;

-- Withdraw a request I sent (pending) or end a registered connection (either person).
create or replace function public.end_roommate(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c public.roommate_connections;
begin
  select * into c from public.roommate_connections where id = p_id and me in (requester_id, addressee_id) for update;
  if not found then
    raise exception 'This connection no longer exists.';
  end if;
  if c.status = 'pending' and c.requester_id = me then
    update public.roommate_connections set status = 'cancelled', ended_at = now(), ended_by = me where id = p_id;
    return 'cancelled';
  end if;
  if c.status = 'accepted' then
    update public.roommate_connections set status = 'ended', ended_at = now(), ended_by = me where id = p_id;
    return 'ended';
  end if;
  return c.status;
end $$;

-- My connections, with only what each side has agreed to show: the other person's name and photo
-- appear once they have accepted, or if they are the one who sent me the request.
create or replace function public.my_roommate_connections()
returns table (
  id uuid, status text, direction text, other_id uuid, other_name text, other_avatar text, other_city text,
  created_at timestamptz, responded_at timestamptz, ended_at timestamptz, ended_by_me boolean
)
language sql stable security definer set search_path = public as $$
  select c.id, c.status,
         case when c.requester_id = auth.uid() then 'outgoing' else 'incoming' end,
         case when show then o.uid end,
         case when show then coalesce(nullif(trim(p.name), ''), 'Roomider member') end,
         case when show then p.avatar_url end,
         case when show then p.city end,
         c.created_at, c.responded_at, c.ended_at, c.ended_by = auth.uid()
    from public.roommate_connections c
    cross join lateral (
      select case when c.requester_id = auth.uid() then c.addressee_id else c.requester_id end as uid,
             (c.addressee_id = auth.uid() or c.responded_at is not null and c.status in ('accepted', 'ended')) as show
    ) o
    left join public.profiles p on p.user_id = o.uid
   where auth.uid() in (c.requester_id, c.addressee_id)
   order by c.created_at desc
$$;

-- Number of requests waiting for me (sidebar badge).
create or replace function public.pending_roommate_requests()
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.roommate_connections where addressee_id = auth.uid() and status = 'pending'
$$;

-- Notify: a new request (to the person asked) and an acceptance (to the person who asked).
create or replace function public.handle_roommate_connection()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    insert into public.notifications (user_id, type, title, body, link)
    values (new.addressee_id, 'roommate',
            coalesce(public.roomider_name(new.requester_id), 'Someone') || ' wants to register you as roommates',
            'They used your private roommate code. Accept only if you know them.', '/roommates');
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
    insert into public.notifications (user_id, type, title, body, link)
    values (new.requester_id, 'roommate',
            'You and ' || coalesce(public.roomider_name(new.addressee_id), 'your roommate') || ' are now registered roommates',
            'Your private connection is confirmed.', '/roommates');
  end if;
  return new;
end $$;

drop trigger if exists on_roommate_connection on public.roommate_connections;
create trigger on_roommate_connection
  after insert or update of status on public.roommate_connections
  for each row execute function public.handle_roommate_connection();

-- ---------------------------------------------------------------------------
-- 4. Permissions
-- ---------------------------------------------------------------------------
revoke all on function public.new_roommate_code() from public, anon, authenticated;
revoke all on function public.handle_roommate_connection() from public, anon, authenticated;
revoke all on function public.my_roommate_code() from public, anon;
revoke all on function public.regenerate_roommate_code() from public, anon;
revoke all on function public.request_roommate(text) from public, anon;
revoke all on function public.respond_roommate(uuid, boolean) from public, anon;
revoke all on function public.end_roommate(uuid) from public, anon;
revoke all on function public.my_roommate_connections() from public, anon;
revoke all on function public.pending_roommate_requests() from public, anon;
grant execute on function public.my_roommate_code() to authenticated;
grant execute on function public.regenerate_roommate_code() to authenticated;
grant execute on function public.request_roommate(text) to authenticated;
grant execute on function public.respond_roommate(uuid, boolean) to authenticated;
grant execute on function public.end_roommate(uuid) to authenticated;
grant execute on function public.my_roommate_connections() to authenticated;
grant execute on function public.pending_roommate_requests() to authenticated;
