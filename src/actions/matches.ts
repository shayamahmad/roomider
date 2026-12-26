'use server';

import { check, fail, getAuthed, hiddenPerson, loadMe, loadPeople } from '@/lib/supabase/social';
import type { MatchItem, Person, Result } from '@/types/social';

type MatchRow = { id: string; user_a: string; user_b: string; created_at: string };
type MsgRow = { match_id: string; sender_id: string; body: string; created_at: string; read_at: string | null };

/** Everyone you matched with, newest conversation first, with the last message and unread count. */
export async function getMatches(): Promise<Result<{ matches: MatchItem[] }>> {
  try {
    const { sb, userId } = await getAuthed();

    const { data, error } = await sb
      .from('mutual_matches')
      .select('id, user_a, user_b, created_at')
      .order('created_at', { ascending: false });
    check(error);
    const rows = (data ?? []) as MatchRow[];
    if (!rows.length) return { ok: true, matches: [] };

    const otherOf = (m: MatchRow) => (m.user_a === userId ? m.user_b : m.user_a);
    const me = await loadMe(sb, userId);
    const people = await loadPeople(sb, rows.map(otherOf), me);

    const { data: msgs, error: msgErr } = await sb
      .from('messages')
      .select('match_id, sender_id, body, created_at, read_at')
      .in('match_id', rows.map((m) => m.id))
      .order('created_at', { ascending: false })
      .limit(1000);
    check(msgErr);

    const last = new Map<string, MsgRow>();
    const unread = new Map<string, number>();
    for (const m of (msgs ?? []) as MsgRow[]) {
      if (!last.has(m.match_id)) last.set(m.match_id, m);
      if (m.sender_id !== userId && !m.read_at) unread.set(m.match_id, (unread.get(m.match_id) ?? 0) + 1);
    }

    const matches: MatchItem[] = rows.map((m) => {
      const other = otherOf(m);
      const lm = last.get(m.id);
      return {
        matchId: m.id,
        matchedAt: m.created_at,
        person: people.get(other) ?? hiddenPerson(other),
        lastMessage: lm ? { body: lm.body, fromMe: lm.sender_id === userId, createdAt: lm.created_at } : null,
        unread: unread.get(m.id) ?? 0,
      };
    });

    const activity = (x: MatchItem) => x.lastMessage?.createdAt ?? x.matchedAt;
    matches.sort((a, b) => activity(b).localeCompare(activity(a)));
    return { ok: true, matches };
  } catch (e) {
    return fail(e);
  }
}

/** People you saved for later from Discover. */
export async function getSaved(): Promise<Result<{ people: Person[] }>> {
  try {
    const { sb, userId } = await getAuthed();
    const { data, error } = await sb
      .from('swipes')
      .select('target_id')
      .eq('swiper_id', userId)
      .eq('action', 'save')
      .order('updated_at', { ascending: false });
    check(error);
    const ids = (data ?? []).map((r) => r.target_id as string);
    const me = await loadMe(sb, userId);
    const people = await loadPeople(sb, ids, me);
    return { ok: true, people: ids.map((id) => people.get(id)).filter((p): p is Person => !!p) };
  } catch (e) {
    return fail(e);
  }
}

/**
 * People you liked who have not liked you back yet, newest like first.
 * Once they like you back they become a match, so they are left out here.
 */
export async function getLiked(): Promise<Result<{ people: Person[] }>> {
  try {
    const { sb, userId } = await getAuthed();

    const { data, error } = await sb
      .from('swipes')
      .select('target_id')
      .eq('swiper_id', userId)
      .eq('action', 'like')
      .order('updated_at', { ascending: false });
    check(error);

    // everyone you are already matched with
    const { data: mm, error: mmErr } = await sb
      .from('mutual_matches')
      .select('user_a, user_b')
      .or(`user_a.eq.${userId},user_b.eq.${userId}`);
    check(mmErr);
    const matched = new Set<string>();
    for (const m of (mm ?? []) as { user_a: string; user_b: string }[]) {
      matched.add(m.user_a === userId ? m.user_b : m.user_a);
    }

    const ids = (data ?? []).map((r) => r.target_id as string).filter((id) => !matched.has(id));
    if (!ids.length) return { ok: true, people: [] };

    const me = await loadMe(sb, userId);
    const people = await loadPeople(sb, ids, me);
    return { ok: true, people: ids.map((id) => people.get(id)).filter((p): p is Person => !!p) };
  } catch (e) {
    return fail(e);
  }
}

/** Unmatch: deletes the match and its chat, and keeps the person out of your Discover feed. */
export async function unmatch(matchId: string): Promise<Result<object>> {
  try {
    const { sb, userId } = await getAuthed();
    const { data: m, error } = await sb
      .from('mutual_matches')
      .select('id, user_a, user_b')
      .eq('id', matchId)
      .maybeSingle();
    check(error);
    if (!m) return { ok: false, error: 'Match not found.' };

    const other = m.user_a === userId ? m.user_b : m.user_a;
    const { error: swipeErr } = await sb
      .from('swipes')
      .upsert({ swiper_id: userId, target_id: other, action: 'pass' }, { onConflict: 'swiper_id,target_id' });
    check(swipeErr);

    const { error: delErr } = await sb.from('mutual_matches').delete().eq('id', matchId);
    check(delErr);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}