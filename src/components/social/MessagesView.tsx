'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Flame,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Send,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { getMatches } from '@/actions/matches';
import { getConversation, markRead, sendMessage } from '@/actions/messages';
import { useCall } from '@/components/calls/CallProvider';
import { COUNTRY_CONFIGS, formatMoney } from '@/config/countries';
import { callDuration } from '@/lib/calls';
import { createClient } from '@/lib/supabase/client';
import { clockTime, dayLabel, shortTime } from '@/lib/time';
import { cn } from '@/lib/utils';
import type { ChatMessage, MatchItem, Person } from '@/types/social';
import Notice, { EmptyState } from './Notice';
import PersonAvatar from './PersonAvatar';

type Err = { error: string; needsSetup?: boolean } | null;

type RealtimeRow = {
  id: string;
  match_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
};

type CallLog = {
  id: string;
  caller_id: string;
  status: string;
  created_at: string;
  answered_at: string | null;
  ended_at: string | null;
};

type TimelineItem = { kind: 'message'; at: string; m: ChatMessage } | { kind: 'call'; at: string; c: CallLog };

export default function MessagesView({ matchId }: { matchId?: string }) {
  const [list, setList] = useState<MatchItem[] | null>(null);
  const [listErr, setListErr] = useState<Err>(null);

  const loadList = useCallback(async () => {
    const res = await getMatches();
    if (res.ok) {
      setList(res.matches);
      setListErr(null);
    } else setListErr(res);
  }, []);

  useEffect(() => {
    void loadList();
    const id = setInterval(loadList, 20_000);
    return () => clearInterval(id);
  }, [loadList]);

  return (
    <main className="h-[calc(100dvh-var(--header-h)-var(--bottom-nav,0px))] p-0 md:p-4 lg:p-6">
      <div className="flex h-full overflow-hidden bg-[#FEF9F4] ring-1 ring-[#F3E8DC] md:rounded-2xl">
        {/* Conversation list */}
        <aside
          className={cn(
            'w-full shrink-0 flex-col border-r border-[#F3E8DC] md:flex md:w-72 lg:w-80 2xl:w-96',
            matchId ? 'hidden' : 'flex',
          )}
        >
          <h1 className="border-b border-[#F3E8DC] px-5 py-4 text-xl font-extrabold text-[#111111]">Messages</h1>
          <div className="flex-1 overflow-y-auto">
            {listErr && (
              <div className="p-4">
                <Notice error={listErr.error} needsSetup={listErr.needsSetup} />
              </div>
            )}
            {!listErr && list === null && (
              <p className="flex items-center gap-2 p-5 text-sm text-[#4A433D]">
                <Loader2 size={14} className="animate-spin" /> Loading…
              </p>
            )}
            {list?.length === 0 && (
              <p className="p-5 text-sm text-[#4A433D]">
                No conversations yet.{' '}
                <Link href="/discover" className="font-semibold text-[#E9560A]">
                  Find a match
                </Link>{' '}
                to start chatting.
              </p>
            )}
            {list?.map((m) => (
              <Link
                key={m.matchId}
                href={`/messages/${m.matchId}`}
                className={cn(
                  'flex items-center gap-3 border-b border-[#F7EEE3] px-4 py-3 transition hover:bg-white',
                  m.matchId === matchId && 'bg-white',
                )}
              >
                <PersonAvatar person={m.person} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className={cn('truncate text-sm text-[#111111]', m.unread ? 'font-extrabold' : 'font-semibold')}>
                      {m.person.name}
                    </p>
                    <span className="shrink-0 text-[11px] text-[#78716C]">
                      {shortTime(m.lastMessage?.createdAt ?? m.matchedAt)}
                    </span>
                  </div>
                  <p className={cn('truncate text-xs', m.unread ? 'font-semibold text-[#111111]' : 'text-[#78716C]')}>
                    {m.lastMessage
                      ? `${m.lastMessage.fromMe ? 'You: ' : ''}${m.lastMessage.body}`
                      : 'New match — say hi!'}
                  </p>
                </div>
                {m.unread > 0 && m.matchId !== matchId && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#E9560A] px-1 text-[11px] font-bold text-white">
                    {m.unread}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </aside>

        {/* Chat */}
        <section className={cn('min-w-0 flex-1 flex-col', matchId ? 'flex' : 'hidden md:flex')}>
          {matchId ? (
            <Chat key={matchId} matchId={matchId} onActivity={loadList} />
          ) : (
            <div className="grid flex-1 place-items-center p-6">
              <EmptyState
                icon={<MessageSquare size={24} />}
                title="Pick a conversation"
                body="Choose a match on the left to read and send messages."
              />
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function Chat({ matchId, onActivity }: { matchId: string; onActivity: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [me, setMe] = useState('');
  const [person, setPerson] = useState<Person | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [err, setErr] = useState<Err>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState('');
  const [calls, setCalls] = useState<CallLog[]>([]);
  const bottom = useRef<HTMLDivElement>(null);
  const { call, startCall } = useCall();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await getConversation(matchId);
      if (cancelled) return;
      if (!res.ok) return setErr(res);
      setMe(res.me);
      setPerson(res.person);
      setMessages(res.messages);
      onActivity(); // unread counts changed
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  // Live: new messages in this chat appear without reloading.
  useEffect(() => {
    if (!me) return;
    const channel = supabase
      .channel(`chat-${matchId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` },
        (payload) => {
          const r = payload.new as RealtimeRow;
          setMessages((list) =>
            list.some((m) => m.id === r.id)
              ? list
              : [
                  ...list,
                  {
                    id: r.id,
                    matchId: r.match_id,
                    senderId: r.sender_id,
                    body: r.body,
                    createdAt: r.created_at,
                    readAt: r.read_at,
                  },
                ],
          );
          if (r.sender_id !== me) void markRead(matchId).then(onActivity);
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, matchId, me, onActivity]);

  // Call history for this chat, kept live. Ignored if voice calls are not set up in the database yet.
  useEffect(() => {
    let alive = true;
    const loadCalls = () =>
      supabase
        .from('calls')
        .select('id, caller_id, status, created_at, answered_at, ended_at')
        .eq('match_id', matchId)
        .order('created_at', { ascending: false })
        .limit(50)
        .then(({ data, error }) => {
          if (alive && !error) setCalls((data ?? []) as CallLog[]);
        });
    void loadCalls();
    const channel = supabase
      .channel(`chat-calls-${matchId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'calls', filter: `match_id=eq.${matchId}` },
        () => {
          void loadCalls();
        },
      )
      .subscribe();
    return () => {
      alive = false;
      void supabase.removeChannel(channel);
    };
  }, [supabase, matchId]);

  const timeline = useMemo<TimelineItem[]>(
    () =>
      [
        ...messages.map((m) => ({ kind: 'message' as const, at: m.createdAt, m })),
        ...calls.map((c) => ({ kind: 'call' as const, at: c.created_at, c })),
      ].sort((a, b) => a.at.localeCompare(b.at)),
    [messages, calls],
  );

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [timeline.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setSendErr('');
    const res = await sendMessage(matchId, text);
    setSending(false);
    if (!res.ok) return setSendErr(res.error);
    setDraft('');
    setMessages((list) => (list.some((m) => m.id === res.message.id) ? list : [...list, res.message]));
    onActivity();
  };

  if (err) {
    return (
      <div className="space-y-4 p-6">
        <Link href="/messages" className="inline-flex items-center gap-1 text-sm font-semibold text-[#E9560A]">
          <ArrowLeft size={14} /> All messages
        </Link>
        <Notice error={err.error} needsSetup={err.needsSetup} />
      </div>
    );
  }

  if (!person) {
    return (
      <p className="flex items-center gap-2 p-6 text-sm text-[#4A433D]">
        <Loader2 size={14} className="animate-spin" /> Loading chat…
      </p>
    );
  }

  let lastDay = '';

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-[#F3E8DC] bg-white px-4 py-3">
          <Link href="/messages" aria-label="All messages" className="text-[#4A433D] md:hidden">
            <ArrowLeft size={18} />
          </Link>
          <PersonAvatar person={person} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold text-[#111111]">{person.name}</p>
            <p className="truncate text-xs text-[#78716C]">
              {person.score !== null ? `${person.score}% match · ` : ''}
              {person.city}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void startCall(matchId, person)}
            disabled={!!call}
            aria-label={`Voice call ${person.name}`}
            title={call ? 'You are already on a call' : `Voice call ${person.name}`}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-500 text-white shadow-sm transition hover:bg-emerald-600 active:scale-95 disabled:opacity-40"
          >
            <Phone size={16} />
          </button>
          <Link
            href={`/people/${person.userId}`}
            className="hidden rounded-lg border sm:inline-flex border-[#E2D9CE] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#FDF8F2]"
          >
            View profile
          </Link>
        </header>

        <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
          {timeline.length === 0 && (
            <p className="mx-auto mt-10 max-w-xs text-center text-sm text-[#78716C]">
              You matched with {person.name}. Break the ice: ask about their ideal move-in date or house rules.
            </p>
          )}
          {timeline.map((t) => {
            const day = dayLabel(t.at);
            const showDay = day !== lastDay;
            lastDay = day;
            const dayLine = showDay && (
              <p className="my-3 text-center text-[11px] font-semibold uppercase tracking-wide text-[#A8A29E]">{day}</p>
            );
            if (t.kind === 'call') {
              return (
                <div key={`call-${t.c.id}`}>
                  {dayLine}
                  <CallLine
                    c={t.c}
                    me={me}
                    name={person.name}
                    onCallBack={() => void startCall(matchId, person)}
                    busy={!!call}
                  />
                </div>
              );
            }
            const m = t.m;
            const mine = m.senderId === me;
            return (
              <div key={m.id}>
                {dayLine}
                <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                  <div
                    className={cn(
                      'max-w-[78%] whitespace-pre-wrap lg:max-w-[36rem] break-words rounded-2xl px-3.5 py-2 text-sm shadow-sm',
                      mine
                        ? 'rounded-br-md bg-[#F55D0B] text-white'
                        : 'rounded-bl-md bg-white text-[#111111] ring-1 ring-[#F3E8DC]',
                    )}
                  >
                    {m.body}
                    <span className={cn('ml-2 align-bottom text-[10px]', mine ? 'text-white/75' : 'text-[#A8A29E]')}>
                      {clockTime(m.createdAt)}
                      {mine && m.readAt ? ' · Seen' : ''}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottom} />
        </div>

        <form
          onSubmit={send}
          className="border-t border-[#F3E8DC] bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          {sendErr && <p className="mb-2 text-xs font-semibold text-rose-700">{sendErr}</p>}
          <div className="flex items-end gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send(e);
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder={`Message ${person.name}…`}
              aria-label="Message"
              className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-[#E2D9CE] bg-[#FDFAF5] px-3 py-2.5 text-sm outline-none focus:border-[#E9560A]"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              aria-label="Send"
              className="grid h-10 w-10 place-items-center rounded-xl bg-[#F55D0B] text-white transition hover:bg-[#D94C07] disabled:opacity-40"
            >
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
        </form>
      </div>
      <ChatProfile person={person} />
    </div>
  );
}

/** Wide screens: who you are talking to, next to the chat. */
/** One call in the chat history: "Voice call · 3:12", "Missed voice call", … */
function CallLine({
  c,
  me,
  name,
  onCallBack,
  busy,
}: {
  c: CallLog;
  me: string;
  name: string;
  onCallBack: () => void;
  busy: boolean;
}) {
  const outgoing = c.caller_id === me;
  const talked = c.answered_at && c.ended_at ? new Date(c.ended_at).getTime() - new Date(c.answered_at).getTime() : 0;
  const missed = !c.answered_at && ['missed', 'cancelled', 'declined', 'busy', 'failed'].includes(c.status);

  const text =
    c.status === 'ringing'
      ? outgoing
        ? 'Calling…'
        : `${name} is calling…`
      : c.status === 'accepted'
        ? 'Call in progress'
        : c.answered_at
          ? `Voice call · ${callDuration(talked)}`
          : c.status === 'declined'
            ? outgoing
              ? `${name} declined your call`
              : 'You declined a call'
            : c.status === 'busy'
              ? `${name} was on another call`
              : c.status === 'failed'
                ? 'Call didn’t connect'
                : outgoing
                  ? 'No answer'
                  : 'Missed voice call';

  const Icon = missed && !outgoing ? PhoneMissed : outgoing ? PhoneOutgoing : PhoneIncoming;

  return (
    <div className="my-2 flex justify-center">
      <div
        className={cn(
          'flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold ring-1',
          missed && !outgoing ? 'bg-rose-50 text-rose-700 ring-rose-100' : 'bg-white text-[#4A433D] ring-[#F3E8DC]',
        )}
      >
        <Icon size={14} />
        <span>{text}</span>
        <span className="font-normal text-[#A8A29E]">{clockTime(c.created_at)}</span>
        {missed && !outgoing && (
          <button
            type="button"
            onClick={onCallBack}
            disabled={busy}
            className="ml-1 font-bold text-emerald-700 hover:underline disabled:opacity-40"
          >
            Call back
          </button>
        )}
      </div>
    </div>
  );
}

function ChatProfile({ person }: { person: Person }) {
  const config = COUNTRY_CONFIGS[person.countryCode];
  return (
    <aside className="hidden w-80 shrink-0 overflow-y-auto border-l border-[#F3E8DC] bg-white/60 p-5 2xl:block">
      <PersonAvatar person={person} size="lg" className="mx-auto h-24 w-24 text-3xl" />
      <h2 className="mt-3 text-center text-lg font-extrabold text-[#111111]">
        {person.name}
        {person.age ? <span className="font-semibold">, {person.age}</span> : null}
      </h2>
      <p className="flex items-center justify-center gap-1 text-sm text-[#4A433D]">
        <MapPin size={13} className="text-[#E9560A]" /> {person.city}
      </p>
      {person.score !== null && (
        <p className="mx-auto mt-2 flex w-fit items-center gap-1 rounded-full bg-[#FDF5E9] px-3 py-1 text-xs font-bold text-[#E9560A]">
          <Flame size={12} /> {person.score}% · {person.verdict}
        </p>
      )}

      <dl className="mt-5 space-y-2 rounded-xl bg-[#FDFAF5] p-3 text-sm ring-1 ring-[#F3E8DC]">
        {(person.occupation || person.companyOrSchool) && (
          <div>
            <dt className="text-xs font-bold text-[#78716C]">Work</dt>
            <dd className="text-[#111111]">
              {[person.occupation, person.companyOrSchool].filter(Boolean).join(' at ')}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-xs font-bold text-[#78716C]">Budget</dt>
          <dd className="text-[#111111]">
            {formatMoney(person.budgetMin, config)}–{formatMoney(person.budgetMax, config)}
          </dd>
        </div>
        {person.moveInTimeline && (
          <div>
            <dt className="text-xs font-bold text-[#78716C]">Move-in</dt>
            <dd className="text-[#111111]">{person.moveInTimeline}</dd>
          </div>
        )}
      </dl>

      {person.greenFlags.length > 0 && (
        <div className="mt-4">
          <p className="mb-1 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-emerald-700">
            <ThumbsUp size={12} /> You click on
          </p>
          <ul className="space-y-0.5 text-sm text-[#4A433D]">
            {person.greenFlags.map((f) => (
              <li key={f}>• {f}</li>
            ))}
          </ul>
        </div>
      )}
      {person.redFlags.length > 0 && (
        <div className="mt-4">
          <p className="mb-1 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-amber-700">
            <ThumbsDown size={12} /> Talk about
          </p>
          <ul className="space-y-0.5 text-sm text-[#4A433D]">
            {person.redFlags.map((f) => (
              <li key={f}>• {f}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-1.5">
        {person.lifestyle.slice(0, 6).map((l) => (
          <span key={l.label} className="rounded-md bg-[#EEEAE7] px-2 py-1 text-xs font-medium text-[#57534E]">
            <span className="font-bold">{l.label}:</span> {l.value}
          </span>
        ))}
      </div>

      <Link
        href={`/people/${person.userId}`}
        className="mt-5 block rounded-lg border border-[#E2D9CE] bg-white py-2 text-center text-sm font-semibold text-[#111111] hover:bg-[#FDF8F2]"
      >
        View full profile
      </Link>
    </aside>
  );
}
