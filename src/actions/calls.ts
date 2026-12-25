'use server';

import { check, fail, getAuthed, hiddenPerson, loadMe, loadPeople } from '@/lib/supabase/social';
import type { Person, Result } from '@/types/social';

/** The other person on a call (for the incoming-call screen). Only the two people on the call can read it. */
export async function getCallPeer(callId: string): Promise<Result<{ person: Person; matchId: string }>> {
  try {
    const { sb, userId } = await getAuthed();
    const { data, error } = await sb
      .from('calls')
      .select('match_id, caller_id, callee_id')
      .eq('id', callId)
      .maybeSingle();
    check(error);
    if (!data) return { ok: false, error: 'This call has ended.' };

    const other = (data.caller_id === userId ? data.callee_id : data.caller_id) as string;
    const me = await loadMe(sb, userId);
    const people = await loadPeople(sb, [other], me);
    return { ok: true, person: people.get(other) ?? hiddenPerson(other), matchId: data.match_id as string };
  } catch (e) {
    return fail(e);
  }
}
