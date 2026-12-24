import Sidebar from '@/components/layout/Sidebar';

// Shell for every signed-in page: sidebar on the left, the page on the right.
// Each page still checks the login itself (requireUser) so it can return there after sign-in.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[calc(100vh-73px)] bg-[#FDF8F2]">
      <Sidebar />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
