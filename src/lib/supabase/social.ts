// Server-side only: imported by the files in src/actions.
import { createClient } from '@/lib/supabase/server';
import { NO_BADGES, PROFILE_COLUMNS, toPerson, toRoommateProfile, type ProfileRow } from '@/lib/people';
import type { RoommateProfile } from '@/types/roomider';
import type { Person, TrustBadges } from '@/types/social';

export type Db = Awaited<ReturnType<typeof createClient>>;

export class SetupError extends Error {}

/** The signed-in user plus a Supabase client acting as them (row-level security applies). */
export async function getAuthed(): Promise<{ sb: Db; userId: string }> {
  const sb = await createClient();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) throw new Error('Please sign in first.');
  return { sb, userId: data.user.id };
}

type PgError = { code?: string; message: string } | null;

/** Throws a readable error. Missing tables mean the SQL migration has not been run yet. */
export function check(error: PgError): void {
  if (!error) return;
  const missing =
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    error.code === 'PGRST202' ||
    error.code === '42703' ||
    /does not exist|could not find the (table|function)/i.test(error.message);
  if (missing) {
    throw new SetupError(
      'The database is not set up for this feature yet. Run the files in supabase/migrations (oldest first) in the Supabase SQL Editor.'
    );
  }
  throw new Error(error.message);
}

export function fail(e: unknown): { ok: false; error: string; needsSetup?: boolean } {
  if (e instanceof SetupError) return { ok: false, error: e.message, needsSetup: true };
  return { ok: false, error: e instanceof Error ? e.message : 'Something went wrong.' };
}

/** The signed-in user's finished profile, or null if they have not completed it. */
export async function loadMe(sb: Db, userId: string): Promise<RoommateProfile | null> {
  const { data, error } = await sb
    .from('profiles')
    .select(`${PROFILE_COLUMNS}, onboarding_completed`)
    .eq('user_id', userId)
    .maybeSingle();
  check(error);
  if (!data || !data.onboarding_completed) return null;
  return toRoommateProfile(data as ProfileRow);
}

/** Your saved gender, even if the rest of the profile is not finished yet. */
export async function loadMyGender(sb: Db, userId: string): Promise<'male' | 'female' | null> {
  const { data, error } = await sb.from('profiles').select('gender').eq('user_id', userId).maybeSingle();
  check(error);
  return data?.gender === 'male' || data?.gender === 'female' ? data.gender : null;
}

export async function loadBadges(sb: Db, ids: string[]): Promise<Map<string, TrustBadges>> {
  const map = new Map<string, TrustBadges>();
  if (!ids.length) return map;
  const { data, error } = await sb.rpc('trust_badges', { uids: ids });
  if (error) return map; // badges are optional; never block the page on them
  for (const r of (data ?? []) as {
    user_id: string;
    gov_id: boolean;
    work_email: boolean;
    linkedin: boolean;
    local_check: boolean;
  }[]) {
    map.set(r.user_id, {
      govId: r.gov_id,
      workEmail: r.work_email,
      linkedIn: r.linkedin,
      localCheck: r.local_check,
    });
  }
  return map;
}

/** Loads the given users' profiles (those this user may see) as Person cards. */
export async function loadPeople(
  sb: Db,
  ids: string[],
  me: RoommateProfile | null
): Promise<Map<string, Person>> {
  const people = new Map<string, Person>();
  const unique = [...new Set(ids)];
  if (!unique.length) return people;

  const { data, error } = await sb.from('profiles').select(PROFILE_COLUMNS).in('user_id', unique);
  check(error);
  const badges = await loadBadges(sb, unique);
  for (const row of (data ?? []) as ProfileRow[]) {
    people.set(row.user_id, toPerson(row, me, badges.get(row.user_id) ?? NO_BADGES));
  }
  return people;
}

/** A stand-in card for someone whose profile can no longer be read. */
export function hiddenPerson(userId: string): Person {
  return toPerson(
    { user_id: userId, name: 'Roomider member', age: null, gender: null, city: null, country_code: null, bio: null, avatar_url: null, data: {} },
    null
  );
}
