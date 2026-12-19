'use client';

import React from 'react';
import Link from 'next/link';
import { Globe2 } from 'lucide-react';
import { SignInButton, SignUpButton, UserButton, useUser } from '@clerk/nextjs';
import { COUNTRY_LIST } from '@/config/countries';
import { useRoomider } from '@/context/RoomiderContext';
import { CountryCode } from '@/types/roomider';

export const AppHeader: React.FC = () => {
  const { countryCode, setCountryCode, countryConfig } = useRoomider();
  const { isLoaded, isSignedIn } = useUser();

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

        {/* Right side: country selector + auth buttons */}
        <div className="flex items-center gap-2 sm:gap-3">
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

          {!isLoaded ? null : isSignedIn ? (
            <UserButton />
          ) : (
            <>
              {/* Opens the Clerk sign-in page */}
              <SignInButton mode="redirect" forceRedirectUrl="/dashboard">
                <button className="rounded-full px-3.5 py-2 text-xs font-semibold text-[#524940] transition-colors hover:bg-[#F3EDE3] hover:text-[#171412]">
                  Sign in
                </button>
              </SignInButton>

              {/* Opens the Clerk sign-up page */}
              <SignUpButton mode="redirect" forceRedirectUrl="/dashboard">
                <button className="rounded-full bg-[#171412] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#E85D3F]">
                  Get started
                </button>
              </SignUpButton>
            </>
          )}
        </div>
      </div>
    </header>
  );
};