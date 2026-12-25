import DashboardSide from '@/components/dashboard/DashboardSide';
import Greeting from '@/components/dashboard/Greeting';
import Suggestions from '@/components/dashboard/Suggestions';
import { requireUser } from '@/lib/supabase/session';

export default async function DashboardPage() {
  // Visitors who are not logged in are sent to /sign-in and come back here afterwards.
  await requireUser('/dashboard');

  return (
    <main className="mx-auto max-w-[96rem] space-y-6 p-4 sm:p-6 lg:p-8">
      <Greeting />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Suggestions />
        <DashboardSide />
      </div>
    </main>
  );
}
