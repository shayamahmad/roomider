'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Heart, Home, MessageSquare, Search } from 'lucide-react';
import type { NavCounts } from '@/types/social';
import { cn } from '@/lib/utils';

type Tab = { href: string; label: string; icon: typeof Home; count?: keyof NavCounts };

// Profile and Settings live in the account menu (top right), so five tabs are enough here.
const TABS: Tab[] = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/discover', label: 'Discover', icon: Search },
  { href: '/matches', label: 'Matches', icon: Heart },
  { href: '/messages', label: 'Chats', icon: MessageSquare, count: 'unreadMessages' },
  { href: '/notifications', label: 'Alerts', icon: Bell, count: 'unreadNotifications' },
];

// Phone-only tab bar. It sits above the home indicator on notched phones (safe-area padding).
export function MobileBottomNav({ counts }: { counts: NavCounts }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[#EAE2D6] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {TABS.map(({ href, label, icon: Icon, count }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          const badge = count ? counts[count] : 0;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors active:scale-95',
                active ? 'text-[#E9560A]' : 'text-[#6B6257]',
              )}
            >
              <span className="relative">
                <Icon size={22} strokeWidth={active ? 2.5 : 2} />
                {badge ? (
                  <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#EF2B2B] px-1 text-[9px] font-bold text-white">
                    {badge > 99 ? '99+' : badge}
                  </span>
                ) : null}
              </span>
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
