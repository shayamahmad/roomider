import { redirect } from 'next/navigation';
import AuthForm from '@/components/auth/AuthForm';
import { safeNext } from '@/lib/auth-redirect';
import { getCurrentUser } from '@/lib/supabase/session';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const next = safeNext(sp.next);

  if (await getCurrentUser()) redirect(next);

  return (
    <main className="grid min-h-[calc(100vh-73px)] place-items-center px-4 py-10">
      <AuthForm
        mode="sign-in"
        next={next}
        initialError={sp.error ? 'Sign-in did not finish. Please try again.' : ''}
      />
    </main>
  );
}
