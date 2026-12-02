import type { Metadata } from 'next';
import './globals.css';
import { RoomiderProvider } from '@/context/RoomiderContext';
import { AppHeader } from '@/components/layout/AppHeader';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';

export const metadata: Metadata = {
  title: 'Roomider — Tinder Meets Hinge for Compatible Flatmates Worldwide',
  description:
    'Country-aware flatmate compatibility platform. Match on sleep, kitchen habits, credit/council tax/diet norms, verify identities, and generate a roommate charter before signing a lease.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAF8F5] font-sans text-[#171412] antialiased pb-20 md:pb-0">
        <RoomiderProvider>
          <AppHeader />
          <main>{children}</main>
          <MobileBottomNav />
        </RoomiderProvider>
      </body>
    </html>
  );
}
