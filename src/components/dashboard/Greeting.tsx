'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/auth/AuthProvider';
import { ArrowRight } from 'lucide-react';
import { getGreeting } from '@/lib/greeting';

export default function Greeting() {
  const { firstName: authFirstName } = useAuth();
  // Computed in the browser so it follows the visitor's local time.
  const [greeting, setGreeting] = useState('Hello');

  useEffect(() => {
    const update = () => setGreeting(getGreeting(new Date().getHours()));
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, []);

  const firstName = authFirstName || 'there';

  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#FEE8D0] via-[#FDE3C7] to-[#FDDDB9] px-8 py-8 ring-1 ring-[#F6D9B8]">
      <div className="relative z-10 max-w-md">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
          {`${greeting}, ${firstName}!`} <span aria-hidden>👋</span>
        </h1>
        <p className="mt-1 text-sm font-medium text-[#4A433D]">Find your ideal roommate today.</p>
        <Link
          href="/discover"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#F55D0B] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#D94C07]"
        >
          Explore Matches <ArrowRight size={16} />
        </Link>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/hero.png"
        alt=""
        onError={(e) => (e.currentTarget.style.display = 'none')}
        className="pointer-events-none absolute bottom-0 right-0 hidden h-full object-contain object-right-bottom md:block"
      />
    </section>
  );
}
