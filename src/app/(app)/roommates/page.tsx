import type { Metadata } from 'next';
import RoommatesView from '@/components/roommates/RoommatesView';
import { requireUser } from '@/lib/supabase/session';

export const metadata: Metadata = { title: 'Private roommates · Roomider' };

export default async function RoommatesPage() {
  await requireUser('/roommates');
  return <RoommatesView />;
}
