import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

// Next.js 15 uses middleware.ts. (On Next.js 16 rename this file to proxy.ts and the function to proxy.)
export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Skips static files, and the Supabase email hook (a server-to-server call with no login to refresh).
    '/((?!_next/static|_next/image|favicon.ico|api/auth/send-email|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
