'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type Props = {
  mode: 'sign-in' | 'sign-up';
  /** where to go after login */
  next: string;
  initialError?: string;
};

const inputCls =
  'w-full rounded-xl border border-[#DDD4C7] bg-white px-3.5 py-2.5 text-sm font-medium text-[#171412] placeholder:text-[#9A9082] focus:border-[#171412] focus:outline-none';

export default function AuthForm({ mode, next, initialError = '' }: Props) {
  const isSignUp = mode === 'sign-up';
  const supabase = useMemo(() => createClient(), []);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [info, setInfo] = useState('');

  const callbackUrl = () =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  const signInWithGoogle = async () => {
    setError('');
    setGoogleBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl() },
    });
    if (error) {
      setError(error.message);
      setGoogleBusy(false);
    }
    // on success the browser leaves for Google, so there is nothing else to do here
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (isSignUp && !fullName.trim()) return setError('Please enter your name.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');

    setBusy(true);
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim() }, emailRedirectTo: callbackUrl() },
        });
        if (error) throw error;

        if (data.session) {
          window.location.assign(next); // email confirmation is off: logged in right away
          return;
        }
        if (data.user && data.user.identities?.length === 0) {
          setError('An account with this email already exists. Please sign in instead.');
          return;
        }
        setInfo('Check your email and click the confirmation link to finish signing up.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        window.location.assign(next); // full load so the server sees the new login
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-3xl border border-[#EAE2D6] bg-white p-7 shadow-sm sm:p-8">
      <h1
        className="text-2xl font-extrabold tracking-tight text-[#171412]"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {isSignUp ? 'Create your account' : 'Welcome back'}
      </h1>
      <p className="mt-1 text-sm text-[#6B6257]">
        {isSignUp
          ? 'Find compatible flatmates before you sign a lease.'
          : 'Sign in to see your matches and profile.'}
      </p>

      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={googleBusy || busy}
        className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#DDD4C7] bg-white px-4 py-2.5 text-sm font-bold text-[#171412] transition hover:bg-[#FAF8F5] disabled:opacity-60"
      >
        {googleBusy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
        )}
        Continue with Google
      </button>

      <div className="my-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-wide text-[#9A9082]">
        <span className="h-px flex-1 bg-[#EAE2D6]" />
        or
        <span className="h-px flex-1 bg-[#EAE2D6]" />
      </div>

      <form onSubmit={onSubmit} className="space-y-3.5">
        {isSignUp && (
          <div>
            <label htmlFor="fullName" className="mb-1 block text-xs font-bold text-[#4A423A]">
              Full name
            </label>
            <input
              id="fullName"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Morgan"
              className={inputCls}
              required
            />
          </div>
        )}

        <div>
          <label htmlFor="email" className="mb-1 block text-xs font-bold text-[#4A423A]">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={inputCls}
            required
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1 block text-xs font-bold text-[#4A423A]">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className={inputCls}
            required
          />
        </div>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900">
            {error}
          </p>
        )}
        {info && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
            {info}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || googleBusy}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#171412] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#E85D3F] disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSignUp ? 'Create account' : 'Sign in'}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[#6B6257]">
        {isSignUp ? 'Already have an account? ' : 'New to Roomider? '}
        <Link
          href={`${isSignUp ? '/sign-in' : '/sign-up'}?next=${encodeURIComponent(next)}`}
          className="font-bold text-[#E85D3F] hover:underline"
        >
          {isSignUp ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </div>
  );
}
