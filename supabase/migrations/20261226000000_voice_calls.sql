-- Voice calls between matched users.
-- Run in the Supabase SQL Editor after the earlier migrations. Safe to run more than once.
--
-- The audio itself goes straight between the two browsers (WebRTC, encrypted).
-- This table only records who called whom and how it ended, and lets the other person's
-- app start ringing (Realtime). Rows can only be created or changed through the two
-- functions below, which check that both people are matched and that each step is allowed.

-- ---------------------------------------------------------------------------
-- 1. Calls
-- ---------------------------------------------------------------------------
create table if not exists public.calls (
  id           uuid primary key default gen_random_uuid(),
  match_id     uuid not null references public.mutual_matches(id) on delete cascade,
  caller_id    uuid not null references auth.users(id) on delete cascade,
  callee_id    uuid not null references auth.users(id) on delete cascade,
  status       text not null default 'ringing'
               check (status in ('ringing', 'accepted', 'declined', 'busy', 'missed', 'cancelled', 'ended', 'failed')),
  created_at   timestamptz not null default now(),
  answered_at  timestamptz,
  ended_at     timestamptz,
  check (caller_id <> callee_id)
);
create index if not exists calls_match_idx on public.calls (match_id, created_at desc);
create index if not exists calls_callee_idx on public.calls (callee_id, created_at desc);
create index if not exists calls_caller_idx on public.calls (caller_id, created_at desc);

alter table public.calls enable row level security;

-- Both people on a call can see it. No insert/update/delete policies: use the functions below.
drop policy if exists "calls_read_own" on public.calls;
create policy "calls_read_own" on public.calls
  for select to authenticated
  using (auth.uid() in (caller_id, callee_id));

-- ---------------------------------------------------------------------------
-- 2. Missed-call notifications
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check check (type in ('match', 'message', 'like', 'system', 'call'));

-- ---------------------------------------------------------------------------
-- 3. Start a call (caller). Returns the new call's id.
-- ---------------------------------------------------------------------------
create or replace function public.start_call(p_match uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  other uuid;
  new_id uuid;
begin
  if me is null then
    raise exception 'Please sign in first.';
  end if;

  select case when m.user_a = me then m.user_b else m.user_a end
    into other
    from public.mutual_matches m
   where m.id = p_match and me in (m.user_a, m.user_b);
  if other is null then
    raise exception 'You can only call people you matched with.';
  end if;

  -- Calls nobody answered within a minute (a closed tab, a lost connection) count as missed.
  update public.calls set status = 'missed', ended_at = now()
   where status = 'ringing' and created_at < now() - interval '60 seconds'
     and (caller_id in (me, other) or callee_id in (me, other));

  -- One ringing call at a time between the same two people.
  if exists (
    select 1 from public.calls
     where status = 'ringing' and match_id = p_match
  ) then
    raise exception 'A call is already ringing in this chat.';
  end if;

  insert into public.calls (match_id, caller_id, callee_id)
  values (p_match, me, other)
  returning id into new_id;
  return new_id;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Move a call to its next status. Returns the status the call ends up in.
--    callee: ringing -> accepted | declined | busy
--    caller: ringing -> cancelled | missed (nobody answered)
--    either: ringing/accepted -> failed (could not connect), accepted -> ended
-- ---------------------------------------------------------------------------
create or replace function public.update_call(p_call uuid, p_status text)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c public.calls;
  allowed boolean;
begin
  select * into c from public.calls where id = p_call and me in (caller_id, callee_id) for update;
  if not found then
    raise exception 'This call does not exist.';
  end if;

  allowed := case
    when c.status = 'ringing' and p_status in ('accepted', 'declined', 'busy') then me = c.callee_id
    when c.status = 'ringing' and p_status in ('cancelled', 'missed') then me = c.caller_id
    when c.status = 'ringing' and p_status = 'failed' then true
    when c.status = 'accepted' and p_status in ('ended', 'failed') then true
    else false
  end;

  -- Not allowed (for example both people hung up at once): leave the call as it is.
  if not allowed then
    return c.status;
  end if;

  update public.calls
     set status = p_status,
         answered_at = case when p_status = 'accepted' then now() else answered_at end,
         ended_at = case when p_status = 'accepted' then null else now() end
   where id = p_call;
  return p_status;
end $$;

-- A call that rang out or was cancelled tells the person who was called.
create or replace function public.handle_call_missed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('missed', 'cancelled') and old.status = 'ringing' then
    insert into public.notifications (user_id, type, title, body, link, match_id)
    values (new.callee_id, 'call',
            'Missed call from ' || coalesce(public.roomider_name(new.caller_id), 'your match'),
            'Tap to call back or send a message.',
            '/messages/' || new.match_id, new.match_id);
  end if;
  return new;
end $$;

drop trigger if exists on_call_update on public.calls;
create trigger on_call_update
  after update of status on public.calls
  for each row execute function public.handle_call_missed();

revoke all on function public.start_call(uuid) from public, anon;
revoke all on function public.update_call(uuid, text) from public, anon;
revoke all on function public.handle_call_missed() from public, anon, authenticated;
grant execute on function public.start_call(uuid) to authenticated;
grant execute on function public.update_call(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Live updates: ringing, answering and hanging up reach the other person at once
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and tablename = 'calls') then
      alter publication supabase_realtime add table public.calls;
    end if;
  end if;
end $$;
