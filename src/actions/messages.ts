'use server';

import { check, fail, getAuthed, hiddenPerson, loadMe, loadPeople } from '@/lib/supabase/social';
import type { ChatMessage, Person, Result } from '@/types/social';

const MAX_LEN = 2000;

type Row = { id: string; match_id: string; sender_id: string; body: string; created_at: string; read_at: string | null };

const toMessage = (r: Row): ChatMessage => ({
  id: r.id,
  matchId: r.match_id,
  senderId: r.sender_id,
  body: r.body,
  createdAt: r.created_at,
  readAt: r.read_at,
});

/** One chat: the other person and the latest 200 messages (oldest first). Marks them as read. */
export async function getConversation(
  matchId: string
): Promise<Result<{ me: string; person: Person; messages: ChatMessage[] }>> {
  try {
    const { sb, userId } = await getAuthed();

    const { data: m, error } = await sb
      .from('mutual_matches')
      .select('id, user_a, user_b')
      .eq('id', matchId)
      .maybeSingle();
    check(error);
    if (!m) return { ok: false, error: 'This chat does not exist or you were unmatched.' };

    const other = (m.user_a === userId ? m.user_b : m.user_a) as string;
    const me = await loadMe(sb, userId);
    const people = await loadPeople(sb, [other], me);

    const { data: rows, error: msgErr } = await sb
      .from('messages')
      .select('id, match_id, sender_id, body, created_at, read_at')
      .eq('match_id', matchId)
      .order('created_at', { ascending: false })
      .limit(200);
    check(msgErr);

    await sb.rpc('mark_messages_read', { p_match: matchId });

    return {
      ok: true,
      me: userId,
      person: people.get(other) ?? hiddenPerson(other),
      messages: ((rows ?? []) as Row[]).reverse().map(toMessage),
    };
  } catch (e) {
    return fail(e);
  }
}

export async function sendMessage(matchId: string, body: string): Promise<Result<{ message: ChatMessage }>> {
  try {
    const text = body.trim();
    if (!text) return { ok: false, error: 'Message cannot be empty.' };
    if (text.length > MAX_LEN) return { ok: false, error: `Messages can be up to ${MAX_LEN} characters.` };

    const { sb, userId } = await getAuthed();
    const { data, error } = await sb
      .from('messages')
      .insert({ match_id: matchId, sender_id: userId, body: text })
      .select('id, match_id, sender_id, body, created_at, read_at')
      .single();
    if (error?.code === '42501') return { ok: false, error: 'You can only message people you matched with.' };
    check(error);
    return { ok: true, message: toMessage(data as Row) };
  } catch (e) {
    return fail(e);
  }
}

/** Called when a new message arrives while the chat is open. */
export async function markRead(matchId: string): Promise<Result<object>> {
  try {
    const { sb } = await getAuthed();
    const { error } = await sb.rpc('mark_messages_read', { p_match: matchId });
    check(error);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
