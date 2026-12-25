import type { Metadata } from 'next';
import RoommateChatView from '@/components/roommates/RoommateChatView';
import { requireUser } from '@/lib/supabase/session';

export const metadata: Metadata = { title: 'Roommate chat · Roomider' };

export default async function RoommateChatPage({ params }: { params: Promise<{ connectionId: string }> }) {
  const { connectionId } = await params;
  await requireUser(`/roommates/chat/${connectionId}`);
  return <RoommateChatView connectionId={connectionId} />;
}
