'use client';
/* eslint-disable @next/next/no-img-element */

import React, { useRef, useState } from 'react';
import {
  Award,
  Camera,
  Home,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Badge, Card } from '@/components/ui/primitives';
import { formatMoney } from '@/config/countries';
import { useRoomider } from '@/context/RoomiderContext';
import { INTENT_LABELS, SLEEP_LABELS } from '@/lib/utils';
import { deleteRoomPhoto, uploadProfileImage } from '@/actions/profile';
import { compressImage } from '@/lib/image-compress';
import type { RoomPhoto } from '@/types/profile-db';
import type { TrustStatus } from '@/types/trust';
import TrustSummary from './TrustSummary';

type Profile = ReturnType<typeof useRoomider>['userProfile'];

type ViewProps = {
  /** opens the 5-step wizard again with the saved answers */
  onEdit: (step?: number) => void;
  /** saves the profile to the database (pass the new profile when it was just changed) */
  onPersist: (next?: Profile) => void;
  /** optional warning shown above the profile */
  notice?: string;
  trust: TrustStatus | null;
  avatarUrl: string | null;
  onAvatarChange: (url: string) => void;
  roomPhotos: RoomPhoto[];
  onRoomPhotosChange: React.Dispatch<React.SetStateAction<RoomPhoto[]>>;
};

