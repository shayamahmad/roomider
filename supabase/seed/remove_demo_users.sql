-- Removes every Roomider demo user and everything linked to them (profiles, swipes, matches, chats).
-- Run in Supabase → SQL Editor.
delete from public.room_photos where user_id::text like 'd0000000-0000-4000-8000-%';
delete from public.trust_verifications where user_id::text like 'd0000000-0000-4000-8000-%';
delete from public.profiles where user_id::text like 'd0000000-0000-4000-8000-%';
delete from auth.users where id::text like 'd0000000-0000-4000-8000-%' and email like '%@demo.roomider.test';
