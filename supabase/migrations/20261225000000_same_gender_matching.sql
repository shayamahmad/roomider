-- Roomider: same-gender matching (men see and match only men, women only women).
-- Run AFTER 20261224000000_social_features.sql, in Supabase → SQL Editor → New query → Run.
-- Safe to run again.

-- 1. Gender on the profile ---------------------------------------------------
alter table public.profiles
  add column if not exists gender text check (gender in ('male', 'female'));

-- Profiles saved before this column existed may have it inside the JSON data.
update public.profiles
   set gender = data->>'gender'
 where gender is null and data->>'gender' in ('male', 'female');

-- 2. The signed-in user's gender (security definer, so policies on profiles
--    can use it without querying profiles recursively) -----------------------
create or replace function public.my_gender()
returns text language sql stable security definer set search_path = public as $$
  select gender from public.profiles where user_id = auth.uid()
$$;
revoke all on function public.my_gender() from public, anon;
grant execute on function public.my_gender() to authenticated;

-- 3. Who can see a profile ---------------------------------------------------
-- Yourself; people of your own gender who are discoverable; and anyone you
-- have already matched with.
drop policy if exists "profiles_read_discoverable" on public.profiles;
create policy "profiles_read_discoverable" on public.profiles
  for select to authenticated
  using (
    user_id = auth.uid()
    or (
      onboarding_completed = true
      and (
        (is_discoverable = true and gender is not null and gender = public.my_gender())
        or exists (
          select 1 from public.mutual_matches m
          where (m.user_a = auth.uid() and m.user_b = profiles.user_id)
             or (m.user_b = auth.uid() and m.user_a = profiles.user_id)
        )
      )
    )
  );

-- 4. Likes only between people of the same gender ----------------------------
create or replace function public.handle_swipe()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  a uuid := least(new.swiper_id, new.target_id);
  b uuid := greatest(new.swiper_id, new.target_id);
  my_g text;
  their_g text;
  new_match uuid;
begin
  new.updated_at := now();
  if new.action <> 'like' then
    return new;
  end if;

  select gender into my_g from public.profiles where user_id = new.swiper_id;
  select gender into their_g from public.profiles where user_id = new.target_id;
  if my_g is null or their_g is null or my_g <> their_g then
    raise exception 'Likes are only possible between members of the same gender.'
      using errcode = 'P0001';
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

create index if not exists profiles_gender_country_idx
  on public.profiles (gender, country_code) where onboarding_completed and is_discoverable;
