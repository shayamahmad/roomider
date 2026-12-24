'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bookmark, Heart, MessageSquare, Pencil, X } from 'lucide-react';
import { swipe } from '@/actions/discover';
import type { SwipeAction } from '@/types/social';

/** Buttons under someone's profile: message them if matched, otherwise like / save / pass. */
export default function PersonActions({
  userId,
  name,
  isMe,
  initialMatchId,
  initialAction,
}: {
  userId: string;
  name: string;
  isMe: boolean;
  initialMatchId: string | null;
  initialAction: SwipeAction | null;
}) {
  const [matchId, setMatchId] = useState(initialMatchId);
  const [action, setAction] = useState(initialAction);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (isMe) {
    return (
      <Link
        href="/profile"
        className="flex items-center justify-center gap-2 rounded-xl bg-[#F55D0B] py-3 text-sm font-bold text-white hover:bg-[#D94C07]"
      >
        <Pencil size={16} /> Edit my profile
      </Link>
    );
  }

  if (matchId) {
    return (
      <Link
        href={`/messages/${matchId}`}
        className="flex items-center justify-center gap-2 rounded-xl bg-[#F55D0B] py-3 text-sm font-bold text-white hover:bg-[#D94C07]"
      >
        <MessageSquare size={16} /> Message {name}
      </Link>
    );
  }

  const act = async (a: SwipeAction) => {
    setBusy(true);
    setError('');
    const res = await swipe(userId, a);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setAction(a);
    if (res.matched) setMatchId(res.matchId);
  };

  const label =
    action === 'like'
      ? `You liked ${name}. You'll match if they like you back.`
      : action === 'save'
        ? `${name} is in your saved list.`
        : action === 'pass'
          ? `You passed on ${name}.`
          : '';

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-3">
        <button
          type="button"
          disabled={busy || action === 'pass'}
          onClick={() => act('pass')}
          className="flex items-center justify-center gap-2 rounded-xl border border-[#E2D9CE] bg-white py-3 text-sm font-bold text-[#4A433D] hover:bg-[#F5F0EA] disabled:opacity-50"
        >
          <X size={18} /> Pass
        </button>
        <button
          type="button"
          disabled={busy || action === 'save'}
          onClick={() => act('save')}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#FEEFDE] py-3 text-sm font-bold text-[#E9560A] hover:bg-[#FDE3CA] disabled:opacity-50"
        >
          <Bookmark size={18} /> Save
        </button>
        <button
          type="button"
          disabled={busy || action === 'like'}
          onClick={() => act('like')}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#F55D0B] py-3 text-sm font-bold text-white hover:bg-[#D94C07] disabled:opacity-50"
        >
          <Heart size={18} /> Like
        </button>
      </div>
      {label && <p className="text-center text-xs font-semibold text-[#4A433D]">{label}</p>}
      {error && <p className="text-center text-xs font-semibold text-rose-700">{error}</p>}
    </div>
  );
}
