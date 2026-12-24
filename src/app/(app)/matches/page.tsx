import type { Metadata } from 'next';
import MatchesView from '@/components/social/MatchesView';
import { requireUser } from '@/lib/supabase/session';

export const metadata: Metadata = { title: 'My Matches · Roomider' };

export default async function MatchesPage() {
  await requireUser('/matches');
  return <MatchesView />;
}
