'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, Heart, MessageSquare, Bell, User, Settings, Crown, KeyRound } from 'lucide-react';
import type { NavCounts } from '@/types/social';
import { cn } from '@/lib/utils';

type Item = { label: string; href: string; icon: typeof Home; count?: keyof NavCounts };

const items: Item[] = [
  { label: 'Home', href: '/dashboard', icon: Home },
  { label: 'Discover', href: '/discover', icon: Search },
  { label: 'My Matches', href: '/matches', icon: Heart },
  { label: 'Messages', href: '/messages', icon: MessageSquare, count: 'unreadMessages' },
  { label: 'Notifications', href: '/notifications', icon: Bell, count: 'unreadNotifications' },
  { label: 'Private Roommates', href: '/roommates', icon: KeyRound, count: 'pendingRoommates' },
  { label: 'My Profile', href: '/profile', icon: User },
  { label: 'Settings', href: '/settings', icon: Settings },
];

// Tablets get an icon rail; laptops and up get the full sidebar. Phones use MobileBottomNav instead.
export default function Sidebar({ counts }: { counts: NavCounts }) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-[var(--header-h)] hidden h-[calc(100dvh-var(--header-h))] w-20 shrink-0 flex-col overflow-y-auto bg-[#151413] p-3 text-[#D6D3D1] md:flex lg:w-60 lg:p-4">
      <nav className="flex flex-col gap-1 pt-2">
        {items.map(({ label, href, icon: Icon, count }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          const badge = count ? counts[count] : 0;
          return (
            <Link
              key={href}
              href={href}
              title={label}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex items-center justify-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold transition lg:justify-start lg:py-2.5',
                active ? 'bg-[#E9560A] text-white' : 'hover:bg-white/10 hover:text-white',
              )}
            >
              <Icon size={20} className="shrink-0 lg:size-[18px]" />
              <span className="hidden flex-1 lg:inline">{label}</span>
              {badge ? (
                <span className="absolute top-1 right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#EF2B2B] px-1 text-[11px] font-bold text-white lg:static">
                  {badge > 99 ? '99+' : badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto hidden rounded-xl bg-[#262623] p-4 lg:block">
        <Crown size={22} className="text-[#F5B524]" />
        <p className="mt-2 text-sm font-bold text-white">Upgrade to Pro</p>
        <p className="text-xs text-[#A8A29E]">Unlock premium features!</p>
      </div>
      <div
        className="mx-auto mt-auto grid h-11 w-11 place-items-center rounded-xl bg-[#262623] lg:hidden"
        title="Upgrade to Pro"
      >
        <Crown size={20} className="text-[#F5B524]" />
      </div>
    </aside>
  );
}
