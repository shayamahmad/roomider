'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  Phone,
  Video,
  Reply,
  Search,
  Send,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteRoommateMessage,
  getRoommateChat,
  getRoommateChats,
  markRoommateRead,
  reactToRoommateMessage,
  sendRoommateMessage,
} from '@/actions/roommateChat';
import { createClient } from '@/lib/supabase/client';
import { clockTime, dayLabel, shortTime } from '@/lib/time';
import { cn } from '@/lib/utils';
import type { RoommateChat, RoommateMessage, RoommatePeer } from '@/types/social';
import Notice from '@/components/social/Notice';
import CallLine, { type CallLog } from '@/components/calls/CallLine';
import { useCall, type CallPeer } from '@/components/calls/CallProvider';
import PersonAvatar from '@/components/social/PersonAvatar';

type Err = { error: string; needsSetup?: boolean } | null;
type Msg = RoommateMessage & { pending?: 'sending' | 'failed'; error?: string };

const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const EMOJIS = [
  '😀',
  '😂',
  '🥹',
  '😊',
  '😍',
  '😘',
  '😎',
  '🤔',
  '😅',
  '😴',
  '🙄',
  '😬',
  '👍',
  '👎',
  '👏',
  '🙏',
  '💪',
  '🤝',
  '✌️',
  '👌',
  '❤️',
  '🔥',
  '🎉',
  '✨',
  '🏠',
  '🛏️',
  '🧹',
  '🧺',
  '🍳',
  '☕',
  '🛒',
  '💸',
  '🔑',
  '🚿',
  '📦',
  '✅',
];
const DELETE_WINDOW_MS = 48 * 3600 * 1000;
const GROUP_MS = 5 * 60 * 1000;

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'R';

const avatarOf = (p: { name: string; avatarUrl: string | null }) => ({
  name: p.name,
  initials: initials(p.name),
  avatarUrl: p.avatarUrl,
});

/** "last seen today at 14:05", "last seen yesterday at 09:12", "last seen 12 Dec at 18:30" */
function lastSeen(iso: string | null): string {
  if (!iso) return 'Private chat';
  const d = new Date(iso);
  const day = dayLabel(iso);
  const when = day === 'Today' ? 'today' : day === 'Yesterday' ? 'yesterday' : day;
  return Date.now() - d.getTime() < 60_000 ? 'last seen just now' : `last seen ${when} at ${clockTime(iso)}`;
}

/** Text with clickable web links. */
function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<]+)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a
            key={i}
            href={p}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="break-all text-[#027EB5] underline"
          >
            {p}
          </a>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

function Ticks({ m, className }: { m: Msg; className?: string }) {
  if (m.pending === 'sending')
    return <Clock size={14} className={cn('text-[#667781]', className)} aria-label="Sending" />;
  if (m.pending === 'failed')
    return <AlertCircle size={14} className={cn('text-rose-600', className)} aria-label="Not sent" />;
  if (m.readAt) return <CheckCheck size={16} className={cn('text-[#53BDEB]', className)} aria-label="Read" />;
  if (m.deliveredAt) return <CheckCheck size={16} className={cn('text-[#667781]', className)} aria-label="Delivered" />;
  return <Check size={16} className={cn('text-[#667781]', className)} aria-label="Sent" />;
}

