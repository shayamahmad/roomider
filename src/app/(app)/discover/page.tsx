import type { Metadata } from 'next';
import DiscoverDeck from '@/components/social/DiscoverDeck';
import { requireUser } from '@/lib/supabase/session';

export const metadata: Metadata = { title: 'Discover · Roomider' };

export default async function DiscoverPage() {
  await requireUser('/discover');
  return <DiscoverDeck />;
}
