-- Roomider: Discover, Matches, Messages, Notifications, Settings
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- Safe to run again: every statement checks whether its object already exists.

-- ---------------------------------------------------------------------------
-- 1. Profiles: a "show me in Discover" switch, and read access for other users
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists is_discoverable boolean not null default true;

-- ---------------------------------------------------------------------------
-- 2. Swipes: one row per (swiper, target); like / pass / save
-- ---------------------------------------------------------------------------
create table if not exists public.swipes (
  id          uuid primary key default gen_random_uuid(),
  swiper_id   uuid not null references auth.users(id) on delete cascade,
  target_id   uuid not null references auth.users(id) on delete cascade,
  action      text not null check (action in ('like', 'pass', 'save')),
  score       int  not null default 0 check (score between 0 and 100),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (swiper_id, target_id),
  check (swiper_id <> target_id)
);
create index if not exists swipes_target_idx on public.swipes (target_id, action);

alter table public.swipes enable row level security;

drop policy if exists "swipes_own" on public.swipes;
create policy "swipes_own" on public.swipes
  for all to authenticated
  using (swiper_id = auth.uid())
  with check (swiper_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 3. Matches: created automatically when two people like each other
-- ---------------------------------------------------------------------------
create table if not exists public.mutual_matches (
  id          uuid primary key default gen_random_uuid(),
  user_a      uuid not null references auth.users(id) on delete cascade,
  user_b      uuid not null references auth.users(id) on delete cascade,
  score       int  not null default 0,
  created_at  timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);
create index if not exists mutual_matches_user_b_idx on public.mutual_matches (user_b);

alter table public.mutual_matches enable row level security;

drop policy if exists "matches_read_own" on public.mutual_matches;
create policy "matches_read_own" on public.mutual_matches
  for select to authenticated
  using (auth.uid() in (user_a, user_b));

-- Either person can unmatch. Inserts happen only through the trigger below.
drop policy if exists "matches_delete_own" on public.mutual_matches;
create policy "matches_delete_own" on public.mutual_matches
  for delete to authenticated
  using (auth.uid() in (user_a, user_b));

-- Profiles read policy (needs the matches table, so it lives here).
-- Signed-in users can read finished profiles that are discoverable,
-- plus the profile of anyone they have matched with (even if hidden later).
drop policy if exists "profiles_read_discoverable" on public.profiles;
create policy "profiles_read_discoverable" on public.profiles
  for select to authenticated
  using (
    user_id = auth.uid()
    or (
      onboarding_completed = true
      and (
        is_discoverable = true
        or exists (
          select 1 from public.mutual_matches m
          where (m.user_a = auth.uid() and m.user_b = profiles.user_id)
             or (m.user_b = auth.uid() and m.user_a = profiles.user_id)
        )
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Messages between matched users
-- ---------------------------------------------------------------------------
create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references public.mutual_matches(id) on delete cascade,
  sender_id   uuid not null references auth.users(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index if not exists messages_match_idx on public.messages (match_id, created_at);

alter table public.messages enable row level security;

drop policy if exists "messages_read_member" on public.messages;
create policy "messages_read_member" on public.messages
  for select to authenticated
  using (exists (
    select 1 from public.mutual_matches m
    where m.id = messages.match_id and auth.uid() in (m.user_a, m.user_b)
  ));

drop policy if exists "messages_send_member" on public.messages;
create policy "messages_send_member" on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and read_at is null
    and exists (
      select 1 from public.mutual_matches m
      where m.id = messages.match_id and auth.uid() in (m.user_a, m.user_b)
    )
  );

-- ---------------------------------------------------------------------------
-- 5. Notifications (written by triggers; users read, mark read and delete their own)
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null check (type in ('match', 'message', 'like', 'system')),
  title       text not null,
  body        text not null default '',
  link        text,
  match_id    uuid references public.mutual_matches(id) on delete cascade,
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "notifications_read_own" on public.notifications;
create policy "notifications_read_own" on public.notifications
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own" on public.notifications
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 6. Room photos of visible profiles can be seen by other signed-in users
-- ---------------------------------------------------------------------------
drop policy if exists "room_photos_read_visible" on public.room_photos;
create policy "room_photos_read_visible" on public.room_photos
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.user_id = room_photos.user_id));

-- ---------------------------------------------------------------------------
-- 7. Helper functions and triggers
-- ---------------------------------------------------------------------------

-- Display name of a user, taken from their profile.
create or replace function public.roomider_name(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(trim(name), ''), 'Someone') from public.profiles where user_id = uid
$$;

-- When a like is mutual: create the match and notify both people.
create or replace function public.handle_swipe()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  a uuid := least(new.swiper_id, new.target_id);
  b uuid := greatest(new.swiper_id, new.target_id);
  new_match uuid;
begin
  new.updated_at := now();
  if new.action <> 'like' then
    return new;
  end if;

  if exists (
    select 1 from public.swipes s
    where s.swiper_id = new.target_id and s.target_id = new.swiper_id and s.action = 'like'
  ) then
    insert into public.mutual_matches (user_a, user_b, score)
    values (a, b, new.score)
    on conflict (user_a, user_b) do nothing
    returning id into new_match;

    if new_match is not null then
      insert into public.notifications (user_id, type, title, body, link, match_id) values
        (new.swiper_id, 'match', 'It''s a match!',
         'You and ' || coalesce(public.roomider_name(new.target_id), 'someone') || ' liked each other.',
         '/messages/' || new_match, new_match),
        (new.target_id, 'match', 'It''s a match!',
         'You and ' || coalesce(public.roomider_name(new.swiper_id), 'someone') || ' liked each other.',
         '/messages/' || new_match, new_match);
    end if;
  end if;
  return new;
end $$;

-- AFTER trigger would miss updated_at; BEFORE lets us set it. The match insert
-- still sees the other person's existing like.
drop trigger if exists on_swipe on public.swipes;
create trigger on_swipe
  before insert or update on public.swipes
  for each row execute function public.handle_swipe();

-- New message: notify the other person (one unread notification per chat, kept fresh).
create or replace function public.handle_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  recipient uuid;
  sender_name text := coalesce(public.roomider_name(new.sender_id), 'Someone');
  preview text := left(new.body, 120);
begin
  select case when m.user_a = new.sender_id then m.user_b else m.user_a end
    into recipient from public.mutual_matches m where m.id = new.match_id;
  if recipient is null then
    return new;
  end if;

  update public.notifications
     set body = preview, title = 'New message from ' || sender_name, created_at = now()
   where user_id = recipient and match_id = new.match_id and type = 'message' and read_at is null;

  if not found then
    insert into public.notifications (user_id, type, title, body, link, match_id)
    values (recipient, 'message', 'New message from ' || sender_name, preview,
            '/messages/' || new.match_id, new.match_id);
  end if;
  return new;
end $$;

drop trigger if exists on_message on public.messages;
create trigger on_message
  after insert on public.messages
  for each row execute function public.handle_message();

-- Mark the other person's messages in a chat as read (users cannot edit messages directly).
create or replace function public.mark_messages_read(p_match uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.mutual_matches m where m.id = p_match and auth.uid() in (m.user_a, m.user_b)
  ) then
    return;
  end if;
  update public.messages set read_at = now()
   where match_id = p_match and sender_id <> auth.uid() and read_at is null;
  update public.notifications set read_at = now()
   where user_id = auth.uid() and match_id = p_match and type = 'message' and read_at is null;
end $$;

-- Trust badges for a list of users: only yes/no flags, never the stored details.
create or replace function public.trust_badges(uids uuid[])
returns table (user_id uuid, gov_id boolean, work_email boolean, linkedin boolean, local_check boolean)
language sql stable security definer set search_path = public as $$
  select t.user_id,
         t.id_last4 is not null,
         t.work_email_verified_at is not null,
         t.linkedin_url is not null,
         t.local_check_consent_at is not null
    from public.trust_verifications t
   where t.user_id = any(uids) and auth.uid() is not null
$$;

revoke all on function public.mark_messages_read(uuid) from public, anon;
revoke all on function public.trust_badges(uuid[]) from public, anon;
grant execute on function public.mark_messages_read(uuid) to authenticated;
grant execute on function public.trust_badges(uuid[]) to authenticated;
revoke all on function public.roomider_name(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8. Live updates for chat and notifications
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and tablename = 'messages') then
      alter publication supabase_realtime add table public.messages;
    end if;
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and tablename = 'notifications') then
      alter publication supabase_realtime add table public.notifications;
    end if;
  end if;
end $$;