// ================================================================== page
export default function RoommateChatView({ connectionId }: { connectionId?: string }) {
  const [chats, setChats] = useState<RoommateChat[] | null>(null);
  const [err, setErr] = useState<Err>(null);
  const [query, setQuery] = useState('');

  const loadChats = useCallback(async () => {
    const res = await getRoommateChats();
    if (res.ok) {
      setChats(res.chats);
      setErr(null);
    } else setErr(res);
  }, []);

  useEffect(() => {
    void loadChats();
    const id = setInterval(loadChats, 20_000);
    return () => clearInterval(id);
  }, [loadChats]);

  const shown = (chats ?? []).filter((c) => c.other.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <main className="h-[calc(100dvh-var(--header-h)-var(--bottom-nav,0px))] p-0 md:p-4 lg:p-6">
      <div className="flex h-full overflow-hidden bg-white ring-1 ring-[#E9EDEF] md:rounded-2xl">
        {/* Chat list */}
        <aside
          className={cn(
            'w-full shrink-0 flex-col border-r border-[#E9EDEF] md:flex md:w-80 lg:w-96',
            connectionId ? 'hidden' : 'flex',
          )}
        >
          <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
            <h1 className="text-xl font-extrabold text-[#111B21]">Roommate chats</h1>
            <Link
              href="/roommates"
              className="flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-[#E9560A] hover:bg-[#FEF3E6]"
            >
              <KeyRound size={14} /> Roommates
            </Link>
          </div>
          <div className="px-3 pb-2">
            <label className="flex items-center gap-2 rounded-lg bg-[#F0F2F5] px-3 py-2">
              <Search size={16} className="text-[#54656F]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                aria-label="Search chats"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </label>
          </div>
          <div className="flex-1 overflow-y-auto">
            {err && (
              <div className="p-4">
                <Notice error={err.error} needsSetup={err.needsSetup} />
              </div>
            )}
            {!err && chats === null && (
              <p className="flex items-center gap-2 p-5 text-sm text-[#54656F]">
                <Loader2 size={14} className="animate-spin" /> Loading…
              </p>
            )}
            {chats?.length === 0 && (
              <div className="p-6 text-center text-sm text-[#54656F]">
                <p>No roommate chats yet.</p>
                <p className="mt-1">
                  Register a roommate with their private code on{' '}
                  <Link href="/roommates" className="font-semibold text-[#E9560A]">
                    Private Roommates
                  </Link>{' '}
                  and your chat appears here.
                </p>
              </div>
            )}
            {shown.map((c) => (
              <Link
                key={c.connectionId}
                href={`/roommates/chat/${c.connectionId}`}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 transition hover:bg-[#F5F6F6]',
                  c.connectionId === connectionId && 'bg-[#F0F2F5]',
                )}
              >
                <PersonAvatar person={avatarOf(c.other)} size="md" className="ring-0" />
                <div className="min-w-0 flex-1 border-b border-[#E9EDEF] pb-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-[15px] font-semibold text-[#111B21]">{c.other.name}</p>
                    <span
                      className={cn('shrink-0 text-xs', c.unread ? 'font-semibold text-[#1FA855]' : 'text-[#667781]')}
                    >
                      {c.last ? shortTime(c.last.at) : c.connectedAt ? shortTime(c.connectedAt) : ''}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1">
                    {c.last?.fromMe && !c.last.deleted && (
                      <Ticks
                        m={
                          {
                            readAt: c.last.read ? c.last.at : null,
                            deliveredAt: c.last.delivered ? c.last.at : null,
                          } as Msg
                        }
                        className="shrink-0"
                      />
                    )}
                    <p className="min-w-0 flex-1 truncate text-sm text-[#667781]">
                      {c.last ? (
                        c.last.deleted ? (
                          <span className="italic">
                            <Ban size={12} className="mr-1 inline" />
                            {c.last.fromMe ? 'You deleted this message' : 'This message was deleted'}
                          </span>
                        ) : (
                          c.last.body
                        )
                      ) : c.ended ? (
                        'Connection ended'
                      ) : (
                        'Say hi to your roommate 👋'
                      )}
                    </p>
                    {c.unread > 0 && c.connectionId !== connectionId && (
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#25D366] px-1.5 text-[11px] font-bold text-white">
                        {c.unread}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </aside>

        {/* Conversation */}
        <section className={cn('min-w-0 flex-1 flex-col', connectionId ? 'flex' : 'hidden md:flex')}>
          {connectionId ? (
            <Chat key={connectionId} connectionId={connectionId} onActivity={loadChats} />
          ) : (
            <div className="grid flex-1 place-items-center bg-[#F0F2F5] p-6 text-center">
              <div className="max-w-sm">
                <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-white text-[#E9560A] shadow-sm">
                  <Lock size={32} />
                </div>
                <h2 className="mt-4 text-2xl font-light text-[#41525D]">Roommate chats</h2>
                <p className="mt-2 text-sm text-[#667781]">
                  Private chats with your registered roommates. Only the two of you can see them.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

// ================================================================== one chat
function Chat({ connectionId, onActivity }: { connectionId: string; onActivity: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [me, setMe] = useState('');
  const [peer, setPeer] = useState<RoommatePeer | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [err, setErr] = useState<Err>(null);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [online, setOnline] = useState(false);
  const [typing, setTyping] = useState(false);
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const [firstUnread, setFirstUnread] = useState<{ id: string; count: number } | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [newBelow, setNewBelow] = useState(0);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [touch, setTouch] = useState(false);
  const [toast, setToast] = useState('');
  const [calls, setCalls] = useState<CallLog[]>([]);
  const { call, startCall } = useCall();

  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastTypingSent = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const atBottomRef = useRef(true);

  useEffect(() => setTouch(window.matchMedia('(pointer: coarse)').matches), []);

  const flash = (text: string) => {
    setToast(text);
    setTimeout(() => setToast(''), 2200);
  };

  const scrollToBottom = (smooth = false) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  };

  /** Add or update messages by id, keeping time order. */
  const upsert = useCallback((incoming: Msg[]) => {
    setMessages((list) => {
      const map = new Map(list.map((m) => [m.id, m]));
      for (const m of incoming) map.set(m.id, { ...map.get(m.id), ...m });
      return [...map.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
  }, []);

  // ------------------------------------------------ load
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await getRoommateChat(connectionId);
      if (cancelled) return;
      if (!res.ok) return setErr(res);
      setMe(res.me);
      setPeer(res.peer);
      setSeenAt(res.peer.lastSeenAt);
      setMessages(res.messages);
      const unread = res.messages.filter((m) => m.senderId !== res.me && !m.readAt && !m.deletedAt);
      if (unread.length) setFirstUnread({ id: unread[0].id, count: unread.length });
      onActivity();
      requestAnimationFrame(() => {
        const target = unread.length ? document.getElementById(`rm-${unread[0].id}`) : null;
        if (target) target.scrollIntoView({ block: 'center' });
        else scrollToBottom();
      });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionId]);

  // ------------------------------------------------ live: new messages, ticks, reactions, deletes
  useEffect(() => {
    if (!me) return;
    const ch = supabase
      .channel(`roommate-msgs-${connectionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'roommate_messages', filter: `connection_id=eq.${connectionId}` },
        (payload) => {
          const r = payload.new as {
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
          if (!r?.id) return;
          upsert([
            {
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
            },
          ]);
          if (payload.eventType === 'INSERT' && r.sender_id !== me) {
            setTyping(false);
            if (document.visibilityState === 'visible') void markRoommateRead(connectionId).then(onActivity);
            if (atBottomRef.current) requestAnimationFrame(() => scrollToBottom(true));
            else setNewBelow((n) => n + 1);
          }
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [supabase, connectionId, me, upsert, onActivity]);

  // ------------------------------------------------ live: online + typing (not stored anywhere)
  useEffect(() => {
    if (!me || !peer || peer.ended) return;
    const ch = supabase.channel(`roommate-chat:${connectionId}`, { config: { presence: { key: me } } });
    ch.on('presence', { event: 'sync' }, () => {
      const here = Object.keys(ch.presenceState()).some((k) => k !== me);
      setOnline((was) => {
        if (was && !here) setSeenAt(new Date().toISOString());
        return here;
      });
    })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if ((payload as { user?: string })?.user === me) return;
        setTyping(true);
        if (typingTimer.current) clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTyping(false), 3500);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void ch.track({ at: Date.now() });
      });
    channel.current = ch;
    return () => {
      channel.current = null;
      void supabase.removeChannel(ch);
    };
  }, [supabase, connectionId, me, peer]);

  // ------------------------------------------------ last seen heartbeat + read when coming back to the tab
  useEffect(() => {
    if (!me) return;
    const touchSeen = () => void supabase.rpc('touch_roommate_last_seen');
    const id = setInterval(touchSeen, 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        touchSeen();
        void markRoommateRead(connectionId).then(onActivity);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', touchSeen);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pagehide', touchSeen);
      touchSeen();
    };
  }, [supabase, connectionId, me, onActivity]);

  // ------------------------------------------------ call history in this chat (ignored if calls aren't set up)
  useEffect(() => {
    let alive = true;
    const loadCalls = () =>
      supabase
        .from('calls')
        .select('id, caller_id, status, created_at, answered_at, ended_at, kind')
        .eq('connection_id', connectionId)
        .order('created_at', { ascending: false })
        .limit(50)
        .then(({ data, error }) => {
          if (alive && !error) setCalls((data ?? []) as CallLog[]);
        });
    void loadCalls();
    const ch = supabase
      .channel(`roommate-calls-${connectionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'calls', filter: `connection_id=eq.${connectionId}` },
        () => void loadCalls(),
      )
      .subscribe();
    return () => {
      alive = false;
      void supabase.removeChannel(ch);
    };
  }, [supabase, connectionId]);

  // ------------------------------------------------ actions
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    atBottomRef.current = bottom;
    setAtBottom(bottom);
    if (bottom) setNewBelow(0);
  };

  const onDraft = (value: string) => {
    setDraft(value);
    const el = input.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
    }
    if (value && Date.now() - lastTypingSent.current > 2000 && channel.current) {
      lastTypingSent.current = Date.now();
      void channel.current.send({ type: 'broadcast', event: 'typing', payload: { user: me } });
    }
  };

  const deliver = async (temp: Msg) => {
    const res = await sendRoommateMessage(connectionId, temp.body ?? '', temp.replyTo);
    setMessages((list) => {
      if (!res.ok) return list.map((m) => (m.id === temp.id ? { ...m, pending: 'failed', error: res.error } : m));
      const rest = list.filter((m) => m.id !== temp.id && m.id !== res.message.id);
      const existing = list.find((m) => m.id === res.message.id);
      return [...rest, { ...res.message, ...existing, pending: undefined }].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      );
    });
    if (res.ok) onActivity();
  };

  const send = () => {
    const text = draft.trim();
    if (!text || !me) return;
    const temp: Msg = {
      id: `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      connectionId,
      senderId: me,
      body: text,
      replyTo: replyTo?.id ?? null,
      reactions: {},
      createdAt: new Date().toISOString(),
      deliveredAt: null,
      readAt: null,
      deletedAt: null,
      pending: 'sending',
    };
    setMessages((list) => [...list, temp]);
    setDraft('');
    setReplyTo(null);
    setEmojiOpen(false);
    setFirstUnread(null);
    if (input.current) input.current.style.height = 'auto';
    requestAnimationFrame(() => scrollToBottom(true));
    input.current?.focus();
    void deliver(temp);
  };

  const retry = (m: Msg) => {
    setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, pending: 'sending', error: undefined } : x)));
    void deliver({ ...m, pending: 'sending' });
  };

  const react = async (m: Msg, emoji: string) => {
    setMenuFor(null);
    const mine = m.reactions[me];
    const next = { ...m.reactions };
    if (mine === emoji) delete next[me];
    else next[me] = emoji;
    upsert([{ ...m, reactions: next }]);
    const res = await reactToRoommateMessage(m.id, emoji);
    if (!res.ok) {
      upsert([m]);
      flash(res.error);
    }
  };

  const remove = async (m: Msg) => {
    setMenuFor(null);
    if (!confirm('Delete this message for everyone?')) return;
    const res = await deleteRoommateMessage(m.id);
    if (!res.ok) return flash(res.error);
    upsert([{ ...m, body: null, deletedAt: new Date().toISOString(), reactions: {} }]);
    onActivity();
  };

  const copy = async (m: Msg) => {
    setMenuFor(null);
    try {
      await navigator.clipboard.writeText(m.body ?? '');
      flash('Message copied');
    } catch {
      flash('Couldn’t copy');
    }
  };

  const jumpTo = (id: string) => {
    const el = document.getElementById(`rm-${id}`);
    if (!el) return flash('That message is no longer loaded');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlight(id);
    setTimeout(() => setHighlight(null), 1600);
  };

  const startReply = (m: Msg) => {
    setMenuFor(null);
    setReplyTo(m);
    input.current?.focus();
  };

  // ------------------------------------------------ render
  if (err) {
    return (
      <div className="space-y-4 p-6">
        <Link href="/roommates/chat" className="inline-flex items-center gap-1 text-sm font-semibold text-[#E9560A]">
          <ArrowLeft size={14} /> All chats
        </Link>
        <Notice error={err.error} needsSetup={err.needsSetup} />
      </div>
    );
  }

  if (!peer) {
    return (
      <p className="flex flex-1 items-center justify-center gap-2 bg-[#EFEAE2] p-6 text-sm text-[#54656F]">
        <Loader2 size={14} className="animate-spin" /> Loading chat…
      </p>
    );
  }

  const byId = new Map(messages.map((m) => [m.id, m]));
  const callPeer: CallPeer = {
    name: peer.name,
    initials: initials(peer.name),
    avatarUrl: peer.avatarUrl,
    city: peer.city ?? '',
    score: null,
  };
  const callRoommate = (video = false) => void startCall({ kind: 'roommate', id: connectionId }, callPeer, { video });
  type Item = { kind: 'message'; at: string; m: Msg } | { kind: 'call'; at: string; c: CallLog };
  const timeline: Item[] = [
    ...messages.map((m) => ({ kind: 'message' as const, at: m.createdAt, m })),
    ...calls.map((c) => ({ kind: 'call' as const, at: c.created_at, c })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const status = peer.ended ? 'Roommate connection ended' : typing ? 'typing…' : online ? 'online' : lastSeen(seenAt);
  let lastDay = '';

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <header className="flex items-center gap-3 bg-[#F0F2F5] px-3 py-2.5 sm:px-4">
        <Link href="/roommates/chat" aria-label="All chats" className="-ml-1 p-1 text-[#54656F] md:hidden">
          <ArrowLeft size={22} />
        </Link>
        <PersonAvatar person={avatarOf(peer)} size="sm" className="ring-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-[#111B21]">{peer.name}</p>
          <p
            className={cn('truncate text-xs', typing || online ? 'text-[#1FA855]' : 'text-[#667781]')}
            aria-live="polite"
          >
            {status}
          </p>
        </div>
        <Link
          href="/roommates"
          className="hidden items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-[#54656F] hover:bg-white lg:flex"
        >
          <KeyRound size={14} /> Roommate details
        </Link>
        {!peer.ended && (
          <button
            type="button"
            onClick={() => callRoommate(true)}
            disabled={!!call}
            aria-label={`Video call ${peer.name}`}
            title={call ? 'You are already on a call' : `Video call ${peer.name}`}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#54656F] transition hover:bg-white active:scale-95 disabled:opacity-40"
          >
            <Video size={22} />
          </button>
        )}
        {!peer.ended && (
          <button
            type="button"
            onClick={() => callRoommate()}
            disabled={!!call}
            aria-label={`Voice call ${peer.name}`}
            title={call ? 'You are already on a call' : `Voice call ${peer.name}`}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#54656F] transition hover:bg-white active:scale-95 disabled:opacity-40"
          >
            <Phone size={21} />
          </button>
        )}
      </header>

      {/* Messages */}
      <div
        ref={scroller}
        onScroll={onScroll}
        className="bg-warm-grid flex-1 overflow-y-auto overscroll-contain bg-[#EFEAE2] px-3 py-3 sm:px-[6%] lg:px-[8%]"
      >
        <p className="mx-auto mb-3 flex max-w-md items-start gap-2 rounded-lg bg-[#FFEECD] px-3 py-2 text-center text-xs text-[#54656F] shadow-sm">
          <Lock size={12} className="mt-0.5 shrink-0" />
          <span>
            This is a private chat. Only you and {peer.name} can see these messages — they never appear anywhere else on
            Roomider.
          </span>
        </p>

        {timeline.length === 0 && (
          <p className="mx-auto mt-6 w-fit rounded-lg bg-white/90 px-4 py-2 text-sm text-[#54656F] shadow-sm">
            Say hi to {peer.name} 👋
          </p>
        )}

        {timeline.map((t, i) => {
          const day = dayLabel(t.at);
          const newDay = day !== lastDay;
          lastDay = day;
          const dayChip = newDay && (
            <p className="sticky top-1 z-10 mx-auto my-3 w-fit rounded-lg bg-white px-3 py-1 text-xs font-medium text-[#54656F] uppercase shadow-sm">
              {day}
            </p>
          );
          if (t.kind === 'call') {
            return (
              <Fragment key={`call-${t.c.id}`}>
                {dayChip}
                <CallLine
                  c={t.c}
                  me={me}
                  name={peer.name}
                  busy={!!call || peer.ended}
                  onCallBack={(video) => callRoommate(video)}
                  look="whatsapp"
                />
              </Fragment>
            );
          }
          const m = t.m;
          const mine = m.senderId === me;
          const before = timeline[i - 1];
          const prev = before?.kind === 'message' ? before.m : undefined;
          const grouped =
            !newDay &&
            prev &&
            prev.senderId === m.senderId &&
            new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < GROUP_MS &&
            firstUnread?.id !== m.id;
          const quoted = m.replyTo ? byId.get(m.replyTo) : null;
          const reactionList = Object.values(m.reactions ?? {});
          const canDelete =
            mine && !m.deletedAt && !m.pending && Date.now() - new Date(m.createdAt).getTime() < DELETE_WINDOW_MS;

          return (
            <Fragment key={m.id}>
              {dayChip}
              {firstUnread?.id === m.id && (
                <p className="my-3 bg-white/60 py-1 text-center text-xs font-semibold text-[#54656F]">
                  {firstUnread.count} unread message{firstUnread.count === 1 ? '' : 's'}
                </p>
              )}
              <div
                id={`rm-${m.id}`}
                className={cn(
                  'relative flex transition-colors duration-700',
                  mine ? 'justify-end' : 'justify-start',
                  grouped ? 'mt-0.5' : 'mt-2.5',
                  reactionList.length > 0 && 'mb-4',
                  highlight === m.id && 'rounded-lg bg-[#53BDEB]/25',
                )}
              >
                <motion.div
                  drag={touch && !m.deletedAt && !peer.ended ? 'x' : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={{ left: 0, right: 0.45 }}
                  dragSnapToOrigin
                  onDragEnd={(_, info) => {
                    if (info.offset.x > 60) startReply(m);
                  }}
                  className="group relative max-w-[85%] sm:max-w-[70%] lg:max-w-[34rem]"
                >
                  <LongPress enabled={touch} onLongPress={() => !m.pending && setMenuFor(m.id)}>
                    <div
                      className={cn(
                        'relative rounded-lg px-2 pt-1.5 pb-1 text-[14.5px] leading-snug text-[#111B21] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]',
                        mine ? 'bg-[#D9FDD3]' : 'bg-white',
                        !grouped && (mine ? 'rounded-tr-none' : 'rounded-tl-none'),
                        m.pending === 'failed' && 'ring-1 ring-rose-300',
                      )}
                    >
                      {/* bubble tail */}
                      {!grouped && (
                        <span
                          aria-hidden
                          className={cn(
                            'absolute top-0 h-3 w-2',
                            mine
                              ? '-right-2 bg-[#D9FDD3] [clip-path:polygon(0_0,100%_0,0_100%)]'
                              : '-left-2 bg-white [clip-path:polygon(0_0,100%_0,100%_100%)]',
                          )}
                        />
                      )}

                      {/* menu arrow (mouse) */}
                      {!m.pending && !touch && (
                        <button
                          type="button"
                          aria-label="Message options"
                          onClick={() => setMenuFor(menuFor === m.id ? null : m.id)}
                          className={cn(
                            'absolute top-1 right-1 z-[1] grid h-6 w-6 place-items-center rounded-full opacity-0 transition group-hover:opacity-100 focus:opacity-100',
                            mine ? 'bg-[#D9FDD3] text-[#667781]' : 'bg-white text-[#667781]',
                          )}
                        >
                          <ChevronDown size={18} />
                        </button>
                      )}

                      {m.replyTo && (
                        <button
                          type="button"
                          onClick={() => jumpTo(m.replyTo!)}
                          className={cn(
                            'mb-1 block w-full rounded-md border-l-4 px-2 py-1 text-left text-xs',
                            mine ? 'bg-[#CFE9C7]' : 'bg-[#F5F6F6]',
                            quoted?.senderId === me ? 'border-[#06CF9C]' : 'border-[#E9560A]',
                          )}
                        >
                          <span
                            className={cn(
                              'block font-semibold',
                              quoted?.senderId === me ? 'text-[#06CF9C]' : 'text-[#E9560A]',
                            )}
                          >
                            {quoted ? (quoted.senderId === me ? 'You' : peer.name) : 'Message'}
                          </span>
                          <span className="line-clamp-2 text-[#667781]">
                            {!quoted
                              ? 'Original message not loaded'
                              : quoted.deletedAt
                                ? 'Deleted message'
                                : quoted.body}
                          </span>
                        </button>
                      )}

                      {m.deletedAt ? (
                        <p className="flex items-center gap-1.5 pr-16 text-[#8696A0] italic">
                          <Ban size={14} /> {mine ? 'You deleted this message' : 'This message was deleted'}
                        </p>
                      ) : (
                        <p className="pr-2 break-words whitespace-pre-wrap">
                          <Linkified text={m.body ?? ''} />
                          {/* room for the time stamp */}
                          <span className={cn('inline-block', mine ? 'w-[4.5rem]' : 'w-12')} />
                        </p>
                      )}

                      <span className="absolute right-2 bottom-1 flex items-center gap-1 text-[11px] text-[#667781]">
                        {clockTime(m.createdAt)}
                        {mine && !m.deletedAt && <Ticks m={m} />}
                      </span>

                      {/* reactions */}
                      {reactionList.length > 0 && (
                        <span
                          className={cn(
                            'absolute -bottom-4 flex items-center gap-0.5 rounded-full bg-white px-1.5 py-0.5 text-sm shadow ring-1 ring-black/5',
                            mine ? 'right-2' : 'left-2',
                          )}
                        >
                          {[...new Set(reactionList)].map((e) => (
                            <span key={e}>{e}</span>
                          ))}
                          {reactionList.length > 1 && (
                            <span className="ml-0.5 text-[11px] text-[#667781]">{reactionList.length}</span>
                          )}
                        </span>
                      )}
                    </div>
                  </LongPress>

                  {m.pending === 'failed' && (
                    <button
                      type="button"
                      onClick={() => retry(m)}
                      className="mt-1 block w-full text-right text-xs font-semibold text-rose-700"
                    >
                      {m.error ?? 'Not sent.'} Tap to retry
                    </button>
                  )}
                </motion.div>
                {menuFor === m.id && (
                  <MessageMenu
                    mine={mine}
                    myReaction={m.reactions?.[me]}
                    canReact={!m.deletedAt && !peer.ended}
                    canReply={!m.deletedAt && !peer.ended}
                    canCopy={!m.deletedAt}
                    canDelete={canDelete}
                    onClose={() => setMenuFor(null)}
                    onReact={(e) => void react(m, e)}
                    onReply={() => startReply(m)}
                    onCopy={() => void copy(m)}
                    onDelete={() => void remove(m)}
                  />
                )}
              </div>
            </Fragment>
          );
        })}
      </div>

      {/* Jump to latest */}
      {!atBottom && (
        <button
          type="button"
          onClick={() => scrollToBottom(true)}
          aria-label="Scroll to latest messages"
          className="absolute right-4 bottom-24 z-10 grid h-10 w-10 place-items-center rounded-full bg-white text-[#54656F] shadow-md"
        >
          <ArrowDown size={20} />
          {newBelow > 0 && (
            <span className="absolute -top-1.5 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#25D366] px-1 text-[11px] font-bold text-white">
              {newBelow}
            </span>
          )}
        </button>
      )}

      {toast && (
        <p className="absolute bottom-24 left-1/2 z-20 -translate-x-1/2 rounded-full bg-[#111B21]/85 px-4 py-2 text-xs font-semibold text-white">
          {toast}
        </p>
      )}

      {/* Composer */}
      {peer.ended ? (
        <p className="bg-[#F0F2F5] px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-sm text-[#54656F]">
          You’re no longer registered roommates. The chat history is kept, but new messages can’t be sent.
        </p>
      ) : (
        <div className="relative bg-[#F0F2F5] px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3">
          {emojiOpen && (
            <div className="absolute right-2 bottom-full left-2 mb-2 grid grid-cols-8 gap-1 rounded-xl bg-white p-2 shadow-lg ring-1 ring-black/5 sm:right-auto sm:w-80 sm:grid-cols-9">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => onDraft(draft + e)}
                  className="rounded-lg p-1 text-xl hover:bg-[#F0F2F5]"
                >
                  {e}
                </button>
              ))}
            </div>
          )}

          {replyTo && (
            <div className="mb-2 flex items-start gap-2 rounded-lg bg-white p-2">
              <div
                className={cn(
                  'min-w-0 flex-1 rounded-md border-l-4 bg-[#F5F6F6] px-2 py-1 text-xs',
                  replyTo.senderId === me ? 'border-[#06CF9C]' : 'border-[#E9560A]',
                )}
              >
                <p className={cn('font-semibold', replyTo.senderId === me ? 'text-[#06CF9C]' : 'text-[#E9560A]')}>
                  {replyTo.senderId === me ? 'You' : peer.name}
                </p>
                <p className="line-clamp-2 text-[#667781]">{replyTo.body}</p>
              </div>
              <button
                type="button"
                aria-label="Cancel reply"
                onClick={() => setReplyTo(null)}
                className="p-1 text-[#54656F]"
              >
                <X size={18} />
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-end gap-2"
          >
            <div className="flex min-w-0 flex-1 items-end rounded-3xl bg-white px-2 shadow-sm">
              <button
                type="button"
                aria-label="Emoji"
                aria-expanded={emojiOpen}
                onClick={() => setEmojiOpen((o) => !o)}
                className="p-2 text-[#54656F]"
              >
                <Smile size={22} />
              </button>
              <textarea
                ref={input}
                rows={1}
                value={draft}
                onChange={(e) => onDraft(e.target.value)}
                onKeyDown={(e) => {
                  // Keyboard: Enter sends, Shift+Enter adds a line. Phones: Enter adds a line, the button sends.
                  if (!touch && e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Type a message"
                aria-label="Message"
                maxLength={4000}
                className="max-h-36 min-h-11 flex-1 resize-none bg-transparent px-1 py-2.5 text-[15px] outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Send"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#00A884] text-white shadow-sm transition active:scale-95 disabled:opacity-50"
            >
              <Send size={19} className="translate-x-px" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

// ================================================================== helpers
/** Opens the message menu after holding a finger on the bubble (phones). */
function LongPress({
  enabled,
  onLongPress,
  children,
}: {
  enabled: boolean;
  onLongPress: () => void;
  children: React.ReactNode;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  if (!enabled) return <>{children}</>;
  return (
    <div
      onPointerDown={(e) => {
        start.current = { x: e.clientX, y: e.clientY };
        timer.current = setTimeout(() => {
          navigator.vibrate?.(15);
          onLongPress();
        }, 450);
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) cancel();
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      className="select-none [-webkit-touch-callout:none]"
    >
      {children}
    </div>
  );
}

/** Reactions + Reply / Copy / Delete. A sheet from the bottom on phones, a small menu on larger screens. */
function MessageMenu({
  mine,
  myReaction,
  canReact,
  canReply,
  canCopy,
  canDelete,
  onClose,
  onReact,
  onReply,
  onCopy,
  onDelete,
}: {
  mine: boolean;
  myReaction?: string;
  canReact: boolean;
  canReply: boolean;
  canCopy: boolean;
  canDelete: boolean;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const item = 'flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-[#111B21] hover:bg-[#F5F6F6] md:py-2';
  return (
    <>
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className="fixed inset-0 z-30 cursor-default bg-black/30 md:bg-transparent"
      />
      <div
        role="menu"
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 rounded-t-2xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl',
          'md:absolute md:inset-x-auto md:bottom-auto md:top-full md:mt-1 md:w-56 md:rounded-xl md:pb-0 md:ring-1 md:ring-black/5',
          mine ? 'md:right-0' : 'md:left-0',
        )}
      >
        {canReact && (
          <div className="flex justify-around border-b border-[#E9EDEF] px-2 py-3 md:py-2">
            {REACTIONS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => onReact(e)}
                aria-label={`React ${e}`}
                className={cn(
                  'grid h-10 w-10 place-items-center rounded-full text-2xl transition hover:scale-110 md:h-8 md:w-8 md:text-xl',
                  myReaction === e && 'bg-[#F0F2F5]',
                )}
              >
                {e}
              </button>
            ))}
          </div>
        )}
        <div className="py-1">
          {canReply && (
            <button type="button" role="menuitem" onClick={onReply} className={item}>
              <Reply size={18} className="text-[#54656F]" /> Reply
            </button>
          )}
          {canCopy && (
            <button type="button" role="menuitem" onClick={onCopy} className={item}>
              <Copy size={18} className="text-[#54656F]" /> Copy
            </button>
          )}
          {canDelete && (
            <button type="button" role="menuitem" onClick={onDelete} className={cn(item, 'text-rose-700')}>
              <Trash2 size={18} /> Delete for everyone
            </button>
          )}
        </div>
      </div>
    </>
  );
}
