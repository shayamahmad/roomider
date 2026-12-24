'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, KeyRound, Loader2, LogOut, User } from 'lucide-react';
import {
  changePassword,
  getSettings,
  setDiscoverable,
  updateDisplayName,
  type AccountSettings,
} from '@/actions/settings';
import { useAuth } from '@/components/auth/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import Notice, { PageTitle } from './Notice';

type Status = { kind: 'ok' | 'error'; text: string } | null;

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-[#FEF9F4] p-5 ring-1 ring-[#F3E8DC]">
      <h2 className="mb-4 flex items-center gap-2 text-base font-extrabold text-[#111111]">
        <span className="text-[#E9560A]">{icon}</span> {title}
      </h2>
      {children}
    </section>
  );
}

function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  return (
    <p className={`mt-2 text-sm font-semibold ${status.kind === 'ok' ? 'text-emerald-700' : 'text-rose-700'}`}>
      {status.text}
    </p>
  );
}

const input =
  'w-full rounded-lg border border-[#E2D9CE] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#E9560A]';
const primary =
  'rounded-lg bg-[#F55D0B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#D94C07] disabled:opacity-50';

export default function SettingsView() {
  const { signOut } = useAuth();
  const [settings, setSettings] = useState<AccountSettings | null>(null);
  const [err, setErr] = useState<{ error: string; needsSetup?: boolean } | null>(null);

  const [name, setName] = useState('');
  const [nameStatus, setNameStatus] = useState<Status>(null);
  const [savingName, setSavingName] = useState(false);

  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwStatus, setPwStatus] = useState<Status>(null);
  const [savingPw, setSavingPw] = useState(false);

  const [visStatus, setVisStatus] = useState<Status>(null);
  const [savingVis, setSavingVis] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await getSettings();
      if (!res.ok) return setErr(res);
      setSettings(res.settings);
      setName(res.settings.displayName);
    })();
  }, []);

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingName(true);
    setNameStatus(null);
    const res = await updateDisplayName(name);
    setSavingName(false);
    if (!res.ok) return setNameStatus({ kind: 'error', text: res.error });
    setName(res.name);
    setNameStatus({ kind: 'ok', text: 'Name updated.' });
    await createClient().auth.refreshSession(); // header and greeting pick up the new name
  };

  const savePw = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPw(true);
    setPwStatus(null);
    const res = await changePassword(pw, pw2);
    setSavingPw(false);
    if (!res.ok) return setPwStatus({ kind: 'error', text: res.error });
    setPw('');
    setPw2('');
    setPwStatus({ kind: 'ok', text: 'Password changed.' });
  };

  const toggleVisible = async () => {
    if (!settings) return;
    const next = !settings.discoverable;
    setSavingVis(true);
    setVisStatus(null);
    const res = await setDiscoverable(next);
    setSavingVis(false);
    if (!res.ok) return setVisStatus({ kind: 'error', text: res.error });
    setSettings({ ...settings, discoverable: next });
    setVisStatus({ kind: 'ok', text: next ? 'You are visible in Discover.' : 'You are hidden from Discover.' });
  };

  return (
    <main className="space-y-6 p-6">
      <PageTitle title="Settings" subtitle="Manage your account and privacy." />

      {err && <Notice error={err.error} needsSetup={err.needsSetup} />}
      {!err && !settings && (
        <p className="flex items-center gap-2 text-sm font-semibold text-[#4A433D]">
          <Loader2 size={16} className="animate-spin" /> Loading…
        </p>
      )}

      {settings && (
        <div className="grid max-w-3xl gap-5">
          <Section icon={<User size={18} />} title="Account">
            <p className="text-sm text-[#4A433D]">
              Signed in as <strong className="text-[#111111]">{settings.email}</strong>
              <span className="ml-2 rounded-full bg-[#EEEAE7] px-2 py-0.5 text-xs font-semibold capitalize text-[#57534E]">
                {settings.providers.join(' + ')}
              </span>
            </p>
            <form onSubmit={saveName} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="flex-1 text-sm font-semibold text-[#111111]">
                Display name
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={`mt-1 ${input}`} />
              </label>
              <button type="submit" disabled={savingName || name.trim().length < 2} className={primary}>
                {savingName ? 'Saving…' : 'Save name'}
              </button>
            </form>
            <StatusLine status={nameStatus} />
          </Section>

          <Section icon={settings.discoverable ? <Eye size={18} /> : <EyeOff size={18} />} title="Privacy">
            {!settings.hasProfile ? (
              <p className="text-sm text-[#4A433D]">
                Your profile isn&apos;t finished, so nobody can see you yet.{' '}
                <Link href="/profile" className="font-semibold text-[#E9560A]">
                  Complete your profile
                </Link>
              </p>
            ) : !settings.discoverableSupported ? (
              <Notice error="" needsSetup />
            ) : (
              <>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#111111]">Show me in Discover</p>
                    <p className="text-sm text-[#4A433D]">
                      When off, new people can&apos;t find you. Your existing matches can still message you.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.discoverable}
                    aria-label="Show me in Discover"
                    disabled={savingVis}
                    onClick={toggleVisible}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${
                      settings.discoverable ? 'bg-[#E9560A]' : 'bg-[#D6D3D1]'
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                        settings.discoverable ? 'left-6' : 'left-1'
                      }`}
                    />
                  </button>
                </div>
                <StatusLine status={visStatus} />
              </>
            )}
          </Section>

          <Section icon={<KeyRound size={18} />} title="Password">
            <form onSubmit={savePw} className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[#111111]">
                New password
                <input
                  type="password"
                  autoComplete="new-password"
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  className={`mt-1 ${input}`}
                />
              </label>
              <label className="text-sm font-semibold text-[#111111]">
                Repeat new password
                <input
                  type="password"
                  autoComplete="new-password"
                  value={pw2}
                  onChange={(e) => setPw2(e.target.value)}
                  className={`mt-1 ${input}`}
                />
              </label>
              <div className="sm:col-span-2">
                <button type="submit" disabled={savingPw || !pw || !pw2} className={primary}>
                  {savingPw ? 'Saving…' : 'Change password'}
                </button>
                <p className="mt-2 text-xs text-[#78716C]">
                  At least 8 characters. If you sign in with Google, this adds a password as a second way to sign in.
                </p>
                <StatusLine status={pwStatus} />
              </div>
            </form>
          </Section>

          <Section icon={<LogOut size={18} />} title="Session">
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-lg border border-[#E2D9CE] bg-white px-4 py-2.5 text-sm font-semibold text-[#111111] hover:bg-[#FDF8F2]"
            >
              Sign out
            </button>
          </Section>
        </div>
      )}
    </main>
  );
}
