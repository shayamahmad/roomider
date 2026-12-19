
import type { Metadata } from 'next';
// @ts-ignore Next.js resolves and processes global CSS imports.
import '../app/styles/globals.css';

import { ClerkProvider } from '@clerk/nextjs';
import { RoomiderProvider } from '@/context/RoomiderContext';
import { AppHeader } from '@/components/layout/AppHeader';

export const metadata: Metadata = {
  title: 'Roomider — Tinder Meets Hinge for Compatible Flatmates Worldwide',
  description:
    'Country-aware flatmate compatibility platform. Match on lifestyle, verify identities, and find compatible flatmates.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider
      signInForceRedirectUrl="/dashboard"
      signUpForceRedirectUrl="/dashboard"
    >
      <html lang="en">
        <body className="min-h-screen bg-[#FAF8F5] font-sans text-[#171412] antialiased">
          <RoomiderProvider>
            <AppHeader />
            <main>{children}</main>
          </RoomiderProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
