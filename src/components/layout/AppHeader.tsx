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
import { COUNTRY_LIST } from '@/config/countries';
import { useRoomider } from '@/context/RoomiderContext';
import { cn } from '@/lib/utils';
import { CountryCode } from '@/types/roomider';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: Globe2 },
  { href: '/discover', label: 'Discover', icon: Compass },
  { href: '/onboarding', label: 'Profiler', icon: SlidersHorizontal },
  { href: '/matches', label: 'Matches', icon: MessageCircle },
  { href: '/profile', label: 'Profile', icon: UserCheck },
];

export const AppHeader: React.FC = () => {
  const pathname = usePathname();
  const { countryCode, setCountryCode, countryConfig, matchedIds, candidates } =
    useRoomider();

  const localMatchesCount = matchedIds.filter((id) =>
    candidates.some((c) => c.id === id)
  ).length;

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#EAE2D6] bg-[#FAF8F5]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="group flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#171412] text-white shadow-sm transition-transform group-hover:scale-105">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 10.5L12 3.5L21 10.5V19.5C21 20.3284 20.3284 21 19.5 21H4.5C3.67157 21 3 20.3284 3 19.5V10.5Z"
                stroke="#FAF8F5"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M12 16.5C12 16.5 8.5 14.35 8.5 11.95C8.5 10.8 9.4 9.9 10.5 9.9C11.15 9.9 11.73 10.22 12 10.72C12.27 10.22 12.85 9.9 13.5 9.9C14.6 9.9 15.5 10.8 15.5 11.95C15.5 14.35 12 16.5 12 16.5Z"
                fill="#E85D3F"
              />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span
                className="text-xl font-extrabold tracking-tight text-[#171412]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Roomider
              </span>
              <span className="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 sm:inline-flex">
                {countryConfig.currencyCode} · {countryConfig.defaultCity}
              </span>
            </div>
            <p className="hidden text-[11px] font-medium text-[#6B6257] sm:block">
              Compatibility before keys
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 rounded-full border border-[#EAE2D6] bg-white p-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                  active
                    ? 'bg-[#171412] text-white shadow-xs'
                    : 'text-[#524940] hover:bg-[#F3EDE3] hover:text-[#171412]'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.href === '/matches' && localMatchesCount > 0 && (
                  <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E85D3F] px-1 text-[10px] font-bold text-white">
                    {localMatchesCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Country Selector right in Navbar */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-[#DDD4C7] bg-white px-2.5 py-1.5 shadow-2xs">
            <Globe2 className="h-3.5 w-3.5 text-[#E85D3F]" />
            <select
              aria-label="Select Country"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value as CountryCode)}
              className="cursor-pointer bg-transparent text-xs font-bold text-[#171412] focus:outline-none"
            >
              {COUNTRY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.currencySymbol})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </header>
  );
};
