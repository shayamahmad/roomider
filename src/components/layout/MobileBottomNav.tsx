'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Compass,
  Globe2,
  MessageCircle,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { useRoomider } from '@/context/RoomiderContext';
import { cn } from '@/lib/utils';

const MOBILE_TABS = [
  { href: '/', label: 'Home', icon: Globe2 },
  { href: '/discover', label: 'Discover', icon: Compass },
  { href: '/onboarding', label: 'Profiler', icon: SlidersHorizontal },
  { href: '/matches', label: 'Matches', icon: MessageCircle },
  { href: '/profile', label: 'Profile', icon: UserCheck },
];

export const MobileBottomNav: React.FC = () => {
  const pathname = usePathname();
  const { matchedIds, candidates } = useRoomider();
  const localMatchesCount = matchedIds.filter((id) =>
    candidates.some((c) => c.id === id)
  ).length;

  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[#EAE2D6] bg-white/95 px-2 py-1.5 backdrop-blur-md md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
        {MOBILE_TABS.map((tab) => {
          const active = pathname === tab.href;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'relative flex flex-col items-center justify-center rounded-xl py-1.5 text-[10px] font-bold transition-colors',
                active ? 'text-[#E85D3F]' : 'text-[#6B6257]'
              )}
            >
              <Icon className="h-4.5 w-4.5" />
              <span className="mt-0.5">{tab.label}</span>
              {tab.href === '/matches' && localMatchesCount > 0 && (
                <span className="absolute top-1 right-3 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E85D3F] px-1 text-[9px] font-bold text-white">
                  {localMatchesCount}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
