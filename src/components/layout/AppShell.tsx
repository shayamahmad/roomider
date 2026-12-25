'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { getNavCounts } from '@/actions/notifications';
import type { NavCounts } from '@/types/social';
import Sidebar from './Sidebar';
import { MobileBottomNav } from './MobileBottomNav';
import { cn } from '@/lib/utils';
import CallProvider from '@/components/calls/CallProvider';
import RoommateDelivery from '@/components/roommates/RoommateDelivery';

// Frame for every signed-in page, adapted to the device:
// - phones (< 768px): full-width page with a tab bar at the bottom, in thumb reach
// - tablets (768–1023px): slim icon-only sidebar
// - laptops and up (>= 1024px): full sidebar with labels
// --bottom-nav holds the tab bar's height, so full-height pages (Messages) can size themselves.
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [counts, setCounts] = useState<NavCounts>({ unreadMessages: 0, unreadNotifications: 0, pendingRoommates: 0 });

  const refreshCounts = useCallback(() => {
    getNavCounts()
      .then(setCounts)
      .catch(() => {});
  }, []);

  // Refresh unread badges on every page change and every 30 seconds.
  useEffect(() => {
    refreshCounts();
    const id = setInterval(refreshCounts, 30_000);
    return () => clearInterval(id);
  }, [pathname, refreshCounts]);

  // Inside an open chat the phone keyboard and the message box need the room, so the tab bar steps aside.
  const inChat = /^\/(messages|roommates\/chat)\/[^/]+/.test(pathname);

  return (
    <CallProvider>
      <div
        className={cn(
          'flex min-h-[calc(100dvh-var(--header-h))] bg-[#FDF8F2] md:[--bottom-nav:0px]',
          inChat ? '[--bottom-nav:0px]' : '[--bottom-nav:calc(4rem+env(safe-area-inset-bottom))]',
        )}
      >
        <RoommateDelivery onNew={refreshCounts} />
        <Sidebar counts={counts} />
        <div className="min-w-0 flex-1 pb-[var(--bottom-nav)]">{children}</div>
        {!inChat && <MobileBottomNav counts={counts} />}
      </div>
    </CallProvider>
  );
}
