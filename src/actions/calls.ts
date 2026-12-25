'use server';

import { check, fail, getAuthed, hiddenPerson, loadMe, loadPeople } from '@/lib/supabase/social';
import type { Person, Result } from '@/types/social';

/** The other person on a call (for the incoming-call screen), for match and roommate calls. Only the two people on the call can read it. */
export async function getCallPeer(callId: string): Promise<Result<{ person: Person }>> {
  try {
    const { sb, userId } = await getAuthed();
    const { data, error } = await sb.from('calls').select('*').eq('id', callId).maybeSingle();
    check(error);
    if (!data) return { ok: false, error: 'This call has ended.' };

    const other = (data.caller_id === userId ? data.callee_id : data.caller_id) as string;

    // Private roommates may have hidden profiles; read only the name/photo/city the roommate chat shows.
    if (data.connection_id) {
      const { data: peers, error: peerErr } = await sb.rpc('roommate_chat_peer', { p_connection: data.connection_id });
      check(peerErr);
      const p = (peers ?? [])[0] as
        { other_name: string; other_avatar: string | null; other_city: string | null } | undefined;
      const base = hiddenPerson(other);
      const name = p?.other_name ?? base.name;
      return {
        ok: true,
        person: {
          ...base,
          name,
          initials:
            name
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0].toUpperCase())
              .join('') || base.initials,
          avatarUrl: p?.other_avatar ?? null,
          city: p?.other_city ?? '',
        },
      };
    }

    const me = await loadMe(sb, userId);
    const people = await loadPeople(sb, [other], me);
    return { ok: true, person: people.get(other) ?? hiddenPerson(other) };
  } catch (e) {
    return fail(e);
  }
}