export default function ProfileView({
  onEdit,
  onPersist,
  notice,
  trust,
  avatarUrl,
  onAvatarChange,
  roomPhotos,
  onRoomPhotosChange,
}: ViewProps) {
  const { countryConfig, userProfile, updateUserProfile } = useRoomider();
  const [newPhotoLabel, setNewPhotoLabel] = useState('');
  const [busy, setBusy] = useState<'avatar' | 'room' | null>(null);
  const [uploadError, setUploadError] = useState('');
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const roomInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('avatar');
    setUploadError('');
    try {
      const small = await compressImage(file, 800);
      const fd = new FormData();
      fd.append('file', small);
      fd.append('kind', 'avatar');
      const res = await uploadProfileImage(fd);
      if (!res.ok) throw new Error(res.error);
      onAvatarChange(res.url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(null);
    }
  };

  const handleRoomFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('room');
    setUploadError('');
    try {
      const small = await compressImage(file, 1280);
      const fd = new FormData();
      fd.append('file', small);
      fd.append('kind', 'room');
      fd.append('label', newPhotoLabel.trim());
      const res = await uploadProfileImage(fd);
      if (!res.ok) throw new Error(res.error);
      if (res.photo) {
        const photo = res.photo;
        onRoomPhotosChange((prev) => [...prev, photo]);
      }
      setNewPhotoLabel('');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(null);
    }
  };

  const removeRoomPhoto = async (id: string) => {
    setUploadError('');
    const res = await deleteRoomPhoto(id);
    if (!res.ok) {
      setUploadError(res.error);
      return;
    }
    onRoomPhotosChange((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="indigo">
            {countryConfig.name} Profile & Room Management
          </Badge>
          <h1
            className="mt-2 text-3xl font-extrabold tracking-tight text-[#171412]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {userProfile.name}, {userProfile.age}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => onEdit()}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#171412] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#E85D3F]"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit Profile
        </button>
      </div>

      {notice && (
        <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
          {notice}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Core Profile & Trust Badges */}
        <div className="space-y-5 lg:col-span-7">
          <Card className="p-6">
            <div className="flex items-start gap-4">
              <div className="relative shrink-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={userProfile.name}
                    className="h-16 w-16 rounded-2xl object-cover"
                  />
                ) : (
                  <div
                    className={`flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${userProfile.avatarGradient} text-xl font-extrabold`}
                    style={{ color: userProfile.avatarAccent }}
                  >
                    {userProfile.avatarInitials}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={busy === 'avatar'}
                  aria-label="Change profile photo"
                  className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-[#DDD4C7] bg-white text-[#171412] shadow-sm hover:bg-[#FAF8F5] disabled:opacity-60"
                >
                  <Camera className="h-3 w-3" />
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarFile}
                />
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="coral">{INTENT_LABELS[userProfile.intent]}</Badge>
                  <Badge>{userProfile.preferredRoom}</Badge>
                </div>
                <p className="mt-2 text-sm font-semibold text-[#171412]">
                  {userProfile.occupation} @ {userProfile.companyOrSchool}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs text-[#6B6257]">
                  <MapPin className="h-3.5 w-3.5 text-[#E85D3F]" />
                  {userProfile.neighborhoods.join(', ')} · {userProfile.city},{' '}
                  {countryConfig.name}
                </p>
                <p className="font-mono-num mt-2 text-xs font-extrabold text-[#171412]">
                  Target Budget: {formatMoney(userProfile.budgetMin, countryConfig)}–
                  {formatMoney(userProfile.budgetMax, countryConfig)} /{' '}
                  {countryConfig.defaultBillingPeriod === 'weekly' ? 'wk' : 'mo'}
                </p>
              </div>
            </div>

            {/* Quick Bio Editor */}
            <div className="mt-5">
              <label className="mb-1.5 block text-xs font-bold text-[#4A423A]">
                Bio
              </label>
              <textarea
                rows={2}
                value={userProfile.bio}
                onChange={(e) =>
                  updateUserProfile({ ...userProfile, bio: e.target.value })
                }
                onBlur={() => onPersist()}
                className="w-full rounded-xl border border-[#DDD4C7] bg-[#FAF8F5] px-3.5 py-2.5 text-xs leading-relaxed"
              />
            </div>

            {/* Active Habits Snapshot */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              <Badge>{SLEEP_LABELS[userProfile.sleepSchedule]}</Badge>
              <Badge>Cleanliness {userProfile.cleanlinessLevel}/5</Badge>
              {Object.entries(userProfile.countryHabits).map(([k, v]) => (
                <Badge key={k} variant="indigo">
                  {v}
                </Badge>
              ))}
            </div>
          </Card>

          {/* Listing & Room Photos Manager */}
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Home className="h-5 w-5 text-[#E85D3F]" />
                <h2
                  className="text-lg font-extrabold text-[#171412]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Available Room Photos & Listing Status
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = {
                    ...userProfile,
                    intent:
                      userProfile.intent === 'HAS_FLAT'
                        ? 'NEEDS_BOTH'
                        : 'HAS_FLAT',
                  } as Profile;
                  updateUserProfile(next);
                  onPersist(next);
                }}
                className="rounded-full border border-[#DDD4C7] bg-[#FAF8F5] px-3 py-1 text-[11px] font-bold text-[#171412]"
              >
                {userProfile.intent === 'HAS_FLAT'
                  ? 'Mode: Listing Active'
                  : 'Switch to "I Have a Flat"'}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {roomPhotos.length === 0 && (
                <div className="col-span-full rounded-2xl border border-dashed border-[#DDD4C7] bg-[#FAF8F5] p-5 text-center text-xs font-semibold text-[#6B6257]">
                  No room photos yet. Type a label and add your first photo.
                </div>
              )}
              {roomPhotos.map((ph) => (
                <div
                  key={ph.id}
                  className="group relative h-28 overflow-hidden rounded-2xl bg-[#F3EDE3]"
                >
                  <img src={ph.url} alt={ph.label} className="h-full w-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-6 text-xs font-bold text-white">
                    {ph.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRoomPhoto(ph.id)}
                    aria-label={`Delete ${ph.label}`}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#C83E25] shadow-sm sm:opacity-0 sm:transition sm:group-hover:opacity-100 sm:focus:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {uploadError && (
              <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-900">
                {uploadError}
              </p>
            )}

            <div className="mt-4 flex gap-2">
              <input
                type="text"
                value={newPhotoLabel}
                maxLength={60}
                onChange={(e) => setNewPhotoLabel(e.target.value)}
                placeholder="Photo label (e.g. Balcony / Ensuite Bath)"
                className="flex-1 rounded-xl border border-[#DDD4C7] bg-[#FAF8F5] px-3.5 py-2 text-xs font-medium"
              />
              <button
                type="button"
                disabled={busy === 'room'}
                onClick={() => roomInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-xl bg-[#171412] px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                {busy === 'room' ? 'Uploading…' : 'Add Photo'}
              </button>
              <input
                ref={roomInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleRoomFile}
              />
            </div>
          </Card>
        </div>

        {/* Right: Trust Badges + Ex-Flatmate Endorsements */}
        <div className="space-y-5 lg:col-span-5">
          <TrustSummary trust={trust} onFix={() => onEdit(4)} />

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-[#E85D3F]" />
              <h2
                className="text-lg font-extrabold text-[#171412]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Ex-Flatmate Endorsements
              </h2>
            </div>
            <div className="mt-3 space-y-3">
              {userProfile.endorsements.length > 0 ? (
                userProfile.endorsements.map((end) => (
                  <div
                    key={end.id}
                    className="rounded-2xl border border-[#EAE2D6] bg-[#FAF8F5] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="emerald">{end.tag}</Badge>
                      <span className="text-[11px] font-semibold text-[#6B6257]">
                        {end.duration}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#171412]">
                      “{end.quote}”
                    </p>
                    <p className="mt-1.5 text-[11px] font-bold text-[#5C5349]">
                      — {end.author}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#6B6257]">
                  Request a 1-click endorsement from a previous flatmate to boost
                  match trust.
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
