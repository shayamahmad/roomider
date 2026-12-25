'use server';

import { check, fail, getAuthed } from '@/lib/supabase/social';
import { displayNameOf } from '@/lib/auth/user';
import { createClient } from '@/lib/supabase/server';
import type { Result } from '@/types/social';

export type AccountSettings = {
  email: string;
  displayName: string;
  providers: string[];
  hasProfile: boolean;
  discoverable: boolean;
  gender: 'male' | 'female' | null;
  /** false when the SQL migration has not been run yet (no is_discoverable column) */
  discoverableSupported: boolean;
};

export async function getSettings(): Promise<Result<{ settings: AccountSettings }>> {
  try {
    const sb = await createClient();
    const { data: auth, error: authErr } = await sb.auth.getUser();
    if (authErr || !auth.user) throw new Error('Please sign in first.');
    const user = auth.user;

    let hasProfile = false;
    let discoverable = true;
    let discoverableSupported = true;
    let gender: AccountSettings['gender'] = null;

    const { data, error } = await sb
      .from('profiles')
      .select('onboarding_completed, is_discoverable, gender')
      .eq('user_id', user.id)
      .maybeSingle();
    if (error) {
      // Older database without the new column: still show the rest of the settings.
      discoverableSupported = false;
      const { data: basic } = await sb
        .from('profiles')
        .select('onboarding_completed')
        .eq('user_id', user.id)
        .maybeSingle();
      hasProfile = !!basic?.onboarding_completed;
    } else {
      hasProfile = !!data?.onboarding_completed;
      discoverable = data?.is_discoverable ?? true;
      gender = data?.gender === 'male' || data?.gender === 'female' ? data.gender : null;
    }

    const providers = (user.app_metadata?.providers as string[] | undefined) ?? [
      (user.app_metadata?.provider as string) ?? 'email',
    ];

    return {
      ok: true,
      settings: {
        email: user.email ?? '',
        displayName: displayNameOf(user),
        providers,
        hasProfile,
        discoverable,
        gender,
        discoverableSupported,
      },
    };
  } catch (e) {
    return fail(e);
  }
}

export async function setDiscoverable(value: boolean): Promise<Result<object>> {
  try {
    const { sb, userId } = await getAuthed();
    const { data, error } = await sb
      .from('profiles')
      .update({ is_discoverable: value })
      .eq('user_id', userId)
      .select('user_id');
    check(error);
    if (!data?.length) return { ok: false, error: 'Create your profile first.' };
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function updateDisplayName(raw: string): Promise<Result<{ name: string }>> {
  try {
    const name = raw.trim().replace(/\s+/g, ' ');
    if (name.length < 2 || name.length > 60) {
      return { ok: false, error: 'Name must be between 2 and 60 characters.' };
    }
    const { sb, userId } = await getAuthed();

    const { error: authErr } = await sb.auth.updateUser({ data: { full_name: name } });
    if (authErr) return { ok: false, error: authErr.message };

    // Keep the saved profile in step, if there is one.
    const { data: row } = await sb.from('profiles').select('data').eq('user_id', userId).maybeSingle();
    if (row) {
      const data = { ...((row.data as Record<string, unknown>) ?? {}), name };
      const { error } = await sb.from('profiles').update({ name, data }).eq('user_id', userId);
      check(error);
    }
    return { ok: true, name };
  } catch (e) {
    return fail(e);
  }
}

export async function changePassword(password: string, confirm: string): Promise<Result<object>> {
  try {
    if (password.length < 8) return { ok: false, error: 'Use at least 8 characters.' };
    if (password !== confirm) return { ok: false, error: 'The two passwords do not match.' };
    const { sb } = await getAuthed();
    const { error } = await sb.auth.updateUser({ password });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Men see and match only men, women only women. Also stored inside the profile data. */
export async function setMyGender(value: 'male' | 'female'): Promise<Result<object>> {
  try {
    if (value !== 'male' && value !== 'female') return { ok: false, error: 'Choose male or female.' };
    const { sb, userId } = await getAuthed();
    const { data: row, error: readErr } = await sb.from('profiles').select('data').eq('user_id', userId).maybeSingle();
    check(readErr);
    if (!row) return { ok: false, error: 'Create your profile first.' };

    const data = { ...((row.data as Record<string, unknown>) ?? {}), gender: value };
    const { error } = await sb.from('profiles').update({ gender: value, data }).eq('user_id', userId);
    check(error);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
