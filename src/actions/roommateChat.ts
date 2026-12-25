'use server';

import { check, fail, getAuthed } from '@/lib/supabase/social';
import type { Result, RoommateChat, RoommateMessage, RoommatePeer } from '@/types/social';

const MAX_LEN = 4000;
const COLUMNS =
  'id, connection_id, sender_id, body, reply_to, reactions, created_at, delivered_at, read_at, deleted_at';

type MsgRow = {
  id: string;
  connection_id: string;
  sender_id: string;
  body: string | null;
  reply_to: string | null;
  reactions: Record<string, string> | null;
  created_at: string;
  delivered_at: string | null;
  read_at: string | null;
  deleted_at: string | null;
};

const toRoommateMessage = (r: MsgRow): RoommateMessage => ({
  id: r.id,
  connectionId: r.connection_id,
  senderId: r.sender_id,
  body: r.body,
  replyTo: r.reply_to,
  reactions: r.reactions ?? {},
  createdAt: r.created_at,
  deliveredAt: r.delivered_at,
  readAt: r.read_at,
  deletedAt: r.deleted_at,
});

/** All my roommate chats (current and past), newest first. */
export async function getRoommateChats(): Promise<Result<{ chats: RoommateChat[] }>> {
  try {
    const { sb } = await getAuthed();
    const { data, error } = await sb.rpc('my_roommate_chats');
    check(error);
    type Row = {
      connection_id: string;
      status: string;
      other_id: string;
      other_name: string;
      other_avatar: string | null;
      last_body: string | null;
      last_deleted: boolean | null;
      last_from_me: boolean | null;
      last_at: string | null;
      last_delivered: boolean | null;
      last_read: boolean | null;
      unread: number;
      connected_at: string | null;
    };
    const chats = ((data ?? []) as Row[]).map((r): RoommateChat => ({
      connectionId: r.connection_id,
      ended: r.status !== 'accepted',
      other: { userId: r.other_id, name: r.other_name, avatarUrl: r.other_avatar },
      last: r.last_at
        ? {
            body: r.last_body,
            deleted: !!r.last_deleted,
            fromMe: !!r.last_from_me,
            at: r.last_at,
            delivered: !!r.last_delivered,
            read: !!r.last_read,
          }
        : null,
      unread: r.unread ?? 0,
      connectedAt: r.connected_at,
    }));
    return { ok: true, chats };
  } catch (e) {
    return fail(e);
  }
}

/** One chat: who it's with, and the latest 300 messages (oldest first). Marks them read. */
export async function getRoommateChat(
  connectionId: string,
): Promise<Result<{ me: string; peer: RoommatePeer; messages: RoommateMessage[] }>> {
  try {
    const { sb, userId } = await getAuthed();
    const { data: peers, error } = await sb.rpc('roommate_chat_peer', { p_connection: connectionId });
    // P0001 = raised by the function itself: not one of my chats.
    if (error?.code === 'P0001') {
      return { ok: false, error: 'This chat does not exist or is not yours.' };
    }
    check(error);
    const p = (peers ?? [])[0] as
      | {
          other_id: string;
          other_name: string;
          other_avatar: string | null;
          other_city: string | null;
          status: string;
          last_seen_at: string | null;
        }
      | undefined;
    if (!p) return { ok: false, error: 'This chat does not exist or is not yours.' };

    const { data: rows, error: msgErr } = await sb
      .from('roommate_messages')
      .select(COLUMNS)
      .eq('connection_id', connectionId)
      .order('created_at', { ascending: false })
      .limit(300);
    check(msgErr);
    await sb.rpc('mark_roommate_read', { p_connection: connectionId });

    return {
      ok: true,
      me: userId,
      peer: {
        userId: p.other_id,
        name: p.other_name,
        avatarUrl: p.other_avatar,
        city: p.other_city,
        ended: p.status !== 'accepted',
        lastSeenAt: p.last_seen_at,
      },
      messages: ((rows ?? []) as MsgRow[]).reverse().map(toRoommateMessage),
    };
  } catch (e) {
    return fail(e);
  }
}

export async function sendRoommateMessage(
  connectionId: string,
  body: string,
  replyTo: string | null,
): Promise<Result<{ message: RoommateMessage }>> {
  try {
    const text = body.trim();
    if (!text) return { ok: false, error: 'Message cannot be empty.' };
    if (text.length > MAX_LEN) return { ok: false, error: `Messages can be up to ${MAX_LEN} characters.` };
    const { sb, userId } = await getAuthed();
    const { data, error } = await sb
      .from('roommate_messages')
      .insert({ connection_id: connectionId, sender_id: userId, body: text, reply_to: replyTo })
      .select(COLUMNS)
      .single();
    if (error?.code === '42501') return { ok: false, error: 'You can only message your registered roommates.' };
    check(error);
    return { ok: true, message: toRoommateMessage(data as MsgRow) };
  } catch (e) {
    return fail(e);
  }
}

export async function reactToRoommateMessage(messageId: string, emoji: string | null): Promise<Result<object>> {
  try {
    const { sb } = await getAuthed();
    const { error } = await sb.rpc('react_roommate_message', { p_message: messageId, p_emoji: emoji });
    check(error);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteRoommateMessage(messageId: string): Promise<Result<object>> {
  try {
    const { sb } = await getAuthed();
    const { data, error } = await sb.rpc('delete_roommate_message', { p_message: messageId });
    check(error);
    if (!data) return { ok: false, error: 'Messages can only be deleted for everyone within 48 hours.' };
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function markRoommateRead(connectionId: string): Promise<Result<object>> {
  try {
    const { sb } = await getAuthed();
    const { error } = await sb.rpc('mark_roommate_read', { p_connection: connectionId });
    check(error);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
