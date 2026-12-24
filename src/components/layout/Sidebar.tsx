'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, Heart, MessageSquare, Bell, User, Settings, Crown } from 'lucide-react';

const items = [
  { label: 'Home', href: '/dashboard', icon: Home },
  { label: 'Discover', href: '/discover', icon: Search },
  { label: 'My Matches', href: '/matches', icon: Heart },
  { label: 'Messages', href: '/messages', icon: MessageSquare, badge: 2 },
  { label: 'Notifications', href: '/notifications', icon: Bell, badge: 3 },
  { label: 'My Profile', href: '/profile', icon: User },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 flex-col bg-[#151413] p-4 text-[#D6D3D1] md:flex">
      <nav className="flex flex-col gap-1 pt-2">
        {items.map(({ label, href, icon: Icon, badge }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                active ? 'bg-[#E9560A] text-white' : 'hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon size={18} />
              <span className="flex-1">{label}</span>
              {badge ? (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#EF2B2B] px-1 text-[11px] font-bold text-white">
                  {badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto rounded-xl bg-[#262623] p-4">
        <Crown size={22} className="text-[#F5B524]" />
        <p className="mt-2 text-sm font-bold text-white">Upgrade to Pro</p>
        <p className="text-xs text-[#A8A29E]">Unlock premium features!</p>
      </div>
    </aside>
  );
}
