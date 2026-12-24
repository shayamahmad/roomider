'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Heart, Info, Loader2, MessageSquare, X } from 'lucide-react';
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

const ICONS = { match: Heart, message: MessageSquare, like: Heart, system: Info } as const;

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
        () => void load()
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
    <main className="space-y-6 p-6">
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
        <ul className="divide-y divide-[#F3E8DC] overflow-hidden rounded-2xl bg-[#FEF9F4] ring-1 ring-[#F3E8DC]">
          {items.map((n) => {
            const Icon = ICONS[n.type] ?? Info;
            return (
              <li key={n.id} className={cn('group flex items-start gap-3 px-4 py-3', !n.readAt && 'bg-white')}>
                <button type="button" onClick={() => open(n)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                  <span
                    className={cn(
                      'grid h-9 w-9 shrink-0 place-items-center rounded-full',
                      n.type === 'message' ? 'bg-indigo-50 text-indigo-600' : 'bg-[#FEEFDE] text-[#E9560A]'
                    )}
                  >
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-sm text-[#111111]', !n.readAt ? 'font-extrabold' : 'font-semibold')}>
                      {n.title}
                    </span>
                    {n.body && <span className="block truncate text-sm text-[#4A433D]">{n.body}</span>}
                    <span className="text-xs text-[#78716C]">{shortTime(n.createdAt)}</span>
                  </span>
                  {!n.readAt && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#E9560A]" aria-label="Unread" />}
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
      )}
    </main>
  );
}
