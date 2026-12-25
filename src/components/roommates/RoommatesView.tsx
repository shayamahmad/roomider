'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  EyeOff,
  History,
  Inbox,
  KeyRound,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  endRoommate,
  getRoommates,
  regenerateRoommateCode,
  respondRoommate,
  sendRoommateRequest,
} from '@/actions/roommates';
import { cn } from '@/lib/utils';
import type { RoommateConnection } from '@/types/social';
import Notice, { PageTitle } from '@/components/social/Notice';
import PersonAvatar from '@/components/social/PersonAvatar';

/** ABCD2345 → ABCD-2345 */
const pretty = (code: string) => (code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code);

const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'R';

export default function RoommatesView() {
  const [code, setCode] = useState<string | null>(null);
  const [list, setList] = useState<RoommateConnection[] | null>(null);
  const [err, setErr] = useState<{ error: string; needsSetup?: boolean } | null>(null);

  const load = useCallback(async () => {
    const res = await getRoommates();
    if (!res.ok) return setErr(res);
    setErr(null);
    setCode(res.code);
    setList(res.connections);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const incoming = list?.filter((c) => c.status === 'pending' && c.direction === 'incoming') ?? [];
  const outgoing = list?.filter((c) => c.status === 'pending' && c.direction === 'outgoing') ?? [];
  const roommates = list?.filter((c) => c.status === 'accepted') ?? [];
  const history = list?.filter((c) => ['declined', 'cancelled', 'ended'].includes(c.status)) ?? [];

  return (
    <main className="mx-auto max-w-[96rem] space-y-6 p-4 sm:p-6 lg:p-8">
      <PageTitle
        title="Private Roommates"
        subtitle="Already found your roommate? Swap private codes to register as roommates — no public matching needed."
      >
        <Link
          href="/roommates/chat"
          className="flex items-center gap-2 rounded-xl bg-[#00A884] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#008F6F]"
        >
          <MessageCircle size={16} /> Roommate chats
        </Link>
      </PageTitle>

      {err && <Notice error={err.error} needsSetup={err.needsSetup} />}

      {!err && list === null && (
        <p className="flex items-center gap-2 text-sm text-[#4A433D]">
          <Loader2 size={14} className="animate-spin" /> Loading…
        </p>
      )}

      {!err && list !== null && code && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
          <div className="space-y-6 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
            <MyCode code={code} onChange={setCode} />
            <AddRoommate onDone={load} />
            <PrivacyCard />
          </div>

          <div className="space-y-6">
            {incoming.length > 0 && (
              <Section icon={<Inbox size={18} />} title="Requests for you" count={incoming.length}>
                {incoming.map((c) => (
                  <IncomingRow key={c.id} c={c} onDone={load} />
                ))}
              </Section>
            )}

            <Section icon={<UserCheck size={18} />} title="Registered roommates" count={roommates.length}>
              {roommates.length === 0 ? (
                <p className="px-1 py-6 text-center text-sm text-[#78716C]">
                  No registered roommates yet. Share your code, or enter theirs on the left.
                </p>
              ) : (
                <div className="grid gap-3 xl:grid-cols-2">
                  {roommates.map((c) => (
                    <RoommateCard key={c.id} c={c} onDone={load} />
                  ))}
                </div>
              )}
            </Section>

            {outgoing.length > 0 && (
              <Section icon={<Send size={18} />} title="Requests you sent" count={outgoing.length}>
                {outgoing.map((c) => (
                  <OutgoingRow key={c.id} c={c} onDone={load} />
                ))}
              </Section>
            )}

            {history.length > 0 && <HistorySection items={history} />}
          </div>
        </div>
      )}
    </main>
  );
}

function Section({
  icon,
  title,
  count,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#EFE4D6] sm:p-5">
      <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold text-[#111111]">
        <span className="text-[#E9560A]">{icon}</span>
        {title}
        <span className="rounded-full bg-[#FEEFDE] px-2 py-0.5 text-xs font-bold text-[#E9560A]">{count}</span>
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

// ---------------------------------------------------------------- my code
function MyCode({ code, onChange }: { code: string; onChange: (c: string) => void }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [canShare, setCanShare] = useState(false); // known only in the browser, so set after first render
  useEffect(() => setCanShare('share' in navigator), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pretty(code));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setMsg('Couldn’t copy. Select the code and copy it by hand.');
    }
  };

  const share = () =>
    void navigator
      .share({
        title: 'My Roomider roommate code',
        text: `My Roomider roommate code is ${pretty(code)}. Enter it under Private Roommates to register us as roommates.`,
      })
      .catch(() => {});

  const regenerate = async () => {
    if (!confirm('Make a new code? Your current code will stop working immediately. Requests already sent stay.'))
      return;
    setBusy(true);
    const res = await regenerateRoommateCode();
    setBusy(false);
    if (res.ok) {
      onChange(res.code);
      setMsg('New code ready. Your old code no longer works.');
    } else setMsg(res.error);
  };

  return (
    <section className="overflow-hidden rounded-2xl bg-[#171412] text-white shadow-sm">
      <div className="p-5">
        <p className="flex items-center gap-2 text-sm font-bold text-white/80">
          <KeyRound size={16} className="text-[#F5B524]" /> Your private roommate code
        </p>
        <p
          className="font-mono-num mt-3 select-all text-center text-4xl font-extrabold tracking-[0.15em] sm:text-5xl"
          aria-label={`Your code: ${code.split('').join(' ')}`}
        >
          {pretty(code)}
        </p>
        <p className="mt-3 text-center text-xs text-white/60">
          Share it only with the person you’ve agreed to live with.
        </p>
      </div>
      <div className={cn('grid border-t border-white/10', canShare ? 'grid-cols-3' : 'grid-cols-2')}>
        <button
          type="button"
          onClick={copy}
          className="flex items-center justify-center gap-2 py-3 text-sm font-semibold hover:bg-white/10"
        >
          {copied ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        {canShare && (
          <button
            type="button"
            onClick={share}
            className="flex items-center justify-center gap-2 border-l border-white/10 py-3 text-sm font-semibold hover:bg-white/10"
          >
            <Share2 size={16} /> Share
          </button>
        )}
        <button
          type="button"
          onClick={regenerate}
          disabled={busy}
          className="flex items-center justify-center gap-2 border-l border-white/10 py-3 text-sm font-semibold hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw size={16} className={busy ? 'animate-spin' : ''} /> New code
        </button>
      </div>
      {msg && <p className="border-t border-white/10 px-5 py-2 text-xs text-white/80">{msg}</p>}
    </section>
  );
}

// ---------------------------------------------------------------- enter a code
function AddRoommate({ onDone }: { onDone: () => Promise<void> }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Keep only code characters and show them as ABCD-2345 while typing.
  const onInput = (raw: string) => {
    const clean = raw
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8);
    setValue(clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean);
    setResult(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (value.replace('-', '').length !== 8 || busy) return;
    setBusy(true);
    const res = await sendRoommateRequest(value);
    setBusy(false);
    if (!res.ok) return setResult({ ok: false, text: res.error });
    setValue('');
    setResult({
      ok: true,
      text:
        res.status === 'accepted'
          ? 'You both entered each other’s codes, so you’re now registered roommates.'
          : 'Request sent. Once they accept, you’ll be registered as roommates.',
    });
    await onDone();
  };

  return (
    <form onSubmit={submit} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#EFE4D6]">
      <h2 className="flex items-center gap-2 text-base font-extrabold text-[#111111]">
        <Users size={18} className="text-[#E9560A]" /> Add your roommate
      </h2>
      <p className="mt-1 text-sm text-[#4A433D]">Enter the code they shared with you.</p>
      <div className="mt-4 flex gap-2">
        <label htmlFor="roommate-code" className="sr-only">
          Roommate code
        </label>
        <input
          id="roommate-code"
          value={value}
          onChange={(e) => onInput(e.target.value)}
          placeholder="ABCD-2345"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={9}
          className="font-mono-num min-w-0 flex-1 rounded-xl border border-[#E2D9CE] bg-[#FDFAF5] px-3 py-3 text-center text-lg font-bold tracking-[0.2em] uppercase outline-none focus:border-[#E9560A]"
        />
        <button
          type="submit"
          disabled={busy || value.replace('-', '').length !== 8}
          className="flex items-center gap-2 rounded-xl bg-[#F55D0B] px-4 text-sm font-bold text-white transition hover:bg-[#D94C07] disabled:opacity-40"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          <span className="hidden sm:inline">Send</span>
        </button>
      </div>
      {result && (
        <p role="status" className={cn('mt-3 text-sm font-semibold', result.ok ? 'text-emerald-700' : 'text-rose-700')}>
          {result.text}
        </p>
      )}
    </form>
  );
}

function PrivacyCard() {
  return (
    <section className="space-y-2 rounded-2xl bg-[#FEF3E6] p-5 text-sm text-[#4A433D] ring-1 ring-[#F6D9B8]">
      <p className="flex items-center gap-2 font-extrabold text-[#111111]">
        <ShieldCheck size={16} className="text-emerald-700" /> How it stays private
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Only you can see your code. Nobody can search for it or find you by it.</li>
        <li>Your connections are visible only to you and your roommate — never in Discover or on profiles.</li>
        <li>Both of you must agree. You see their name only after they accept.</li>
        <li>Too many wrong codes are blocked, so codes can’t be guessed.</li>
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- rows
function Person({ c }: { c: RoommateConnection }) {
  if (!c.other) {
    return (
      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#F3EDE3] text-[#78716C]">
        <EyeOff size={18} />
      </div>
    );
  }
  return (
    <PersonAvatar
      person={{ name: c.other.name, initials: initials(c.other.name), avatarUrl: c.other.avatarUrl }}
      size="md"
    />
  );
}

function useAct(onDone: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true);
    setError('');
    const res = await fn();
    if (!res.ok) {
      setBusy(false);
      return setError(res.error ?? 'Something went wrong.');
    }
    await onDone();
    setBusy(false);
  };
  return { busy, error, run };
}

function IncomingRow({ c, onDone }: { c: RoommateConnection; onDone: () => Promise<void> }) {
  const { busy, error, run } = useAct(onDone);
  return (
    <div className="rounded-xl bg-[#FDFAF5] p-3 ring-1 ring-[#F3E8DC] sm:p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Person c={c} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-[#111111]">{c.other?.name ?? 'Roomider member'}</p>
          <p className="text-xs text-[#78716C]">
            Used your code · {date(c.createdAt)}
            {c.other?.city ? ` · ${c.other.city}` : ''}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => respondRoommate(c.id, false))}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E2D9CE] bg-white px-4 py-2.5 text-sm font-bold text-[#4A433D] hover:bg-[#F5F0EA] disabled:opacity-50 sm:flex-none"
          >
            <X size={16} /> Decline
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => respondRoommate(c.id, true))}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50 sm:flex-none"
          >
            <Check size={16} /> Accept
          </button>
        </div>
      </div>
      <p className="mt-2 text-xs text-[#78716C]">
        Accept only if you know this person and have agreed to be roommates.
      </p>
      {error && <p className="mt-2 text-xs font-semibold text-rose-700">{error}</p>}
    </div>
  );
}

