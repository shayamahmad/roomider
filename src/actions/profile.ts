'use server';

import { createClient } from '@/lib/supabase/server';
import type { LoadResult, SaveResult, UploadResult } from '@/types/profile-db';

const BUCKET = 'roomider-images';
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROOM_PHOTOS = 12;
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** The logged-in user's id plus a Supabase client that acts as that user (RLS applies). */
async function requireUser() {
  const sb = await createClient();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) throw new Error('Please sign in first.');
  return { sb, userId: data.user.id };
}

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
const str = (v: unknown) => (typeof v === 'string' ? v : null);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : null);
const json = (v: unknown) => (v && typeof v === 'object' ? v : null);

/** Load the signed-in user's saved profile, avatar and room photos. */
export async function getMyProfile(): Promise<LoadResult> {
  try {
    const { sb, userId } = await requireUser();

    const { data: row, error } = await sb
      .from('profiles')
      .select('data, avatar_url, onboarding_completed')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) return { ok: false, error: error.message };

    if (!row || !row.onboarding_completed) {
      return { ok: true, profile: null, avatarUrl: row?.avatar_url ?? null, roomPhotos: [] };
    }

    const { data: photos, error: photoErr } = await sb
      .from('room_photos')
      .select('id, label, url')
      .eq('user_id', userId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (photoErr) return { ok: false, error: photoErr.message };

    return {
      ok: true,
      profile: (row.data ?? {}) as Record<string, unknown>,
      avatarUrl: row.avatar_url ?? null,
      roomPhotos: photos ?? [],
    };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/** Create or update the signed-in user's profile (the whole object is stored). */
export async function saveMyProfile(profile: object, countryCode: string): Promise<SaveResult> {
  try {
    const { sb, userId } = await requireUser();
    const p = profile as Record<string, unknown>;

    const gender = p.gender === 'male' || p.gender === 'female' ? p.gender : undefined;
    const row: Record<string, unknown> = {
      user_id: userId,
      gender, // left out when not chosen yet
      name: str(p.name),
      age: num(p.age),
      city: str(p.city),
      country_code: str(countryCode),
      intent: str(p.intent),
      bio: str(p.bio),
      budget_min: num(p.budgetMin),
      budget_max: num(p.budgetMax),
      // step 1 extras
      preferred_room: str(p.preferredRoom),
      neighborhoods: list(p.neighborhoods),
      // step 2: core habits
      cleanliness_level: num(p.cleanlinessLevel),
      sleep_schedule: str(p.sleepSchedule),
      guest_frequency: str(p.guestFrequency),
      smoking_policy: str(p.smokingPolicy),
      pet_policy: str(p.petPolicy),
      work_schedule: str(p.workSchedule),
      expense_style: str(p.expenseStyle),
      chore_style: str(p.choreStyle),
      // step 3: local norms
      country_habits: json(p.countryHabits),
      // step 4: prompts & vibe
      prompts: json(p.prompts),
      audio_bio_note: str(p.audioBioNote),
      data: p, // every field of the profile, exactly as the app uses it
      onboarding_completed: true,
    };

    let { error } = await sb.from('profiles').upsert(row, { onConflict: 'user_id' });
    // Database without the gender column yet (migration not run): save everything else.
    if (error && /gender/i.test(error.message)) {
      delete row.gender;
      ({ error } = await sb.from('profiles').upsert(row, { onConflict: 'user_id' }));
    }
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/**
 * Upload a profile photo (kind = "avatar") or a room photo (kind = "room").
 * Expects FormData with: file, kind, and (for room photos) label.
 */
export async function uploadProfileImage(formData: FormData): Promise<UploadResult> {
  try {
    const { sb, userId } = await requireUser();
    const file = formData.get('file');
    const kind = formData.get('kind');

    if (!(file instanceof File)) return { ok: false, error: 'No file was received.' };
    if (kind !== 'avatar' && kind !== 'room') return { ok: false, error: 'Invalid upload type.' };
    if (!EXT[file.type]) return { ok: false, error: 'Please upload a JPG, PNG or WebP image.' };
    if (file.size > MAX_BYTES) return { ok: false, error: 'Image is too large (max 5 MB).' };

    // Profile row must exist (it is created when the 5 steps are submitted).
    const { data: profileRow, error: profileErr } = await sb
      .from('profiles')
      .select('user_id, avatar_path')
      .eq('user_id', userId)
      .maybeSingle();
    if (profileErr) return { ok: false, error: profileErr.message };
    if (!profileRow) return { ok: false, error: 'Please finish and submit your profile first.' };

    if (kind === 'room') {
      const { count } = await sb
        .from('room_photos')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId);
      if ((count ?? 0) >= MAX_ROOM_PHOTOS) {
        return { ok: false, error: `You can add up to ${MAX_ROOM_PHOTOS} room photos.` };
      }
    }

    const path = `${userId}/${kind}/${crypto.randomUUID()}.${EXT[file.type]}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    const { error: uploadErr } = await sb.storage
      .from(BUCKET)
      .upload(path, bytes, { contentType: file.type, upsert: false });
    if (uploadErr) return { ok: false, error: uploadErr.message };

    const url = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

    if (kind === 'avatar') {
      const { error } = await sb
        .from('profiles')
        .update({ avatar_url: url, avatar_path: path })
        .eq('user_id', userId);
      if (error) {
        await sb.storage.from(BUCKET).remove([path]);
        return { ok: false, error: error.message };
      }
      if (profileRow.avatar_path) {
        await sb.storage.from(BUCKET).remove([profileRow.avatar_path]); // delete the old photo
      }
      return { ok: true, url };
    }

    const rawLabel = formData.get('label');
    const label = (typeof rawLabel === 'string' ? rawLabel.trim() : '').slice(0, 60) || 'Room photo';

    const { count: existing } = await sb
      .from('room_photos')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);

    const { data: inserted, error: insertErr } = await sb
      .from('room_photos')
      .insert({ user_id: userId, label, url, path, sort_order: existing ?? 0 })
      .select('id, label, url')
      .single();
    if (insertErr || !inserted) {
      await sb.storage.from(BUCKET).remove([path]);
      return { ok: false, error: insertErr?.message ?? 'Could not save the photo.' };
    }

    return { ok: true, url, photo: inserted };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/** Delete one of the signed-in user's room photos (file and database row). */
export async function deleteRoomPhoto(id: string): Promise<SaveResult> {
  try {
    const { sb, userId } = await requireUser();

    const { data: row, error } = await sb
      .from('room_photos')
      .select('path')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!row) return { ok: false, error: 'Photo not found.' };

    await sb.storage.from(BUCKET).remove([row.path]);
    const { error: delErr } = await sb
      .from('room_photos')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    if (delErr) return { ok: false, error: delErr.message };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}