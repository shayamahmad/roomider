import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getSupabaseConfig } from './config';

type CookieToSet = { name: string; value: string; options: CookieOptions };

// Keeps the login alive: refreshes the token and passes the new cookies along.
export async function updateSession(request: NextRequest) {
  const { url, key } = getSupabaseConfig();
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Do not run any code between createServerClient and this call.
  // getClaims() only exists in newer supabase-js versions, so fall back to getUser().
  const auth = supabase.auth as unknown as { getClaims?: () => Promise<unknown> };
  if (typeof auth.getClaims === 'function') {
    await auth.getClaims();
  } else {
    await supabase.auth.getUser();
  }

  return supabaseResponse;
}
