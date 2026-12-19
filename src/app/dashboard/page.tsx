import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { auth } from '@clerk/nextjs/server';
import Sidebar from '@/components/dashboard/Sidebar';
import Greeting from '@/components/dashboard/Greeting';
import MatchCard from '@/components/dashboard/MatchCard';
import { dashboardMatches } from '@/lib/dashboard/matches';

export default async function DashboardPage() {
  // Sends signed-out visitors to sign-in; signed-in users continue.
  // await auth.protect();

  return (
    <div className="flex min-h-[calc(100vh-73px)] bg-[#FDF8F2]">
      <Sidebar />
      <main className="min-w-0 flex-1 space-y-6 p-6">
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
    </div>
  );
}
