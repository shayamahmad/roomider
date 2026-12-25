import Link from 'next/link';
import { AlertTriangle, Database } from 'lucide-react';

/** Error box. When the database tables are missing it explains how to create them. */
export default function Notice({ error, needsSetup }: { error: string; needsSetup?: boolean }) {
  if (needsSetup) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <p className="flex items-center gap-2 font-bold">
          <Database size={16} /> One-time database setup needed
        </p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            Open your Supabase project → <strong>SQL Editor</strong> → <strong>New query</strong>.
          </li>
          <li>
            Run each file in <code className="rounded bg-white px-1">supabase/migrations</code> that you haven&apos;t
            run yet, oldest first: paste it in and click <strong>Run</strong>.
            <ul className="mt-1 list-disc pl-5 text-xs">
              <li>20261224000000_social_features.sql</li>
              <li>20261225000000_same_gender_matching.sql</li>
            </ul>
          </li>
          <li>Reload this page.</li>
        </ol>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-900">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <span>{error}</span>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="grid place-items-center rounded-2xl bg-[#FEF9F4] px-6 py-14 text-center ring-1 ring-[#F3E8DC]">
      <div className="grid h-14 w-14 place-items-center rounded-full bg-[#FEEFDE] text-[#E9560A]">{icon}</div>
      <h2 className="mt-4 text-lg font-extrabold text-[#111111]">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-[#4A433D]">{body}</p>
      {action && (
        <Link
          href={action.href}
          className="mt-5 rounded-lg bg-[#F55D0B] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#D94C07]"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function PageTitle({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#4A433D]">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
