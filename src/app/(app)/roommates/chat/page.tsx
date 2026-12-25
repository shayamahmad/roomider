import type { Metadata } from 'next';
import RoommateChatView from '@/components/roommates/RoommateChatView';
import { requireUser } from '@/lib/supabase/session';

export const metadata: Metadata = { title: 'Roommate chats · Roomider' };

export default async function RoommateChatsPage() {
  await requireUser('/roommates/chat');
  return <RoommateChatView />;
}
