'use client';

import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthProvider';
import Sidebar from '@/components/dashboard/Sidebar';

// Pages that should never show the sidebar.
const NO_SIDEBAR = ['/sign-in', '/sign-up', '/auth'];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();

  const showSidebar = !!user && !NO_SIDEBAR.some((p) => pathname.startsWith(p));

  if (!showSidebar) return <>{children}</>;

  return (
    <div className="flex min-h-[calc(100vh-73px)] bg-[#FDF8F2]">
      <Sidebar />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
