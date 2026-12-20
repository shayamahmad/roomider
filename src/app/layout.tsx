import type { Metadata } from 'next';
import type { User } from '@supabase/supabase-js';
// @ts-ignore Next.js resolves and processes global CSS imports.
import '../app/styles/globals.css';

import { RoomiderProvider } from '@/context/RoomiderContext';
import { AppHeader } from '@/components/layout/AppHeader';
import AppShell from '@/components/AppShell';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Roomider — Tinder Meets Hinge for Compatible Flatmates Worldwide',
  description:
    'Country-aware flatmate compatibility platform. Match on lifestyle, verify identities, and find compatible flatmates.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let user: User | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data.user ?? null;
  } catch {
    user = null;
  }

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAF8F5] font-sans text-[#171412] antialiased">
        <AuthProvider initialUser={user}>
          <RoomiderProvider>
            <AppHeader />
            <main>
              <AppShell>{children}</AppShell>
            </main>
          </RoomiderProvider>
        </AuthProvider>
      </body>
    </html>
  );
}