function OutgoingRow({ c, onDone }: { c: RoommateConnection; onDone: () => Promise<void> }) {
  const { busy, error, run } = useAct(onDone);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#FDFAF5] p-3 ring-1 ring-[#F3E8DC]">
      <Person c={c} />
      <div className="min-w-0 flex-1">
        <p className="font-bold text-[#111111]">Waiting for them to accept</p>
        <p className="text-xs text-[#78716C]">Sent {date(c.createdAt)} · their name appears once they accept</p>
        {error && <p className="mt-1 text-xs font-semibold text-rose-700">{error}</p>}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => run(() => endRoommate(c.id))}
        className="rounded-xl border border-[#E2D9CE] bg-white px-3 py-2 text-xs font-bold text-[#4A433D] hover:bg-[#F5F0EA] disabled:opacity-50"
      >
        Withdraw
      </button>
    </div>
  );
}

function RoommateCard({ c, onDone }: { c: RoommateConnection; onDone: () => Promise<void> }) {
  const { busy, error, run } = useAct(onDone);
  const end = () => {
    if (confirm(`End your roommate connection with ${c.other?.name ?? 'this person'}? It stays in your history.`)) {
      void run(() => endRoommate(c.id));
    }
  };
  return (
    <article className="rounded-xl bg-gradient-to-br from-[#FDFAF5] to-[#FEF3E6] p-4 ring-1 ring-[#F3E8DC]">
      <div className="flex items-center gap-3">
        <Person c={c} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold text-[#111111]">{c.other?.name ?? 'Roomider member'}</p>
          {c.other?.city && <p className="truncate text-xs text-[#78716C]">{c.other.city}</p>}
        </div>
        <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-100">
          <ShieldCheck size={12} /> Registered
        </span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg bg-white/70 p-2">
          <dt className="font-bold text-[#78716C]">Roommates since</dt>
          <dd className="font-semibold text-[#111111]">{date(c.respondedAt ?? c.createdAt)}</dd>
        </div>
        <div className="rounded-lg bg-white/70 p-2">
          <dt className="font-bold text-[#78716C]">Connection ID</dt>
          <dd className="font-mono-num font-semibold text-[#111111]">{c.id.slice(0, 8).toUpperCase()}</dd>
        </div>
      </dl>
      <Link
        href={`/roommates/chat/${c.id}`}
        className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-[#00A884] py-2.5 text-sm font-bold text-white transition hover:bg-[#008F6F]"
      >
        <MessageCircle size={16} /> Message {c.other?.name?.split(' ')[0] ?? 'roommate'}
      </Link>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-[11px] text-[#78716C]">
          {c.direction === 'outgoing' ? 'You sent the request' : 'They sent the request'} · both agreed
        </p>
        <button
          type="button"
          onClick={end}
          disabled={busy}
          className="text-xs font-bold text-rose-700 hover:underline disabled:opacity-50"
        >
          End connection
        </button>
      </div>
      {error && <p className="mt-2 text-xs font-semibold text-rose-700">{error}</p>}
    </article>
  );
}

function HistorySection({ items }: { items: RoommateConnection[] }) {
  const [open, setOpen] = useState(false);
  const text = (c: RoommateConnection) => {
    const who = c.other?.name;
    if (c.status === 'ended')
      return `Roommates with ${who ?? 'a member'} · ${date(c.respondedAt)} – ${date(c.endedAt)}${c.endedByMe ? ' (ended by you)' : ''}`;
    if (c.status === 'declined')
      return c.direction === 'incoming'
        ? `You declined ${who ?? 'a request'}`
        : `Request not accepted · ${date(c.createdAt)}`;
    return c.direction === 'outgoing'
      ? `You withdrew a request · ${date(c.endedAt)}`
      : `${who ?? 'A member'} withdrew their request`;
  };
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#EFE4D6] sm:p-5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 text-left text-base font-extrabold text-[#111111]"
      >
        <History size={18} className="text-[#78716C]" /> History
        <span className="rounded-full bg-[#F3EDE3] px-2 py-0.5 text-xs font-bold text-[#78716C]">{items.length}</span>
        <span className="ml-auto text-xs font-semibold text-[#E9560A]">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <ul className="mt-3 divide-y divide-[#F3E8DC] text-sm text-[#4A433D]">
          {items.map((c) => (
            <li key={c.id} className="py-2">
              {text(c)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
