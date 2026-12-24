import { redirect } from 'next/navigation';
import LandingPage from '@/components/marketing/LandingPage';
import { getCurrentUser } from '@/lib/supabase/session';

// Public landing page. Signed-in members go straight to their dashboard.
export default async function HomePage() {
  if (await getCurrentUser()) redirect('/dashboard');
  return <LandingPage />;
}
