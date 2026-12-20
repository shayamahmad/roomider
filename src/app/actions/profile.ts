'use server';

import { auth } from '@clerk/nextjs/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { LoadResult, SaveResult, UploadResult } from '@/types/profile-db';

const BUCKET = 'roomider-images';
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROOM_PHOTOS = 12;
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

async function requireUserId(): Promise<string> {
  const { userId } = await auth();
  if (!userId) throw new Error('Please sign in first.');
  return userId;
}

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
const str = (v: unknown) => (typeof v === 'string' ? v : null);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);

/** Load the signed-in user's saved profile, avatar and room photos. */
export async function getMyProfile(): Promise<LoadResult> {
  try {
    const userId = await requireUserId();
    const sb = supabaseAdmin();

    const { data: row, error } = await sb
      .from('profiles')
      .select('data, avatar_url, onboarding_completed')
      .eq('clerk_user_id', userId)
      .maybeSingle();
    if (error) return { ok: false, error: error.message };

    if (!row || !row.onboarding_completed) {
      return { ok: true, profile: null, avatarUrl: row?.avatar_url ?? null, roomPhotos: [] };
    }

    const { data: photos, error: photoErr } = await sb
      .from('room_photos')
      .select('id, label, url')
      .eq('clerk_user_id', userId)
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
    const userId = await requireUserId();
    const p = profile as Record<string, unknown>;
    const sb = supabaseAdmin();

    const { error } = await sb.from('profiles').upsert(
      {
        clerk_user_id: userId,
        name: str(p.name),
        age: num(p.age),
        city: str(p.city),
        country_code: str(countryCode),
        intent: str(p.intent),
        bio: str(p.bio),
        budget_min: num(p.budgetMin),
        budget_max: num(p.budgetMax),
        data: p, // every field of the profile, exactly as the app uses it
        onboarding_completed: true,
      },
      { onConflict: 'clerk_user_id' }
    );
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
    const userId = await requireUserId();
    const file = formData.get('file');
    const kind = formData.get('kind');

    if (!(file instanceof File)) return { ok: false, error: 'No file was received.' };
    if (kind !== 'avatar' && kind !== 'room') return { ok: false, error: 'Invalid upload type.' };
    if (!EXT[file.type]) return { ok: false, error: 'Please upload a JPG, PNG or WebP image.' };
    if (file.size > MAX_BYTES) return { ok: false, error: 'Image is too large (max 5 MB).' };

    const sb = supabaseAdmin();

    // Profile row must exist (it is created when the 5 steps are submitted).
    const { data: profileRow, error: profileErr } = await sb
      .from('profiles')
      .select('clerk_user_id, avatar_path')
      .eq('clerk_user_id', userId)
      .maybeSingle();
    if (profileErr) return { ok: false, error: profileErr.message };
    if (!profileRow) return { ok: false, error: 'Please finish and submit your profile first.' };

    if (kind === 'room') {
      const { count } = await sb
        .from('room_photos')
        .select('id', { count: 'exact', head: true })
        .eq('clerk_user_id', userId);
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
        .eq('clerk_user_id', userId);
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
      .eq('clerk_user_id', userId);

    const { data: inserted, error: insertErr } = await sb
      .from('room_photos')
      .insert({ clerk_user_id: userId, label, url, path, sort_order: existing ?? 0 })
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
    const userId = await requireUserId();
    const sb = supabaseAdmin();

    const { data: row, error } = await sb
      .from('room_photos')
      .select('path')
      .eq('id', id)
      .eq('clerk_user_id', userId)
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!row) return { ok: false, error: 'Photo not found.' };

    await sb.storage.from(BUCKET).remove([row.path]);
    const { error: delErr } = await sb
      .from('room_photos')
      .delete()
      .eq('id', id)
      .eq('clerk_user_id', userId);
    if (delErr) return { ok: false, error: delErr.message };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}
