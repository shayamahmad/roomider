'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Heart, Loader2, MessageSquare, RotateCcw, Search, UserPen, X } from 'lucide-react';
import { getDiscoverFeed, swipe, undoSwipe } from '@/actions/discover';
import { cn } from '@/lib/utils';
import type { Person, SwipeAction } from '@/types/social';
import GenderPicker from './GenderPicker';
import Notice, { EmptyState, PageTitle } from './Notice';
import PersonAvatar from './PersonAvatar';
import PersonCard from './PersonCard';
import SwipeCard, { type SwipeCardHandle } from './SwipeCard';

type Load =
  | { state: 'loading' }
  | { state: 'error'; error: string; needsSetup?: boolean }
  | {
      state: 'ready';
      hasProfile: boolean;
      needsGender: boolean;
      people: Person[];
    };

export default function DiscoverDeck() {
  const [scope, setScope] = useState<'country' | 'everywhere'>('country');
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [last, setLast] = useState<Person | null>(null);
  const [matched, setMatched] = useState<{
    person: Person;
    matchId: string | null;
  } | null>(null);
  const card = useRef<SwipeCardHandle>(null);

  const refresh = useCallback(async () => {
    setLoad({ state: 'loading' });
    const res = await getDiscoverFeed(scope);
    setLoad(
      res.ok
        ? {
            state: 'ready',
            hasProfile: res.hasProfile,
            needsGender: res.needsGender,
            people: res.people,
          }
        : { state: 'error', ...res },
    );
  }, [scope]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const current = load.state === 'ready' ? load.people[0] : undefined;
  const canLike = load.state === 'ready' && load.hasProfile;

  // One path for swipes, buttons and arrow keys: animate the card away while saving,
  // and spring it back if the save fails.
  const decide = async (action: SwipeAction) => {
    if (!current || busy) return;
    setActionError('');
    if (action === 'like' && !canLike) {
      card.current?.reset();
      setActionError('Finish your profile to like people.');
      return;
    }
    setBusy(true);
    const person = current;
    const [res] = await Promise.all([swipe(person.userId, action), card.current?.flyOut(action)]);
    setBusy(false);
    if (!res.ok) {
      card.current?.reset();
      setActionError(res.error);
      return;
    }
    setLast(person);
    if (res.matched) setMatched({ person, matchId: res.matchId });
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
      if (e.key === 'ArrowLeft') void decide('pass');
      if (e.key === 'ArrowRight') void decide('like');
      if (e.key === 'ArrowDown') void decide('save');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <main className="space-y-6 overflow-x-clip p-4 sm:p-6 lg:p-8">
      <PageTitle title="Discover" subtitle="People of your gender looking for a flatmate, best match first.">
        <div className="flex rounded-lg bg-[#FEEFDE] p-1 text-sm font-semibold">
          {(['country', 'everywhere'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={cn(
                'rounded-md px-3 py-1.5 transition',
                scope === s ? 'bg-white text-[#E9560A] shadow-sm' : 'text-[#4A433D] hover:text-[#111111]',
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

      {load.state === 'ready' && load.needsGender && (
        <GenderPicker hasProfile={load.hasProfile} onSaved={() => void refresh()} />
      )}

      {load.state === 'ready' && !load.needsGender && !load.hasProfile && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F6D9B8] bg-[#FEF3E6] p-4 text-sm text-[#4A433D]">
          <span>
            <strong className="text-[#111111]">Finish your profile</strong> to see compatibility scores and to like
            people.
          </span>
          <Link href="/profile" className="inline-flex items-center gap-1 font-semibold text-[#E9560A]">
            <UserPen size={14} /> Complete profile
          </Link>
        </div>
      )}

      {load.state === 'ready' && !load.needsGender && !current && (
        <EmptyState
          icon={<Search size={24} />}
          title="You're all caught up"
          body={
            scope === 'country'
              ? 'No new people of your gender in your country right now. Try "Everywhere", or check back later.'
              : 'No new people right now. Check back later as more people join.'
          }
          action={{ href: '/matches', label: 'See my matches' }}
        />
      )}

      {current && (
        <div className="mx-auto grid max-w-7xl items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 space-y-4">
            <SwipeCard key={current.userId} ref={card} disabled={busy || !!matched} onSwipe={(a) => void decide(a)}>
              <PersonCard
                person={current}
                wide
                footer={
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-3">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => decide('pass')}
                        className="flex items-center justify-center gap-2 rounded-xl border border-[#E2D9CE] bg-white py-3 text-sm font-bold text-[#4A433D] transition hover:bg-[#F5F0EA] disabled:opacity-50"
                      >
                        <X size={18} /> Pass
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => decide('save')}
                        className="flex items-center justify-center gap-2 rounded-xl bg-[#FEEFDE] py-3 text-sm font-bold text-[#E9560A] transition hover:bg-[#FDE3CA] disabled:opacity-50"
                      >
                        <Bookmark size={18} /> Save
                      </button>
                      <button
                        type="button"
                        disabled={busy || !canLike}
                        title={canLike ? undefined : 'Finish your profile to like people'}
                        onClick={() => decide('like')}
                        className="flex items-center justify-center gap-2 rounded-xl bg-[#F55D0B] py-3 text-sm font-bold text-white transition hover:bg-[#D94C07] disabled:opacity-50"
                      >
                        <Heart size={18} /> Like
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#78716C]">
                      <span className="pointer-fine:hidden">Swipe right to like, left to pass</span>
                      <span className="hidden pointer-fine:inline">Drag the card, or use ← → keys</span>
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
            </SwipeCard>
            {actionError && <Notice error={actionError} />}
          </div>

          {load.state === 'ready' && <UpNext people={load.people.slice(1)} />}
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

/** Side rail on wide screens: who is coming next, so the space beside the card is useful. */
function UpNext({ people }: { people: Person[] }) {
  const shown = people.slice(0, 6);
  return (
    <aside className="sticky top-6 hidden space-y-4 xl:block">
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#EFE4D6]">
        <h2 className="flex items-center justify-between text-sm font-extrabold text-[#111111]">
          Up next
          <span className="rounded-full bg-[#FEEFDE] px-2 py-0.5 text-xs font-bold text-[#E9560A]">
            {people.length}
          </span>
        </h2>
        {shown.length === 0 ? (
          <p className="mt-3 text-sm text-[#78716C]">This is the last person for now.</p>
        ) : (
          <ul className="mt-3 space-y-1">
            {shown.map((p) => (
              <li key={p.userId} className="flex items-center gap-3 rounded-xl px-2 py-2">
                <PersonAvatar person={p} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#111111]">
                    {p.name}
                    {p.age ? <span className="font-medium text-[#4A433D]">, {p.age}</span> : null}
                  </p>
                  <p className="truncate text-xs text-[#78716C]">{p.city}</p>
                </div>
                {p.score !== null && <span className="shrink-0 text-xs font-extrabold text-[#E9560A]">{p.score}%</span>}
              </li>
            ))}
          </ul>
        )}
        {people.length > shown.length && (
          <p className="mt-2 px-2 text-xs text-[#78716C]">+{people.length - shown.length} more after them</p>
        )}
      </section>

      <section className="space-y-2 rounded-2xl bg-[#FEF3E6] p-4 text-xs text-[#4A433D] ring-1 ring-[#F6D9B8] pointer-coarse:hidden">
        <p className="text-sm font-extrabold text-[#111111]">Quick keys</p>
        <p className="flex justify-between">
          <span>Like</span>
          <kbd className="font-bold">→</kbd>
        </p>
        <p className="flex justify-between">
          <span>Pass</span>
          <kbd className="font-bold">←</kbd>
        </p>
        <p className="flex justify-between">
          <span>Save for later</span>
          <kbd className="font-bold">↓</kbd>
        </p>
      </section>
    </aside>
  );
}
