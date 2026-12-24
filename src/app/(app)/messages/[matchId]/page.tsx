import type { Metadata } from 'next';
import MessagesView from '@/components/social/MessagesView';
import { requireUser } from '@/lib/supabase/session';

export const metadata: Metadata = { title: 'Messages · Roomider' };

export default async function ChatPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  await requireUser(`/messages/${matchId}`);
  return <MessagesView matchId={matchId} />;
}
