'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bookmark, Heart, MessageSquare } from 'lucide-react';
import { getMatches, getSaved } from '@/actions/matches';
import PersonAvatar from '@/components/social/PersonAvatar';
import { shortTime } from '@/lib/time';
import { cn } from '@/lib/utils';
import type { MatchItem } from '@/types/social';

/** Dashboard side column: quick counts and the latest conversations. */
export default function DashboardSide() {
  const [matches, setMatches] = useState<MatchItem[] | null>(null);
  const [savedCount, setSavedCount] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const [m, s] = await Promise.all([getMatches(), getSaved()]);
      setMatches(m.ok ? m.matches : []);
      setSavedCount(s.ok ? s.people.length : 0);
    })();
  }, []);

  const unread = matches?.reduce((n, m) => n + m.unread, 0) ?? null;
  const stats = [
    { label: 'Matches', value: matches?.length ?? null, icon: Heart, href: '/matches' },
    { label: 'Unread', value: unread, icon: MessageSquare, href: '/messages' },
    { label: 'Saved', value: savedCount, icon: Bookmark, href: '/matches' },
  ];
  const recent = (matches ?? []).slice(0, 5);

  return (
    <aside className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        {stats.map(({ label, value, icon: Icon, href }) => (
          <Link
            key={label}
            href={href}
            className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#EFE4D6] transition hover:ring-[#F6C9A0]"
          >
            <Icon size={16} className="text-[#E9560A]" />
            <p className="mt-2 text-2xl font-extrabold text-[#111111]">{value ?? '–'}</p>
            <p className="text-xs font-semibold text-[#78716C]">{label}</p>
          </Link>
        ))}
      </div>

      <section className="rounded-2xl bg-[#FEF9F4] p-5 ring-1 ring-[#F3E8DC]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#111111]">Recent conversations</h2>
          <Link href="/messages" className="inline-flex items-center gap-1 text-xs font-semibold text-[#E9560A]">
            All <ArrowRight size={12} />
          </Link>
        </div>
        {matches === null ? (
          <p className="text-sm text-[#78716C]">Loading…</p>
        ) : recent.length === 0 ? (
          <p className="text-sm text-[#4A433D]">
            No matches yet. Like people on{' '}
            <Link href="/discover" className="font-semibold text-[#E9560A]">
              Discover
            </Link>{' '}
            — when they like you back, you can chat here.
          </p>
        ) : (
          <ul className="-mx-2 space-y-1">
            {recent.map((m) => (
              <li key={m.matchId}>
                <Link
                  href={`/messages/${m.matchId}`}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white"
                >
                  <PersonAvatar person={m.person} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p
                        className={cn('truncate text-sm text-[#111111]', m.unread ? 'font-extrabold' : 'font-semibold')}
                      >
                        {m.person.name}
                      </p>
                      <span className="shrink-0 text-[11px] text-[#78716C]">
                        {shortTime(m.lastMessage?.createdAt ?? m.matchedAt)}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[#78716C]">
                      {m.lastMessage
                        ? `${m.lastMessage.fromMe ? 'You: ' : ''}${m.lastMessage.body}`
                        : 'New match — say hi!'}
                    </p>
                  </div>
                  {m.unread > 0 && (
                    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#E9560A] px-1 text-[11px] font-bold text-white">
                      {m.unread}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
