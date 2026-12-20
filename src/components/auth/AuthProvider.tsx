'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { avatarOf, displayNameOf, firstNameOf } from '@/lib/auth-user';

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

  // Follow sign-in / sign-out / token refresh in this browser.
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, [supabase])
  
  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    window.location.assign('/'); // full reload so the server forgets the session too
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

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
