-- Video calls between private roommates.
-- Run in the Supabase SQL Editor after 20261229000000_roommate_calls.sql. Safe to run more than once.
--
-- Calls get a type: 'voice' (default, also for match calls) or 'video'.
-- Video, like the audio, goes straight between the two browsers (WebRTC, encrypted); nothing is stored.

alter table public.calls add column if not exists kind text not null default 'voice';
alter table public.calls drop constraint if exists calls_kind_check;
alter table public.calls add constraint calls_kind_check check (kind in ('voice', 'video'));

-- Replace start_roommate_call(uuid) with a version that can start video calls.
drop function if exists public.start_roommate_call(uuid);

create or replace function public.start_roommate_call(p_connection uuid, p_video boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  other uuid;
  new_id uuid;
begin
  if me is null then
    raise exception 'Please sign in first.';
  end if;

  select case when c.requester_id = me then c.addressee_id else c.requester_id end
    into other
    from public.roommate_connections c
   where c.id = p_connection and me in (c.requester_id, c.addressee_id) and c.status = 'accepted';
  if other is null then
    raise exception 'You can only call your registered roommates.';
  end if;

  update public.calls set status = 'missed', ended_at = now()
   where status = 'ringing' and created_at < now() - interval '60 seconds'
     and (caller_id in (me, other) or callee_id in (me, other));

  if exists (select 1 from public.calls where status = 'ringing' and connection_id = p_connection) then
    raise exception 'A call is already ringing in this chat.';
  end if;

  insert into public.calls (connection_id, caller_id, callee_id, kind)
  values (p_connection, me, other, case when p_video then 'video' else 'voice' end)
  returning id into new_id;
  return new_id;
end $$;

-- Missed-call notice says "video call" when it was one.
create or replace function public.handle_call_missed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('missed', 'cancelled') and old.status = 'ringing' then
    insert into public.notifications (user_id, type, title, body, link, match_id)
    values (new.callee_id, 'call',
            'Missed ' || case when new.kind = 'video' then 'video call' else 'call' end || ' from '
              || coalesce(public.roomider_name(new.caller_id), 'your match'),
            'Tap to call back or send a message.',
            case when new.connection_id is not null
                 then '/roommates/chat/' || new.connection_id
                 else '/messages/' || new.match_id end,
            new.match_id);
  end if;
  return new;
end $$;

revoke all on function public.start_roommate_call(uuid, boolean) from public, anon;
grant execute on function public.start_roommate_call(uuid, boolean) to authenticated;
revoke all on function public.handle_call_missed() from public, anon, authenticated;
