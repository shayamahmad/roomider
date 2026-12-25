'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2, Search } from 'lucide-react';
import { getDiscoverFeed, swipe } from '@/actions/discover';
import Notice, { EmptyState } from '@/components/social/Notice';
import type { Person } from '@/types/social';
import MatchCard from './MatchCard';

/** Dashboard: your six best new matches from Discover. */
export default function Suggestions() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [hasProfile, setHasProfile] = useState(true);
  const [needsGender, setNeedsGender] = useState(false);
  const [err, setErr] = useState<{ error: string; needsSetup?: boolean } | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await getDiscoverFeed('country');
      if (!res.ok) return setErr(res);
      setHasProfile(res.hasProfile);
      setNeedsGender(res.needsGender);
      setPeople(res.people.slice(0, 6));
    })();
  }, []);

  const shortlist = async (p: Person) => {
    setBusy(p.userId);
    const res = await swipe(p.userId, 'save');
    setBusy(null);
    if (!res.ok) return setErr(res);
    setSaved((s) => [...s, p.userId]);
  };

  return (
    <section className="rounded-2xl bg-[#FEF9F4] p-6 ring-1 ring-[#F3E8DC]">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-[#111111]">Top Matches For You</h2>
        <Link href="/discover" className="inline-flex items-center gap-1 text-sm font-semibold text-[#E9560A]">
          View All <ArrowRight size={14} />
        </Link>
      </div>

      {err && <Notice error={err.error} needsSetup={err.needsSetup} />}

      {!err && people === null && (
        <p className="flex items-center gap-2 text-sm font-semibold text-[#4A433D]">
          <Loader2 size={16} className="animate-spin" /> Finding your best matches…
        </p>
      )}

      {people?.length === 0 &&
        (needsGender && hasProfile ? (
          <EmptyState
            icon={<Search size={24} />}
            title="Choose who you're matched with"
            body="Roomider matches men with men and women with women. Pick yours on Discover to see your top matches."
            action={{ href: '/discover', label: 'Choose now' }}
          />
        ) : hasProfile ? (
          <EmptyState
            icon={<Search size={24} />}
            title="No new people right now"
            body="You've seen everyone in your country. Check Discover for people everywhere."
            action={{ href: '/discover', label: 'Open Discover' }}
          />
        ) : (
          <EmptyState
            icon={<Search size={24} />}
            title="Finish your profile"
            body="Answer a few lifestyle questions so we can score how well you'd live together."
            action={{ href: '/profile', label: 'Complete profile' }}
          />
        ))}

      {people && people.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
          {people.map((p) => (
            <MatchCard
              key={p.userId}
              person={p}
              saved={saved.includes(p.userId)}
              busy={busy === p.userId}
              onShortlist={() => shortlist(p)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
