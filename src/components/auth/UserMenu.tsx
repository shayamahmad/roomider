'use client';
/* eslint-disable @next/next/no-img-element */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
import { createClient } from '@/lib/supabase/client';
import { useAuth } from './AuthProvider';

/** Reads the photo the user uploaded in their profile (profiles.avatar_url). */
async function loadProfileAvatar(userId: string): Promise<string | null> {
  const supabase = createClient();
  let res = await supabase.from('profiles').select('avatar_url').eq('user_id', userId).maybeSingle();
  if (res.error) {
    // older tables used this column name
    res = await supabase.from('profiles').select('avatar_url').eq('clerk_user_id', userId).maybeSingle();
  }
  return res.data?.avatar_url ?? null;
}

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
  const pathname = usePathname();
  const [profileAvatar, setProfileAvatar] = useState<string | null>(null);
  const [imgBroken, setImgBroken] = useState(false);

  // Load the saved profile photo, and again whenever the user moves to another page.
  useEffect(() => {
    if (!user) {
      setProfileAvatar(null);
      return;
    }
    let cancelled = false;
    loadProfileAvatar(user.id).then((url) => {
      if (!cancelled && url) setProfileAvatar(url);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // The profile page announces a new photo right after an upload, so no refresh is needed.
  useEffect(() => {
    const onAvatar = (e: Event) => {
      const url = (e as CustomEvent<string | null>).detail;
      setProfileAvatar(url ?? null);
    };
    window.addEventListener('roomider:avatar', onAvatar);
    return () => window.removeEventListener('roomider:avatar', onAvatar);
  }, []);

  // Photo priority: the one uploaded in the profile, then the Google photo, then initials.
  const photo = imgBroken ? null : profileAvatar ?? avatarUrl;
  useEffect(() => setImgBroken(false), [profileAvatar, avatarUrl]);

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
        {photo ? (
          <img
            src={photo}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgBroken(true)}
            className="h-full w-full object-cover"
          />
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