import type { Metadata } from 'next';
import NotificationsView from '@/components/social/NotificationsView';
import { requireUser } from '@/lib/supabase/session';

export const metadata: Metadata = { title: 'Notifications · Roomider' };

export default async function NotificationsPage() {
  await requireUser('/notifications');
  return <NotificationsView />;
}
