'use client';
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Heart,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Search,
  Settings,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from './AuthProvider';

const MENU = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/discover', label: 'Discover', icon: Search },
  { href: '/matches', label: 'My Matches', icon: Heart },
  { href: '/messages', label: 'Messages', icon: MessageSquare },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/roommates', label: 'Private Roommates', icon: KeyRound },
  { href: '/profile', label: 'My Profile', icon: UserIcon },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export default function UserMenu() {
  const { user, displayName, avatarUrl, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!user) return null;

  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('') || 'U';

  const itemCls =
    'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#171412] hover:bg-[#F3EDE3]';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#171412] text-xs font-bold text-white ring-2 ring-transparent transition hover:ring-[#E85D3F]"
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
        ) : (
          initials
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-[#EAE2D6] bg-white p-2 shadow-lg"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-bold text-[#171412]">{displayName}</p>
            <p className="truncate text-xs text-[#6B6257]">{user.email}</p>
          </div>
          <div className="my-1 h-px bg-[#EAE2D6]" />
          {MENU.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} role="menuitem" onClick={() => setOpen(false)} className={itemCls}>
              <Icon className="h-3.5 w-3.5" /> {label}
            </Link>
          ))}
          <div className="my-1 h-px bg-[#EAE2D6]" />
          <button type="button" role="menuitem" onClick={signOut} className={`${itemCls} text-[#C83E25]`}>
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
