'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { getMyProfile, saveMyProfile } from '@/actions/profile';
import { useRoomider } from '@/context/RoomiderContext';
import { getTrustStatus } from '@/actions/trust';
import type { RoomPhoto } from '@/types/profile-db';
import type { TrustStatus } from '@/types/trust';
import ProfileWizard from './ProfileWizard';
import ProfileView from './ProfileView';

type Mode = 'loading' | 'error' | 'wizard' | 'view';
type Profile = ReturnType<typeof useRoomider>['userProfile'];

/**
 * One page, two screens (data lives in Supabase):
 *  - wizard: the 5-step "Build your Roomider DNA" form
 *  - view:   the saved profile, with an Edit button that opens the wizard again
 */
export default function ProfileFlow() {
  const { user, displayName } = useAuth();
  const isLoaded = true; // the server already told us who is logged in
  const { countryCode, userProfile, updateUserProfile } = useRoomider();

  const [mode, setMode] = useState<Mode>('loading');
  const [isEditing, setIsEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [roomPhotos, setRoomPhotos] = useState<RoomPhoto[]>([]);
  const [trust, setTrust] = useState<TrustStatus | null>(null);
  const [editStep, setEditStep] = useState(0);
  const snapshot = useRef<Profile | null>(null);

  // First load: fetch the saved profile from Supabase, or start the wizard.
  useEffect(() => {
    if (!isLoaded) return;
    // No user means the session just ended (sign-out, or expired in another tab).
    // This page is login-only, so keep showing "loading" while the app moves away,
    // instead of flashing the empty step-1 wizard.
    if (!user) {
      setMode('loading');
      return;
    }

    let cancelled = false;
    setMode('loading');

    (async () => {
      const res = await getMyProfile();
      if (cancelled) return;

      if (!res.ok) {
        // Do not show the wizard here: saving it could overwrite a profile we failed to load.
        setLoadError(res.error);
        setMode('error');
        return;
      }

      if (res.profile) {
        updateUserProfile(res.profile as unknown as Profile);
        setAvatarUrl(res.avatarUrl);
        setRoomPhotos(res.roomPhotos);
        const t = await getTrustStatus();
        if (cancelled) return;
        setTrust(t.ok ? t.trust : null);
        setMode('view');
        return;
      }

      // New user: start with the name from their account (Google name or sign-up name).
      const name = displayName;
      if (name) {
        const initials = name
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((p) => p[0].toUpperCase())
          .join('');
        updateUserProfile({ ...userProfile, name, avatarInitials: initials });
      }
      setMode('wizard');
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, user?.id, reloadKey]);

  const refreshTrust = async () => {
    const t = await getTrustStatus();
    if (t.ok) setTrust(t.trust);
  };

  // Save to Supabase (used by bio edits and the listing toggle).
  const persist = async (next: Profile = userProfile) => {
    const res = await saveMyProfile(next, countryCode);
    setNotice(res.ok ? '' : `Could not save to the database: ${res.error}`);
  };

  // "Next Step" on steps 1-4: save a draft to Supabase so nothing is lost.
  // The profile is only marked as finished by the final submit below.
  const handleSaveStep = async (): Promise<string | void> => {
    if (!user) return;
    const res = await saveMyProfile(userProfile, countryCode);
    if (!res.ok) return res.error;
  };

  // Final "Submit & Save Profile" click. Returns an error message, or nothing on success.
  const handleSubmit = async (): Promise<string | void> => {
    const res = await saveMyProfile(userProfile, countryCode);
    if (!res.ok) return res.error; // stay on the wizard so nothing is lost
    setNotice('');
    await refreshTrust();
    setIsEditing(false);
    setMode('view');
    window.scrollTo({ top: 0 });
  };

  const startEdit = (step?: number) => {
    snapshot.current = userProfile; // so Cancel can undo changes
    setEditStep(step ?? 0);
    setIsEditing(true);
    setMode('wizard');
    window.scrollTo({ top: 0 });
  };

  const cancelEdit = () => {
    if (snapshot.current) updateUserProfile(snapshot.current);
    void refreshTrust();
    setIsEditing(false);
    setMode('view');
    window.scrollTo({ top: 0 });
  };

  if (mode === 'loading') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-sm font-semibold text-[#6B6257]">
        Loading your profile…
      </div>
    );
  }

  if (mode === 'error') {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <p className="text-sm font-bold text-[#171412]">We could not load your profile.</p>
        <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-900">
          {loadError}
        </p>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="mt-4 rounded-xl bg-[#171412] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#E85D3F]"
        >
          Try again
        </button>
      </div>
    );
  }

  if (mode === 'wizard') {
    return (
      <ProfileWizard
        key={`${isEditing}-${editStep}`}
        isEditing={isEditing}
        initialStep={isEditing ? editStep : 0}
        onSubmit={handleSubmit}
        onSaveStep={handleSaveStep}
        onCancel={isEditing ? cancelEdit : undefined}
      />
    );
  }

  return (
    <ProfileView
      onEdit={startEdit}
      onPersist={persist}
      notice={notice}
      trust={trust}
      avatarUrl={avatarUrl}
      onAvatarChange={setAvatarUrl}
      roomPhotos={roomPhotos}
      onRoomPhotosChange={setRoomPhotos}
    />
  );
}