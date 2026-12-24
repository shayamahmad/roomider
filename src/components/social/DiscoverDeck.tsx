'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Heart, Loader2, MessageSquare, RotateCcw, Search, UserPen, X } from 'lucide-react';
import { getDiscoverFeed, swipe, undoSwipe } from '@/actions/discover';
import { cn } from '@/lib/utils';
import type { Person, SwipeAction } from '@/types/social';
import Notice, { EmptyState, PageTitle } from './Notice';
import PersonAvatar from './PersonAvatar';
import PersonCard from './PersonCard';

type Load =
  | { state: 'loading' }
  | { state: 'error'; error: string; needsSetup?: boolean }
  | { state: 'ready'; hasProfile: boolean; people: Person[] };

export default function DiscoverDeck() {
  const [scope, setScope] = useState<'country' | 'everywhere'>('country');
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [last, setLast] = useState<Person | null>(null);
  const [matched, setMatched] = useState<{ person: Person; matchId: string | null } | null>(null);

  const refresh = useCallback(async () => {
    setLoad({ state: 'loading' });
    const res = await getDiscoverFeed(scope);
    setLoad(res.ok ? { state: 'ready', hasProfile: res.hasProfile, people: res.people } : { state: 'error', ...res });
  }, [scope]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const current = load.state === 'ready' ? load.people[0] : undefined;
  const canLike = load.state === 'ready' && load.hasProfile;

  const act = async (action: SwipeAction) => {
    if (!current || busy) return;
    setBusy(true);
    setActionError('');
    const res = await swipe(current.userId, action);
    setBusy(false);
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    setLast(current);
    if (res.matched) setMatched({ person: current, matchId: res.matchId });
    setLoad((l) => (l.state === 'ready' ? { ...l, people: l.people.slice(1) } : l));
  };

  const undo = async () => {
    if (!last || busy) return;
    setBusy(true);
    const res = await undoSwipe(last.userId);
    setBusy(false);
    if (!res.ok) return setActionError(res.error);
    setLoad((l) => (l.state === 'ready' ? { ...l, people: [last, ...l.people] } : l));
    setLast(null);
  };

  // Keyboard: ← pass, → like, ↓ save.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (matched || (e.target as HTMLElement)?.closest('input, textarea, select')) return;
      if (e.key === 'ArrowLeft') void act('pass');
      if (e.key === 'ArrowRight') void act('like');
      if (e.key === 'ArrowDown') void act('save');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <main className="space-y-6 p-6">
      <PageTitle title="Discover" subtitle="People looking for a flatmate, best match first.">
        <div className="flex rounded-lg bg-[#FEEFDE] p-1 text-sm font-semibold">
          {(['country', 'everywhere'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={cn(
                'rounded-md px-3 py-1.5 transition',
                scope === s ? 'bg-white text-[#E9560A] shadow-sm' : 'text-[#4A433D] hover:text-[#111111]'
              )}
            >
              {s === 'country' ? 'My country' : 'Everywhere'}
            </button>
          ))}
        </div>
      </PageTitle>

      {load.state === 'loading' && (
        <p className="flex items-center gap-2 text-sm font-semibold text-[#4A433D]">
          <Loader2 size={16} className="animate-spin" /> Finding people for you…
        </p>
      )}

      {load.state === 'error' && <Notice error={load.error} needsSetup={load.needsSetup} />}

      {load.state === 'ready' && !load.hasProfile && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F6D9B8] bg-[#FEF3E6] p-4 text-sm text-[#4A433D]">
          <span>
            <strong className="text-[#111111]">Finish your profile</strong> to see compatibility scores and to like people.
          </span>
          <Link href="/profile" className="inline-flex items-center gap-1 font-semibold text-[#E9560A]">
            <UserPen size={14} /> Complete profile
          </Link>
        </div>
      )}

      {load.state === 'ready' && !current && (
        <EmptyState
          icon={<Search size={24} />}
          title="You're all caught up"
          body={
            scope === 'country'
              ? 'No new people in your country right now. Try "Everywhere", or check back later.'
              : 'No new people right now. Check back later as more people join.'
          }
          action={{ href: '/matches', label: 'See my matches' }}
        />
      )}

      {current && (
        <div className="mx-auto max-w-xl space-y-4">
          <PersonCard
            key={current.userId}
            person={current}
            footer={
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => act('pass')}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#E2D9CE] bg-white py-3 text-sm font-bold text-[#4A433D] transition hover:bg-[#F5F0EA] disabled:opacity-50"
                  >
                    <X size={18} /> Pass
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => act('save')}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#FEEFDE] py-3 text-sm font-bold text-[#E9560A] transition hover:bg-[#FDE3CA] disabled:opacity-50"
                  >
                    <Bookmark size={18} /> Save
                  </button>
                  <button
                    type="button"
                    disabled={busy || !canLike}
                    title={canLike ? undefined : 'Finish your profile to like people'}
                    onClick={() => act('like')}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#F55D0B] py-3 text-sm font-bold text-white transition hover:bg-[#D94C07] disabled:opacity-50"
                  >
                    <Heart size={18} /> Like
                  </button>
                </div>
                <div className="flex items-center justify-between text-xs text-[#78716C]">
                  <span className="hidden sm:inline">Keys: ← pass · ↓ save · → like</span>
                  <span>{load.state === 'ready' ? `${load.people.length} to go` : ''}</span>
                  {last && (
                    <button
                      type="button"
                      onClick={undo}
                      disabled={busy}
                      className="inline-flex items-center gap-1 font-semibold text-[#E9560A] disabled:opacity-50"
                    >
                      <RotateCcw size={12} /> Undo
                    </button>
                  )}
                </div>
              </div>
            }
          />
          {actionError && <Notice error={actionError} />}
        </div>
      )}

      {matched && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="match-title"
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl">
            <PersonAvatar person={matched.person} size="lg" className="mx-auto" />
            <h2 id="match-title" className="mt-4 text-2xl font-extrabold text-[#111111]">
              It&apos;s a match!
            </h2>
            <p className="mt-1 text-sm text-[#4A433D]">
              You and {matched.person.name} liked each other. Say hello and plan a vibe check.
            </p>
            <div className="mt-5 grid gap-2">
              {matched.matchId && (
                <Link
                  href={`/messages/${matched.matchId}`}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#F55D0B] py-3 text-sm font-bold text-white hover:bg-[#D94C07]"
                >
                  <MessageSquare size={16} /> Send a message
                </Link>
              )}
              <button
                type="button"
                onClick={() => setMatched(null)}
                className="rounded-xl border border-[#E2D9CE] py-3 text-sm font-bold text-[#111111] hover:bg-[#FDF8F2]"
              >
                Keep discovering
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
