import Greeting from '@/components/dashboard/Greeting';
import Suggestions from '@/components/dashboard/Suggestions';
import { requireUser } from '@/lib/supabase/session';

export default async function DashboardPage() {
  // Visitors who are not logged in are sent to /sign-in and come back here afterwards.
  await requireUser('/dashboard');

  return (
    <main className="space-y-6 p-6">
      <Greeting />
      <Suggestions />
    </main>
  );
}
