import AppShell from '@/components/layout/AppShell';

// Shell for every signed-in page: navigation that adapts to the device, the page beside or above it.
// Each page still checks the login itself (requireUser) so it can return there after sign-in.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
