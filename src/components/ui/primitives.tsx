import React from 'react';
import { cn } from '@/lib/utils';

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-3xl border border-[#E6DED2] bg-white shadow-xs',
        className
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  variant = 'default',
  className,
  children,
}: {
  variant?: 'default' | 'emerald' | 'coral' | 'indigo' | 'amber';
  className?: string;
  children: React.ReactNode;
}) {
  const styles = {
    default: 'border-[#E5DDD0] bg-[#F6F1E9] text-[#4A423A]',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    coral: 'border-[#E85D3F]/30 bg-[#FFF3EE] text-[#C83E25]',
    indigo: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
