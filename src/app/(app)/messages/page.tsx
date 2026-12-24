import type { Metadata } from 'next';
import MessagesView from '@/components/social/MessagesView';
import { requireUser } from '@/lib/supabase/session';

export const metadata: Metadata = { title: 'Messages · Roomider' };

export default async function MessagesPage() {
  await requireUser('/messages');
  return <MessagesView />;
}
