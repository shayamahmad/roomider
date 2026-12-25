'use server';

import { PROFILE_COLUMNS, toPerson, NO_BADGES, type ProfileRow } from '@/lib/people';
import { check, fail, getAuthed, loadBadges, loadMe, loadMyGender } from '@/lib/supabase/social';
import type { Person, Result, SwipeAction } from '@/types/social';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** People to swipe on: finished, discoverable profiles you have not liked or passed, best match first. */
export async function getDiscoverFeed(
  scope: 'country' | 'everywhere' = 'country'
): Promise<Result<{ hasProfile: boolean; needsGender: boolean; people: Person[] }>> {
  try {
    const { sb, userId } = await getAuthed();
    const me = await loadMe(sb, userId);
    const gender = me?.gender ?? (await loadMyGender(sb, userId));

    // Men only see men and women only see women, so we need to know which one you are.
    if (!gender) return { ok: true, hasProfile: !!me, needsGender: true, people: [] };

    const { data: swiped, error: swipeErr } = await sb
      .from('swipes')
      .select('target_id')
      .eq('swiper_id', userId);
    check(swipeErr);
    const exclude = [userId, ...(swiped ?? []).map((s) => s.target_id as string)];

    let query = sb
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('onboarding_completed', true)
      .eq('is_discoverable', true)
      .eq('gender', gender)
      .not('user_id', 'in', `(${exclude.join(',')})`)
      .limit(60);
    if (scope === 'country' && me) query = query.eq('country_code', me.countryCode);

    const { data, error } = await query;
    check(error);

    const rows = (data ?? []) as ProfileRow[];
    const badges = await loadBadges(sb, rows.map((r) => r.user_id));
    const people = rows
      .map((r) => toPerson(r, me, badges.get(r.user_id) ?? NO_BADGES))
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

    return { ok: true, hasProfile: !!me, needsGender: false, people };
  } catch (e) {
    return fail(e);
  }
}

/** Like, pass or save someone. A like back from them creates a match (done by the database). */
export async function swipe(
  targetId: string,
  action: SwipeAction
): Promise<Result<{ matched: boolean; matchId: string | null }>> {
  try {
    if (!UUID.test(targetId)) return { ok: false, error: 'Unknown member.' };
    if (!['like', 'pass', 'save'].includes(action)) return { ok: false, error: 'Unknown action.' };

    const { sb, userId } = await getAuthed();
    if (targetId === userId) return { ok: false, error: 'You cannot match with yourself.' };

    const me = await loadMe(sb, userId);
    if (!me && action === 'like') {
      return { ok: false, error: 'Finish your profile before liking people.' };
    }

    const { data: target, error: targetErr } = await sb
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('user_id', targetId)
      .maybeSingle();
    check(targetErr);
    if (!target) return { ok: false, error: 'This profile is no longer available.' };

    const them = toPerson(target as ProfileRow, me);
    if (action === 'like' && (!me?.gender || them.gender !== me.gender)) {
      return { ok: false, error: 'You can only like members of your own gender.' };
    }
    const score = them.score ?? 0;

    const { error } = await sb
      .from('swipes')
      .upsert(
        { swiper_id: userId, target_id: targetId, action, score },
        { onConflict: 'swiper_id,target_id' }
      );
    if (error?.message?.includes('same gender')) {
      return { ok: false, error: 'You can only like members of your own gender.' };
    }
    check(error);

    if (action !== 'like') return { ok: true, matched: false, matchId: null };

    const { data: match, error: matchErr } = await sb
      .from('mutual_matches')
      .select('id')
      .or(
        `and(user_a.eq.${userId},user_b.eq.${targetId}),and(user_a.eq.${targetId},user_b.eq.${userId})`
      )
      .maybeSingle();
    check(matchErr);

    return { ok: true, matched: !!match, matchId: (match?.id as string) ?? null };
  } catch (e) {
    return fail(e);
  }
}

/** Forget a like / pass / save so the person can show up in Discover again. */
export async function undoSwipe(targetId: string): Promise<Result<object>> {
  try {
    if (!UUID.test(targetId)) return { ok: false, error: 'Unknown member.' };
    const { sb, userId } = await getAuthed();
    const { error } = await sb.from('swipes').delete().eq('swiper_id', userId).eq('target_id', targetId);
    check(error);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** One member's profile, plus whether you already matched or swiped on them. */
export async function getPerson(
  userId: string
): Promise<Result<{ person: Person; isMe: boolean; matchId: string | null; myAction: SwipeAction | null }>> {
  try {
    if (!UUID.test(userId)) return { ok: false, error: 'This profile does not exist.' };
    const { sb, userId: me } = await getAuthed();
    const mine = await loadMe(sb, me);

    const { data: row, error } = await sb.from('profiles').select(PROFILE_COLUMNS).eq('user_id', userId).maybeSingle();
    check(error);
    if (!row) return { ok: false, error: 'This profile is private or no longer available.' };

    const badges = await loadBadges(sb, [userId]);
    const person = toPerson(row as ProfileRow, userId === me ? null : mine, badges.get(userId) ?? NO_BADGES);
    if (userId === me) return { ok: true, person, isMe: true, matchId: null, myAction: null };

    const [{ data: match, error: mErr }, { data: sw, error: sErr }] = await Promise.all([
      sb
        .from('mutual_matches')
        .select('id')
        .or(`and(user_a.eq.${me},user_b.eq.${userId}),and(user_a.eq.${userId},user_b.eq.${me})`)
        .maybeSingle(),
      sb.from('swipes').select('action').eq('swiper_id', me).eq('target_id', userId).maybeSingle(),
    ]);
    check(mErr);
    check(sErr);

    return {
      ok: true,
      person,
      isMe: false,
      matchId: (match?.id as string) ?? null,
      myAction: (sw?.action as SwipeAction) ?? null,
    };
  } catch (e) {
    return fail(e);
  }
}
