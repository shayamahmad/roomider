'use client';

import { Award, CheckCircle2, Circle, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/primitives';
import { useRoomider } from '@/context/RoomiderContext';
import { trustItems } from '@/lib/trust';
import type { TrustStatus } from '@/types/trust';

export default function TrustSummary({
  trust,
  onFix,
}: {
  trust: TrustStatus | null;
  onFix: () => void;
}) {
  const { countryConfig } = useRoomider();
  const items = trustItems(trust, countryConfig.verificationLabels);

  // "Profile details" counts as done because this screen only shows after the profile is saved.
  const total = items.length + 1;
  const done = items.filter((i) => i.done).length + 1;
  const pct = Math.round((done / total) * 100);
  const complete = done === total;

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-700" />
          <h2
            className="text-lg font-extrabold text-[#171412]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Verified Trust Badges
          </h2>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
            complete ? 'bg-emerald-100 text-emerald-800' : 'bg-[#FFF1EB] text-[#C83E25]'
          }`}
        >
          {pct}% complete
        </span>
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#EFE8DC]">
        <div
          className={`h-full rounded-full transition-all ${complete ? 'bg-emerald-600' : 'bg-[#E85D3F]'}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {complete && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
          <Award className="h-4 w-4 text-emerald-700" />
          Your profile is complete. You will get more replies from verified flatmates.
        </div>
      )}

      <div className="mt-3 space-y-2">
        {items.map((item) =>
          item.done ? (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-bold text-emerald-900"
            >
              <div className="min-w-0">
                <div>{item.label}</div>
                {item.detail && (
                  <div className="truncate text-[11px] font-semibold text-emerald-800/80">{item.detail}</div>
                )}
              </div>
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            </div>
          ) : (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#DDD4C7] bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-bold text-[#6B6257]"
            >
              <span>{item.label}</span>
              <button
                type="button"
                onClick={onFix}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#E85D3F] ring-1 ring-[#EAE2D6] hover:bg-[#FFF1EB]"
              >
                <Circle className="h-3 w-3" />
                Add
              </button>
            </div>
          )
        )}
      </div>
    </Card>
  );
}
