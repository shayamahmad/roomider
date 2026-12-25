'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Heart, Info, KeyRound, Loader2, MessageSquare, PhoneMissed, X } from 'lucide-react';
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/actions/notifications';
import { useAuth } from '@/components/auth/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { shortTime } from '@/lib/time';
import { cn } from '@/lib/utils';
import type { NotificationItem } from '@/types/social';
import Notice, { EmptyState, PageTitle } from './Notice';

const ICONS = {
  match: Heart,
  message: MessageSquare,
  like: Heart,
  system: Info,
  call: PhoneMissed,
  roommate: KeyRound,
} as const;

export default function NotificationsView() {
  const router = useRouter();
  const { user } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [err, setErr] = useState<{ error: string; needsSetup?: boolean } | null>(null);

  const load = useCallback(async () => {
    const res = await getNotifications();
    if (res.ok) {
      setItems(res.items);
      setErr(null);
    } else setErr(res);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Live: new or updated notifications appear without reloading.
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        () => void load(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, user, load]);

  const open = async (n: NotificationItem) => {
    if (!n.readAt) {
      setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)) ?? null);
      await markNotificationRead(n.id);
    }
    if (n.link) router.push(n.link);
  };

  const readAll = async () => {
    const now = new Date().toISOString();
    setItems((list) => list?.map((x) => ({ ...x, readAt: x.readAt ?? now })) ?? null);
    const res = await markAllNotificationsRead();
    if (!res.ok) setErr(res);
  };

  const remove = async (id: string) => {
    setItems((list) => list?.filter((x) => x.id !== id) ?? null);
    const res = await deleteNotification(id);
    if (!res.ok) setErr(res);
  };

  const unread = items?.filter((n) => !n.readAt).length ?? 0;

  return (
    <main className="mx-auto max-w-[96rem] space-y-6 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Notifications" subtitle={unread ? `${unread} unread` : 'You are all caught up.'}>
        {unread > 0 && (
          <button
            type="button"
            onClick={readAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2D9CE] bg-white px-3 py-2 text-sm font-semibold text-[#111111] hover:bg-[#FDF8F2]"
          >
            <CheckCheck size={15} /> Mark all as read
          </button>
        )}
      </PageTitle>

      {err && <Notice error={err.error} needsSetup={err.needsSetup} />}

      {!err && items === null && (
        <p className="flex items-center gap-2 text-sm font-semibold text-[#4A433D]">
          <Loader2 size={16} className="animate-spin" /> Loading…
        </p>
      )}

      {items?.length === 0 && (
        <EmptyState
          icon={<Bell size={24} />}
          title="No notifications yet"
          body="You'll hear from us here when you get a match or a new message."
          action={{ href: '/discover', label: 'Discover people' }}
        />
      )}

      {items && items.length > 0 && (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <ul className="divide-y divide-[#F3E8DC] overflow-hidden rounded-2xl bg-[#FEF9F4] ring-1 ring-[#F3E8DC]">
            {items.map((n) => {
              const Icon = ICONS[n.type] ?? Info;
              return (
                <li key={n.id} className={cn('group flex items-start gap-3 px-4 py-3', !n.readAt && 'bg-white')}>
                  <button
                    type="button"
                    onClick={() => open(n)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <span
                      className={cn(
                        'grid h-9 w-9 shrink-0 place-items-center rounded-full',
                        n.type === 'message' ? 'bg-indigo-50 text-indigo-600' : 'bg-[#FEEFDE] text-[#E9560A]',
                      )}
                    >
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn('block text-sm text-[#111111]', !n.readAt ? 'font-extrabold' : 'font-semibold')}
                      >
                        {n.title}
                      </span>
                      {n.body && <span className="block truncate text-sm text-[#4A433D]">{n.body}</span>}
                      <span className="text-xs text-[#78716C]">{shortTime(n.createdAt)}</span>
                    </span>
                    {!n.readAt && (
                      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#E9560A]" aria-label="Unread" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(n.id)}
                    aria-label="Delete notification"
                    className="rounded-md p-1 text-[#A8A29E] opacity-100 hover:bg-[#F5F0EA] hover:text-[#111111] md:opacity-0 md:group-hover:opacity-100"
                  >
                    <X size={15} />
                  </button>
                </li>
              );
            })}
          </ul>
          <Summary items={items} />
        </div>
      )}
    </main>
  );
}

/** Side column on wide screens: what the list contains, with shortcuts. */
function Summary({ items }: { items: NotificationItem[] }) {
  const count = (type: NotificationItem['type']) => items.filter((n) => n.type === type && !n.readAt).length;
  const rows = [
    { label: 'New matches', value: count('match'), icon: Heart, href: '/matches' },
    { label: 'Unread messages', value: count('message'), icon: MessageSquare, href: '/messages' },
    { label: 'New likes', value: count('like'), icon: Heart, href: '/discover' },
    { label: 'Missed calls', value: count('call'), icon: PhoneMissed, href: '/messages' },
  ];
  return (
    <aside className="sticky top-6 hidden space-y-4 xl:block">
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#EFE4D6]">
        <h2 className="text-sm font-extrabold text-[#111111]">Unread by type</h2>
        <ul className="mt-3 space-y-1">
          {rows.map(({ label, value, icon: Icon, href }) => (
            <li key={label}>
              <Link
                href={href}
                className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm transition hover:bg-[#FDF8F2]"
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#FEEFDE] text-[#E9560A]">
                  <Icon size={15} />
                </span>
                <span className="flex-1 font-semibold text-[#4A433D]">{label}</span>
                <span className="font-extrabold text-[#111111]">{value}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <p className="rounded-2xl bg-[#FEF3E6] p-4 text-xs leading-relaxed text-[#4A433D] ring-1 ring-[#F6D9B8]">
        Tip: hover a notification and press <strong>×</strong> to remove it. Opening one marks it as read.
      </p>
    </aside>
  );
}
