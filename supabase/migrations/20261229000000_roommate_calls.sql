-- Voice calls between private roommates.
-- Run in the Supabase SQL Editor after 20261226000000_voice_calls.sql and 20261228000000_roommate_chat.sql.
-- Safe to run more than once.
--
-- A call now belongs to either a match chat (match_id) or a private roommate connection (connection_id).
-- Roommate calls can only be started while the connection is accepted, and only by one of the two roommates.
-- Answering, declining and hanging up keep using update_call(), which already checks who may do what.

alter table public.calls alter column match_id drop not null;
alter table public.calls
  add column if not exists connection_id uuid references public.roommate_connections(id) on delete cascade;

alter table public.calls drop constraint if exists calls_one_chat;
alter table public.calls add constraint calls_one_chat check (num_nonnulls(match_id, connection_id) = 1);

create index if not exists calls_connection_idx on public.calls (connection_id, created_at desc);

-- Start a call with a registered roommate. Returns the new call's id.
create or replace function public.start_roommate_call(p_connection uuid)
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

  -- Calls nobody answered within a minute count as missed.
  update public.calls set status = 'missed', ended_at = now()
   where status = 'ringing' and created_at < now() - interval '60 seconds'
     and (caller_id in (me, other) or callee_id in (me, other));

  if exists (select 1 from public.calls where status = 'ringing' and connection_id = p_connection) then
    raise exception 'A call is already ringing in this chat.';
  end if;

  insert into public.calls (connection_id, caller_id, callee_id)
  values (p_connection, me, other)
  returning id into new_id;
  return new_id;
end $$;

-- Missed-call notice links to the right chat (match chat or roommate chat).
create or replace function public.handle_call_missed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('missed', 'cancelled') and old.status = 'ringing' then
    insert into public.notifications (user_id, type, title, body, link, match_id)
    values (new.callee_id, 'call',
            'Missed call from ' || coalesce(public.roomider_name(new.caller_id), 'your match'),
            'Tap to call back or send a message.',
            case when new.connection_id is not null
                 then '/roommates/chat/' || new.connection_id
                 else '/messages/' || new.match_id end,
            new.match_id);
  end if;
  return new;
end $$;

revoke all on function public.start_roommate_call(uuid) from public, anon;
grant execute on function public.start_roommate_call(uuid) to authenticated;
revoke all on function public.handle_call_missed() from public, anon, authenticated;
