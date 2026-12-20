import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from './server';

// Who is logged in? Checked with the Supabase Auth server. Cached per request.
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

// Use at the top of a protected page. Sends visitors to /sign-in and back again afterwards.
export async function requireUser(returnTo = '/dashboard') {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return user;
}
