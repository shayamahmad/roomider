'use server';

import { check, fail, getAuthed } from '@/lib/supabase/social';
import type { NavCounts, NotificationItem, Result } from '@/types/social';

type Row = {
  id: string;
  type: NotificationItem['type'];
  title: string;
  body: string;
  link: string | null;
  created_at: string;
  read_at: string | null;
};

export async function getNotifications(): Promise<Result<{ items: NotificationItem[] }>> {
  try {
    const { sb, userId } = await getAuthed();
    const { data, error } = await sb
      .from('notifications')
      .select('id, type, title, body, link, created_at, read_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100);
    check(error);
    return {
      ok: true,
      items: ((data ?? []) as Row[]).map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        body: r.body,
        link: r.link,
        createdAt: r.created_at,
        readAt: r.read_at,
      })),
    };
  } catch (e) {
    return fail(e);
  }
}

export async function markNotificationRead(id: string): Promise<Result<object>> {
  try {
    const { sb, userId } = await getAuthed();
    const { error } = await sb
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId)
      .is('read_at', null);
    check(error);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function markAllNotificationsRead(): Promise<Result<object>> {
  try {
    const { sb, userId } = await getAuthed();
    const { error } = await sb
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('read_at', null);
    check(error);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteNotification(id: string): Promise<Result<object>> {
  try {
    const { sb, userId } = await getAuthed();
    const { error } = await sb.from('notifications').delete().eq('id', id).eq('user_id', userId);
    check(error);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Badge numbers for the sidebar. Returns zeros (never an error) so navigation always renders. */
export async function getNavCounts(): Promise<NavCounts> {
  try {
    const { sb, userId } = await getAuthed();
    const [msgs, notes, roommates, roommateChats] = await Promise.all([
      sb.from('messages').select('id', { count: 'exact', head: true }).neq('sender_id', userId).is('read_at', null),
      sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('read_at', null),
      sb.rpc('pending_roommate_requests'),
      sb.rpc('roommate_unread_count'),
    ]);
    return {
      unreadMessages: msgs.error ? 0 : (msgs.count ?? 0),
      unreadNotifications: notes.error ? 0 : (notes.count ?? 0),
      // Private Roommates badge: requests waiting for me + unread roommate chat messages.
      pendingRoommates:
        (roommates.error ? 0 : ((roommates.data as number | null) ?? 0)) +
        (roommateChats.error ? 0 : ((roommateChats.data as number | null) ?? 0)),
    };
  } catch {
    return { unreadMessages: 0, unreadNotifications: 0, pendingRoommates: 0 };
  }
}
