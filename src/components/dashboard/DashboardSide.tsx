'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bell, Bookmark, Heart, MessageSquare } from 'lucide-react';
import { getMatches, getSaved } from '@/actions/matches';
import PersonAvatar from '@/components/social/PersonAvatar';
import { shortTime } from '@/lib/time';
import { cn } from '@/lib/utils';
import type { MatchItem } from '@/types/social';

type Note = {
  id: string;
  kind: 'message' | 'match';
  at: string;
  href: string;
  title: string;
  text: string;
  unread: number;
  match: MatchItem;
};

/** Dashboard side column: quick counts and your latest notifications. */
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

  // Notifications = new messages you have not read + new matches nobody has messaged yet.
  const notes = useMemo<Note[]>(() => {
    const list: Note[] = [];
    for (const m of matches ?? []) {
      if (m.unread > 0 && m.lastMessage) {
        list.push({
          id: `msg-${m.matchId}`,
          kind: 'message',
          at: m.lastMessage.createdAt,
          href: `/messages/${m.matchId}`,
          title: m.person.name,
          text: m.unread > 1 ? `sent you ${m.unread} new messages` : `sent you a message: ${m.lastMessage.body}`,
          unread: m.unread,
          match: m,
        });
      } else if (!m.lastMessage) {
        list.push({
          id: `match-${m.matchId}`,
          kind: 'match',
          at: m.matchedAt,
          href: `/messages/${m.matchId}`,
          title: m.person.name,
          text: 'You matched. Say hi!',
          unread: 0,
          match: m,
        });
      }
    }
    return list.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  }, [matches]);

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
          <h2 className="flex items-center gap-2 text-base font-extrabold text-[#111111]">
            <Bell size={16} className="text-[#E9560A]" />
            Notifications
            {notes.length > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#E9560A] px-1 text-[11px] font-bold text-white">
                {notes.length}
              </span>
            )}
          </h2>
          <Link
            href="/notifications"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#E9560A]"
          >
            All <ArrowRight size={12} />
          </Link>
        </div>

        {matches === null ? (
          <p className="text-sm text-[#78716C]">Loading…</p>
        ) : notes.length === 0 ? (
          <p className="text-sm text-[#4A433D]">
            You're all caught up. New matches and messages will show up here. Like people on{' '}
            <Link href="/discover" className="font-semibold text-[#E9560A]">
              Discover
            </Link>{' '}
            to get started.
          </p>
        ) : (
          <ul className="-mx-2 space-y-1">
            {notes.map((n) => (
              <li key={n.id}>
                <Link
                  href={n.href}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white"
                >
                  <PersonAvatar person={n.match.person} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p
                        className={cn(
                          'truncate text-sm text-[#111111]',
                          n.unread ? 'font-extrabold' : 'font-semibold'
                        )}
                      >
                        {n.title}
                      </p>
                      <span className="shrink-0 text-[11px] text-[#78716C]">{shortTime(n.at)}</span>
                    </div>
                    <p className="flex items-center gap-1 truncate text-xs text-[#78716C]">
                      {n.kind === 'match' ? (
                        <Heart size={11} className="shrink-0 text-[#E9560A]" />
                      ) : (
                        <MessageSquare size={11} className="shrink-0 text-[#E9560A]" />
                      )}
                      <span className="truncate">{n.text}</span>
                    </p>
                  </div>
                  {n.unread > 0 && (
                    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#E9560A] px-1 text-[11px] font-bold text-white">
                      {n.unread}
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