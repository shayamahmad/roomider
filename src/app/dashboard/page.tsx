import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Greeting from '@/components/dashboard/Greeting';
import MatchCard from '@/components/dashboard/MatchCard';
import { dashboardMatches } from '@/lib/dashboard/matches';
import { requireUser } from '@/lib/supabase/session';

export default async function DashboardPage() {
  // Visitors who are not logged in are sent to /sign-in and come back here afterwards.
  await requireUser('/dashboard');

  return (
    <main className="space-y-6 p-6">
      <Greeting />

      <section className="rounded-2xl bg-[#FEF9F4] p-6 ring-1 ring-[#F3E8DC]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-[#111111]">Your Matches</h2>
          <Link href="/matches" className="inline-flex items-center gap-1 text-sm font-semibold text-[#E9560A]">
            View All <ArrowRight size={14} />
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {dashboardMatches.map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      </section>
    </main>
  );
}
