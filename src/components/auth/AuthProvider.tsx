'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { avatarOf, displayNameOf, firstNameOf } from '@/lib/auth/user';

type AuthValue = {
  user: User | null;
  /** always false: the server tells us who is logged in before the page is shown */
  loading: boolean;
  displayName: string;
  firstName: string;
  avatarUrl: string | null;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({
  initialUser,
  children,
}: {
  initialUser: User | null;
  children: React.ReactNode;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<User | null>(initialUser);
  const [signingOut, setSigningOut] = useState(false);
  const signingOutRef = useRef(false);
  const hadUserRef = useRef(!!initialUser);

  // Follow sign-in / sign-out / token refresh in this browser.
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // While we sign out on purpose, keep the current screen as it is until the page
      // is replaced; otherwise pages briefly re-render as a logged-out visitor.
      if (signingOutRef.current) return;
      // Signed out somewhere else (another tab, or the session ended): leave too,
      // instead of showing a signed-in page with no user.
      if (event === 'SIGNED_OUT' && hadUserRef.current) {
        signingOutRef.current = true;
        setSigningOut(true);
        window.location.replace('/');
        return;
      }
      hadUserRef.current = !!session?.user;
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, [supabase]);

  const signOut = useCallback(async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
    } finally {
      // Full page load (not client navigation) so the server forgets the session too.
      // replace(): the Back button should not return to a signed-in page.
      window.location.replace('/');
    }
  }, [supabase]);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading: false,
      displayName: displayNameOf(user),
      firstName: firstNameOf(user),
      avatarUrl: avatarOf(user),
      signOut,
    }),
    [user, signOut]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {signingOut && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[100] grid place-items-center bg-[#FAF8F5]"
        >
          <p className="text-sm font-semibold text-[#4A433D]">Signing out…</p>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
