import type { Metadata, Viewport } from 'next';
import type { User } from '@supabase/supabase-js';
import './globals.css';

import { RoomiderProvider } from '@/context/RoomiderContext';
import { AppHeader } from '@/components/layout/AppHeader';
import { AuthProvider } from '@/components/auth/AuthProvider';
import StaleVersionReload from '@/components/layout/StaleVersionReload';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Roomider — Tinder Meets Hinge for Compatible Flatmates Worldwide',
  description:
    'Country-aware flatmate compatibility platform. Match on lifestyle, verify identities, and find compatible flatmates.',
};

// Fit the real screen of whatever device opens the app, including notched phones (viewport-fit=cover).
// Pinch-zoom stays allowed for accessibility.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FAF8F5',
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
        <StaleVersionReload />
        <AuthProvider initialUser={user}>
          <RoomiderProvider>
            <AppHeader />
            {children}
          </RoomiderProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
