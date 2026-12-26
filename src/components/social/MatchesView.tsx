'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Flame, Heart, HeartOff, Loader2, MapPin, MessageSquare, Trash2, UserX } from 'lucide-react';
import { swipe, undoSwipe } from '@/actions/discover';
import { getLiked, getMatches, getSaved, unmatch } from '@/actions/matches';
import { shortTime } from '@/lib/time';
import { cn } from '@/lib/utils';
import type { MatchItem, Person } from '@/types/social';
import Notice, { EmptyState, PageTitle } from './Notice';
import PersonAvatar from './PersonAvatar';

type Tab = 'matches' | 'saved' | 'liked';
type Err = { error: string; needsSetup?: boolean } | null;

export default function MatchesView() {
  const [tab, setTab] = useState<Tab>('matches');
  const [matches, setMatches] = useState<MatchItem[] | null>(null);
  const [saved, setSaved] = useState<Person[] | null>(null);
  const [liked, setLiked] = useState<Person[] | null>(null);
  const [err, setErr] = useState<Err>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [info, setInfo] = useState('');

  const load = useCallback(async () => {
    setErr(null);
    const [m, s, l] = await Promise.all([getMatches(), getSaved(), getLiked()]);
    if (!m.ok) return setErr(m);
    if (!s.ok) return setErr(s);
    if (!l.ok) return setErr(l);
    setMatches(m.matches);
    setSaved(s.people);
    setLiked(l.people);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const doUnmatch = async (m: MatchItem) => {
    if (!window.confirm(`Unmatch ${m.person.name}? Your chat will be deleted for both of you.`)) return;
    setBusyId(m.matchId);
    const res = await unmatch(m.matchId);
    setBusyId(null);
    if (!res.ok) return setErr(res);
    setMatches((list) => list?.filter((x) => x.matchId !== m.matchId) ?? null);
  };

  const likeSaved = async (p: Person) => {
    setBusyId(p.userId);
    const res = await swipe(p.userId, 'like');
    setBusyId(null);
    if (!res.ok) return setErr(res);
    setSaved((list) => list?.filter((x) => x.userId !== p.userId) ?? null);
    // not a match yet: show them in the Liked tab while we wait for a like back
    if (!res.matched) setLiked((list) => [p, ...(list ?? []).filter((x) => x.userId !== p.userId)]);
    setInfo(res.matched ? `It's a match with ${p.name}!` : `You liked ${p.name}. You'll match if they like you back.`);
    if (res.matched) void load();
  };

  const removeSaved = async (p: Person) => {
    setBusyId(p.userId);
    const res = await undoSwipe(p.userId);
    setBusyId(null);
    if (!res.ok) return setErr(res);
    setSaved((list) => list?.filter((x) => x.userId !== p.userId) ?? null);
  };

  const removeLiked = async (p: Person) => {
    setBusyId(p.userId);
    const res = await undoSwipe(p.userId);
    setBusyId(null);
    if (!res.ok) return setErr(res);
    setLiked((list) => list?.filter((x) => x.userId !== p.userId) ?? null);
  };

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'matches', label: 'Matches', count: matches?.length },
    { id: 'saved', label: 'Saved', count: saved?.length },
    { id: 'liked', label: 'Liked', count: liked?.length },
  ];

  return (
    <main className="mx-auto max-w-[96rem] space-y-6 p-4 sm:p-6 lg:p-8">
      <PageTitle
        title="My Matches"
        subtitle="People who liked you back, people you saved for later, and people you liked."
      />

      <div className="flex gap-2 border-b border-[#EFE4D6]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              '-mb-px border-b-2 px-4 py-2 text-sm font-bold transition',
              tab === t.id ? 'border-[#E9560A] text-[#E9560A]' : 'border-transparent text-[#4A433D] hover:text-[#111111]'
            )}
          >
            {t.label}
            {t.count !== undefined && <span className="ml-1.5 text-xs font-semibold opacity-70">{t.count}</span>}
          </button>
        ))}
      </div>

      {err && <Notice error={err.error} needsSetup={err.needsSetup} />}
      {info && (
        <p className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">{info}</p>
      )}

      {!err && matches === null && (
        <p className="flex items-center gap-2 text-sm font-semibold text-[#4A433D]">
          <Loader2 size={16} className="animate-spin" /> Loading…
        </p>
      )}

      {/* ---------------- MATCHES ---------------- */}
      {tab === 'matches' && matches && matches.length === 0 && (
        <EmptyState
          icon={<Heart size={24} />}
          title="No matches yet"
          body="When you and someone both like each other, they'll show up here and you can start chatting."
          action={{ href: '/discover', label: 'Start discovering' }}
        />
      )}

      {tab === 'matches' && matches && matches.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {matches.map((m) => (
            <article key={m.matchId} className="rounded-2xl bg-[#FDFAF5] p-4 shadow-sm ring-1 ring-[#EFE4D6]">
              <div className="flex items-center gap-3">
                <PersonAvatar person={m.person} size="lg" />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-bold text-[#111111]">
                    {m.person.name}
                    {m.person.age ? `, ${m.person.age}` : ''}
                  </h3>
                  <p className="flex items-center gap-1 truncate text-sm text-[#4A433D]">
                    <MapPin size={13} className="text-[#E9560A]" /> {m.person.city}
                  </p>
                  <p className="text-xs text-[#78716C]">Matched {shortTime(m.matchedAt)}</p>
                </div>
                {m.person.score !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E9] px-2.5 py-1 text-xs font-bold text-[#E9560A]">
                    <Flame size={12} /> {m.person.score}%
                  </span>
                )}
              </div>

              <p className="mt-3 line-clamp-2 min-h-10 text-sm text-[#4A433D]">
                {m.lastMessage ? (
                  <>
                    {m.lastMessage.fromMe && <span className="font-semibold">You: </span>}
                    {m.lastMessage.body}
                  </>
                ) : (
                  <span className="italic text-[#78716C]">No messages yet. Say hi!</span>
                )}
              </p>

              <div className="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2">
                <Link
                  href={`/messages/${m.matchId}`}
                  className="relative flex items-center justify-center gap-1.5 rounded-lg bg-[#F55D0B] py-2 text-sm font-semibold text-white hover:bg-[#D94C07]"
                >
                  <MessageSquare size={14} /> Message
                  {m.unread > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#EF2B2B] px-1 text-[11px] font-bold">
                      {m.unread}
                    </span>
                  )}
                </Link>
                <Link
                  href={`/people/${m.person.userId}`}
                  className="flex items-center justify-center rounded-lg border border-[#E2D9CE] bg-white py-2 text-sm font-semibold text-[#111111] hover:bg-[#FDF8F2]"
                >
                  Profile
                </Link>
                <button
                  type="button"
                  title="Unmatch"
                  aria-label={`Unmatch ${m.person.name}`}
                  disabled={busyId === m.matchId}
                  onClick={() => doUnmatch(m)}
                  className="grid place-items-center rounded-lg border border-[#E2D9CE] bg-white px-3 text-[#78716C] hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                >
                  <UserX size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* ---------------- SAVED ---------------- */}
      {tab === 'saved' && saved && saved.length === 0 && (
        <EmptyState
          icon={<Bookmark size={24} />}
          title="Nothing saved"
          body="Tap Save on Discover to keep someone here while you think it over."
          action={{ href: '/discover', label: 'Go to Discover' }}
        />
      )}

      {tab === 'saved' && saved && saved.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {saved.map((p) => (
            <article key={p.userId} className="rounded-2xl bg-[#FDFAF5] p-4 shadow-sm ring-1 ring-[#EFE4D6]">
              <div className="flex items-center gap-3">
                <PersonAvatar person={p} size="lg" />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-bold text-[#111111]">
                    {p.name}
                    {p.age ? `, ${p.age}` : ''}
                  </h3>
                  <p className="truncate text-sm text-[#4A433D]">{p.occupation || p.city}</p>
                </div>
                {p.score !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E9] px-2.5 py-1 text-xs font-bold text-[#E9560A]">
                    <Flame size={12} /> {p.score}%
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.tags.map((t) => (
                  <span key={t} className="rounded-md bg-[#EEEAE7] px-2 py-1 text-xs font-medium text-[#57534E]">
                    {t}
                  </span>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2">
                <button
                  type="button"
                  disabled={busyId === p.userId}
                  onClick={() => likeSaved(p)}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-[#F55D0B] py-2 text-sm font-semibold text-white hover:bg-[#D94C07] disabled:opacity-50"
                >
                  <Heart size={14} /> Like
                </button>
                <Link
                  href={`/people/${p.userId}`}
                  className="flex items-center justify-center rounded-lg border border-[#E2D9CE] bg-white py-2 text-sm font-semibold text-[#111111] hover:bg-[#FDF8F2]"
                >
                  Profile
                </Link>
                <button
                  type="button"
                  title="Remove from saved"
                  aria-label={`Remove ${p.name} from saved`}
                  disabled={busyId === p.userId}
                  onClick={() => removeSaved(p)}
                  className="grid place-items-center rounded-lg border border-[#E2D9CE] bg-white px-3 text-[#78716C] hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* ---------------- LIKED ---------------- */}
      {tab === 'liked' && liked && liked.length === 0 && (
        <EmptyState
          icon={<Heart size={24} />}
          title="You haven't liked anyone yet"
          body="People you like on Discover show up here until they like you back. Then they move to Matches."
          action={{ href: '/discover', label: 'Go to Discover' }}
        />
      )}

      {tab === 'liked' && liked && liked.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {liked.map((p) => (
            <article key={p.userId} className="rounded-2xl bg-[#FDFAF5] p-4 shadow-sm ring-1 ring-[#EFE4D6]">
              <div className="flex items-center gap-3">
                <PersonAvatar person={p} size="lg" />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-bold text-[#111111]">
                    {p.name}
                    {p.age ? `, ${p.age}` : ''}
                  </h3>
                  <p className="flex items-center gap-1 truncate text-sm text-[#4A433D]">
                    <MapPin size={13} className="text-[#E9560A]" /> {p.city || p.occupation}
                  </p>
                </div>
                {p.score !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E9] px-2.5 py-1 text-xs font-bold text-[#E9560A]">
                    <Flame size={12} /> {p.score}%
                  </span>
                )}
              </div>

              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E9] px-2.5 py-1 text-xs font-semibold text-[#E9560A]">
                <Heart size={12} className="fill-current" /> You liked · waiting for a like back
              </p>

              {p.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {p.tags.map((t) => (
                    <span key={t} className="rounded-md bg-[#EEEAE7] px-2 py-1 text-xs font-medium text-[#57534E]">
                      {t}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                <Link
                  href={`/people/${p.userId}`}
                  className="flex items-center justify-center rounded-lg bg-[#F55D0B] py-2 text-sm font-semibold text-white hover:bg-[#D94C07]"
                >
                  View profile
                </Link>
                <button
                  type="button"
                  title="Unlike"
                  aria-label={`Unlike ${p.name}`}
                  disabled={busyId === p.userId}
                  onClick={() => removeLiked(p)}
                  className="grid place-items-center rounded-lg border border-[#E2D9CE] bg-white px-3 text-[#78716C] hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                >
                  <HeartOff size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}