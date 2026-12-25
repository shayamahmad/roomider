'use server';

import { check, fail, getAuthed } from '@/lib/supabase/social';
import type { Result, RoommateConnection } from '@/types/social';

type Row = {
  id: string;
  status: RoommateConnection['status'];
  direction: RoommateConnection['direction'];
  other_id: string | null;
  other_name: string | null;
  other_avatar: string | null;
  other_city: string | null;
  created_at: string;
  responded_at: string | null;
  ended_at: string | null;
  ended_by_me: boolean | null;
};

const toConnection = (r: Row): RoommateConnection => ({
  id: r.id,
  status: r.status,
  direction: r.direction,
  other: r.other_id
    ? { userId: r.other_id, name: r.other_name ?? 'Roomider member', avatarUrl: r.other_avatar, city: r.other_city }
    : null,
  createdAt: r.created_at,
  respondedAt: r.responded_at,
  endedAt: r.ended_at,
  endedByMe: !!r.ended_by_me,
});

/** My private code and my connections. Everything here is visible only to me (enforced in the database). */
export async function getRoommates(): Promise<Result<{ code: string; connections: RoommateConnection[] }>> {
  try {
    const { sb } = await getAuthed();
    const [code, list] = await Promise.all([sb.rpc('my_roommate_code'), sb.rpc('my_roommate_connections')]);
    check(code.error);
    check(list.error);
    return { ok: true, code: code.data as string, connections: ((list.data ?? []) as Row[]).map(toConnection) };
  } catch (e) {
    return fail(e);
  }
}

export async function sendRoommateRequest(code: string): Promise<Result<{ status: 'pending' | 'accepted' }>> {
  try {
    if (!code.trim()) return { ok: false, error: 'Enter your roommate’s code.' };
    const { sb } = await getAuthed();
    const { data, error } = await sb.rpc('request_roommate', { p_code: code });
    check(error);
    const res = data as { ok: boolean; status?: 'pending' | 'accepted'; error?: string };
    return res.ok
      ? { ok: true, status: res.status ?? 'pending' }
      : { ok: false, error: res.error ?? 'Could not send.' };
  } catch (e) {
    return fail(e);
  }
}

export async function respondRoommate(id: string, accept: boolean): Promise<Result<object>> {
  try {
    const { sb } = await getAuthed();
    const { error } = await sb.rpc('respond_roommate', { p_id: id, p_accept: accept });
    check(error);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Withdraw a request I sent, or end a registered connection. */
export async function endRoommate(id: string): Promise<Result<object>> {
  try {
    const { sb } = await getAuthed();
    const { error } = await sb.rpc('end_roommate', { p_id: id });
    check(error);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function regenerateRoommateCode(): Promise<Result<{ code: string }>> {
  try {
    const { sb } = await getAuthed();
    const { data, error } = await sb.rpc('regenerate_roommate_code');
    check(error);
    return { ok: true, code: data as string };
  } catch (e) {
    return fail(e);
  }
}
