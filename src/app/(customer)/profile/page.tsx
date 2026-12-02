'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Camera,
  CheckCircle2,
  Home,
  MapPin,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { Badge, Card } from '@/components/ui/primitives';
import { formatMoney } from '@/config/countries';
import { useRoomider } from '@/context/RoomiderContext';
import { INTENT_LABELS, SLEEP_LABELS } from '@/lib/utils';

export default function ProfilePage() {
  const { countryConfig, userProfile, updateUserProfile } = useRoomider();
  const [roomPhotos, setRoomPhotos] = useState([
    { label: 'Private Bedroom · Natural Light', gradient: 'from-[#FFF1EB] to-[#FFD5C4]' },
    { label: 'Shared Kitchen & Dining', gradient: 'from-[#F5F2EA] to-[#E5DED2]' },
  ]);
  const [newPhotoLabel, setNewPhotoLabel] = useState('');

  const addRoomPhoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPhotoLabel.trim()) return;
    setRoomPhotos((prev) => [
      ...prev,
      { label: newPhotoLabel.trim(), gradient: 'from-[#EAF5F0] to-[#CDE8DC]' },
    ]);
    setNewPhotoLabel('');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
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

        <Link
          href="/onboarding"
          className="inline-flex items-center gap-2 rounded-2xl bg-[#171412] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#E85D3F]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Edit Full Lifestyle DNA
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Core Profile & Trust Badges */}
        <div className="space-y-5 lg:col-span-7">
          <Card className="p-6">
            <div className="flex items-start gap-4">
              <div
                className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${userProfile.avatarGradient} text-xl font-extrabold`}
                style={{ color: userProfile.avatarAccent }}
              >
                {userProfile.avatarInitials}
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
                onClick={() =>
                  updateUserProfile({
                    ...userProfile,
                    intent:
                      userProfile.intent === 'HAS_FLAT'
                        ? 'NEEDS_BOTH'
                        : 'HAS_FLAT',
                  })
                }
                className="rounded-full border border-[#DDD4C7] bg-[#FAF8F5] px-3 py-1 text-[11px] font-bold text-[#171412]"
              >
                {userProfile.intent === 'HAS_FLAT'
                  ? 'Mode: Listing Active'
                  : 'Switch to "I Have a Flat"'}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {roomPhotos.map((ph, idx) => (
                <div
                  key={idx}
                  className={`flex h-28 flex-col justify-between rounded-2xl bg-gradient-to-br ${ph.gradient} p-3`}
                >
                  <Camera className="h-4 w-4 text-[#171412]/60" />
                  <span className="text-xs font-bold text-[#171412]">
                    {ph.label}
                  </span>
                </div>
              ))}
            </div>

            <form onSubmit={addRoomPhoto} className="mt-4 flex gap-2">
              <input
                type="text"
                value={newPhotoLabel}
                onChange={(e) => setNewPhotoLabel(e.target.value)}
                placeholder="Add room photo label (e.g. Balcony / Ensuite Bath)"
                className="flex-1 rounded-xl border border-[#DDD4C7] bg-[#FAF8F5] px-3.5 py-2 text-xs font-medium"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[#171412] px-4 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Photo
              </button>
            </form>
          </Card>
        </div>

        {/* Right: Trust Badges + Ex-Flatmate Endorsements */}
        <div className="space-y-5 lg:col-span-5">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-700" />
              <h2
                className="text-lg font-extrabold text-[#171412]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Verified Trust Badges
              </h2>
            </div>
            <div className="mt-3 space-y-2">
              {(
                [
                  ['govId', countryConfig.verificationLabels.govId],
                  ['workOrEdu', countryConfig.verificationLabels.workOrEdu],
                  ['linkedIn', countryConfig.verificationLabels.linkedIn],
                  ['localCheck', countryConfig.verificationLabels.localCheck],
                ] as const
              ).map(([key, label]) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-bold text-emerald-900"
                >
                  <span>{label}</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                </div>
              ))}
            </div>
          </Card>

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
