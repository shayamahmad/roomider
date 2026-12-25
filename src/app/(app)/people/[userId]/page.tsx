import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getPerson } from '@/actions/discover';
import Notice from '@/components/social/Notice';
import PersonActions from '@/components/social/PersonActions';
import PersonCard from '@/components/social/PersonCard';
import { requireUser } from '@/lib/supabase/session';

export const metadata: Metadata = { title: 'Profile · Roomider' };

export default async function PersonPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  await requireUser(`/people/${userId}`);
  const res = await getPerson(userId);

  return (
    <main className="space-y-4 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/matches" className="inline-flex items-center gap-1 text-sm font-semibold text-[#E9560A]">
          <ArrowLeft size={14} /> My Matches
        </Link>
      </div>
      <div className="mx-auto max-w-6xl">
        {res.ok ? (
          <PersonCard
            person={res.person}
            wide
            footer={
              <PersonActions
                userId={res.person.userId}
                name={res.person.name.split(' ')[0] ?? res.person.name}
                isMe={res.isMe}
                initialMatchId={res.matchId}
                initialAction={res.myAction}
              />
            }
          />
        ) : (
          <Notice error={res.error} needsSetup={res.needsSetup} />
        )}
      </div>
    </main>
  );
}
