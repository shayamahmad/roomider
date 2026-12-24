import type { Metadata } from 'next';
import SettingsView from '@/components/social/SettingsView';
import { requireUser } from '@/lib/supabase/session';

export const metadata: Metadata = { title: 'Settings · Roomider' };

export default async function SettingsPage() {
  await requireUser('/settings');
  return <SettingsView />;
}
