import { redirect } from 'next/navigation';
import AuthForm from '@/components/auth/AuthForm';
import { safeNext } from '@/lib/auth/redirect';
import { getCurrentUser } from '@/lib/supabase/session';

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);

  if (await getCurrentUser()) redirect(next);

  return (
    <main className="grid min-h-[calc(100dvh-var(--header-h))] place-items-center px-4 py-10">
      <AuthForm mode="sign-up" next={next} />
    </main>
  );
}
