'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { setMyGender } from '@/actions/settings';
import type { Gender } from '@/types/roomider';

/** Shown when we don't know the user's gender yet (needed for same-gender matching). */
export default function GenderPicker({ hasProfile, onSaved }: { hasProfile: boolean; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const choose = async (g: Gender) => {
    setBusy(true);
    setError('');
    const res = await setMyGender(g);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onSaved();
  };

  return (
    <div className="grid place-items-center rounded-2xl bg-[#FEF9F4] px-6 py-12 text-center ring-1 ring-[#F3E8DC]">
      <div className="grid h-14 w-14 place-items-center rounded-full bg-[#FEEFDE] text-[#E9560A]">
        <Users size={24} />
      </div>
      <h2 className="mt-4 text-lg font-extrabold text-[#111111]">Who should you be matched with?</h2>
      <p className="mt-1 max-w-sm text-sm text-[#4A433D]">
        Roomider matches men with men and women with women. Tell us which applies to you to start discovering.
      </p>

      {hasProfile ? (
        <div className="mt-5 grid w-full max-w-xs grid-cols-2 gap-3">
          {([
            ['male', 'I am male'],
            ['female', 'I am female'],
          ] as [Gender, string][]).map(([value, label]) => (
            <button
              key={value}
              type="button"
              disabled={busy}
              onClick={() => choose(value)}
              className="rounded-xl bg-[#F55D0B] py-3 text-sm font-bold text-white transition hover:bg-[#D94C07] disabled:opacity-50"
            >
              {label}
            </button>
          ))}
        </div>
      ) : (
        <Link
          href="/profile"
          className="mt-5 rounded-lg bg-[#F55D0B] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#D94C07]"
        >
          Complete your profile
        </Link>
      )}
      {error && <p className="mt-3 text-sm font-semibold text-rose-700">{error}</p>}
      <p className="mt-4 text-xs text-[#78716C]">You can change this later in Settings.</p>
    </div>
  );
}
