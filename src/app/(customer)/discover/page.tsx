'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Heart,
  Home,
  MapPin,
  MessageCircle,
  Mic,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge, Card } from '@/components/ui/primitives';
import { convertPeriodAmount, formatMoney } from '@/config/countries';
import { useRoomider } from '@/context/RoomiderContext';
import { calculateCompatibility } from '@/lib/compatibility';
import {
  CHORE_LABELS,
  EXPENSE_LABELS,
  GUEST_LABELS,
  INTENT_LABELS,
  PET_LABELS,
  SLEEP_LABELS,
  SMOKING_LABELS,
  WORK_LABELS,
} from '@/lib/utils';
import { IntentType, RoommateProfile } from '@/types/roomider';

export default function DiscoverPage() {
  const {
    countryConfig,
    billingPeriod,
    setBillingPeriod,
    userProfile,
    candidates,
    matchedIds,
    passedIds,
    savedIds,
    swipeCandidate,
    resetDeck,
  } = useRoomider();

  const [filterOpen, setFilterOpen] = useState(false);
  const [intentFilter, setIntentFilter] = useState<'ALL' | IntentType>('ALL');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [localFilters, setLocalFilters] = useState<Record<string, string>>({});
  const [matchModal, setMatchModal] = useState<{
    candidate: RoommateProfile;
    score: number;
  } | null>(null);
  const [swipingOut, setSwipingOut] = useState<'left' | 'right' | null>(null);

  const scoredDeck = useMemo(() => {
    return candidates
      .map((c) => ({
        candidate: c,
        breakdown: calculateCompatibility(userProfile, c),
      }))
      .filter(({ candidate }) => {
        if (matchedIds.includes(candidate.id) || passedIds.includes(candidate.id)) {
          return false;
        }
        if (intentFilter !== 'ALL' && candidate.intent !== intentFilter) {
          return false;
        }
        if (
          verifiedOnly &&
          !(candidate.verifications.govId && candidate.verifications.workOrEdu)
        ) {
          return false;
        }
        for (const [key, val] of Object.entries(localFilters)) {
          if (val && candidate.countryHabits[key] !== val) return false;
        }
        return true;
      })
      .sort((a, b) => b.breakdown.totalScore - a.breakdown.totalScore);
  }, [
    candidates,
    userProfile,
    matchedIds,
    passedIds,
    intentFilter,
    verifiedOnly,
    localFilters,
  ]);

  const topItem = scoredDeck[0];

  const handleAction = async (
    candidate: RoommateProfile,
    action: 'LIKE' | 'PASS' | 'SAVE'
  ) => {
    if (action === 'SAVE') {
      await swipeCandidate(candidate.id, 'SAVE');
      return;
    }

    setSwipingOut(action === 'LIKE' ? 'right' : 'left');
    setTimeout(async () => {
      const res = await swipeCandidate(candidate.id, action);
      setSwipingOut(null);
      if (action === 'LIKE' && res.isMutualMatch) {
        setMatchModal({ candidate, score: res.score });
      }
    }, 200);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="coral">
            {countryConfig.name} Discovery Feed · {scoredDeck.length} Profiles Ready
          </Badge>
          <h1
            className="mt-2 text-3xl font-extrabold tracking-tight text-[#171412]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Swipe on compatibility, not guesswork
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {countryConfig.supportsBillingToggle && (
            <div className="inline-flex rounded-full border border-[#DDD4C7] bg-white p-1 text-xs font-bold">
              {(['monthly', 'weekly'] as const).map((period) => (
                <button
                  key={period}
                  onClick={() => setBillingPeriod(period)}
                  className={`rounded-full px-3 py-1 capitalize ${
                    billingPeriod === period
                      ? 'bg-[#171412] text-white'
                      : 'text-[#6B6257]'
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => setFilterOpen(true)}
            className="inline-flex items-center gap-2 rounded-full border border-[#DDD4C7] bg-white px-4 py-2 text-xs font-bold text-[#171412] shadow-2xs hover:border-[#171412]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#E85D3F]" />
            <span>{countryConfig.name} Filters</span>
            {Object.values(localFilters).filter(Boolean).length > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E85D3F] px-1 text-[10px] text-white">
                {Object.values(localFilters).filter(Boolean).length}
              </span>
            )}
          </button>

          <button
            onClick={resetDeck}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD4C7] bg-white px-3.5 py-2 text-xs font-bold text-[#524940] hover:text-[#171412]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Card Stack + Weighted Score Breakdown Sidebar */}
      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {topItem ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={topItem.candidate.id}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.45}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 110) {
                    handleAction(topItem.candidate, 'LIKE');
                  } else if (info.offset.x < -110) {
                    handleAction(topItem.candidate, 'PASS');
                  }
                }}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{
                  opacity: swipingOut ? 0 : 1,
                  x:
                    swipingOut === 'right'
                      ? 260
                      : swipingOut === 'left'
                      ? -260
                      : 0,
                  rotate:
                    swipingOut === 'right'
                      ? 10
                      : swipingOut === 'left'
                      ? -10
                      : 0,
                  scale: 1,
                  y: 0,
                }}
                transition={{ duration: 0.22 }}
                className="cursor-grab active:cursor-grabbing"
              >
                <Card className="overflow-hidden border-[#E2D9CB] p-5 shadow-xl sm:p-7">
                  {/* Profile Header */}
                  <div className="flex flex-col justify-between gap-4 border-b border-[#EFE8DC] pb-5 sm:flex-row sm:items-start">
                    <div className="flex items-start gap-4">
                      <div
                        className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${topItem.candidate.avatarGradient} text-xl font-extrabold`}
                        style={{ color: topItem.candidate.avatarAccent }}
                      >
                        {topItem.candidate.avatarInitials}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2
                            className="text-2xl font-extrabold text-[#171412]"
                            style={{ fontFamily: 'var(--font-display)' }}
                          >
                            {topItem.candidate.name}, {topItem.candidate.age}
                          </h2>
                          <Badge variant="indigo">
                            {INTENT_LABELS[topItem.candidate.intent]}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs font-medium text-[#5C5349]">
                          {topItem.candidate.occupation} @{' '}
                          {topItem.candidate.companyOrSchool}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-xs font-bold text-[#171412]">
                          <MapPin className="h-3.5 w-3.5 text-[#E85D3F]" />
                          {topItem.candidate.neighborhoods.join(', ')} ·{' '}
                          {topItem.candidate.city}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-right">
                      <div className="font-mono-num text-2xl font-extrabold text-emerald-700">
                        {topItem.breakdown.totalScore}%
                      </div>
                      <div className="text-[11px] font-bold text-emerald-800">
                        {topItem.breakdown.verdict}
                      </div>
                    </div>
                  </div>

                  {/* Verification Badges (Country-aware) */}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {topItem.candidate.verifications.govId && (
                      <Badge variant="emerald">
                        <ShieldCheck className="h-3 w-3" />
                        {countryConfig.verificationLabels.govId}
                      </Badge>
                    )}
                    {topItem.candidate.verifications.workOrEdu && (
                      <Badge variant="emerald">
                        <ShieldCheck className="h-3 w-3" />
                        {countryConfig.verificationLabels.workOrEdu}
                      </Badge>
                    )}
                    {topItem.candidate.verifications.localCheck && (
                      <Badge variant="emerald">
                        <ShieldCheck className="h-3 w-3" />
                        {countryConfig.verificationLabels.localCheck}
                      </Badge>
                    )}
                  </div>

                  {/* Green Flags & Red Flags Banner */}
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" />
                        Green Flags
                      </div>
                      <ul className="space-y-1">
                        {topItem.breakdown.greenFlags.map((flag, i) => (
                          <li key={i} className="text-[11px] text-emerald-950">
                            <strong>{flag.label}:</strong> {flag.detail}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-2xl border border-rose-200/80 bg-rose-50/60 p-3.5">
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-[#C83E25]">
                        <AlertTriangle className="h-4 w-4" />
                        Dealbreaker Alerts
                      </div>
                      {topItem.breakdown.redFlags.length > 0 ? (
                        <ul className="space-y-1">
                          {topItem.breakdown.redFlags.map((flag, i) => (
                            <li key={i} className="text-[11px] text-rose-950">
                              <strong>{flag.label}:</strong> {flag.detail}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[11px] font-medium text-emerald-800">
                          Zero dealbreaker warnings detected. Ready for a vibe check!
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Budget + Room Listing Preview */}
                  <div className="mt-4 rounded-2xl border border-[#EAE2D6] bg-[#FAF8F5] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#171412]">
                        <Home className="h-4 w-4 text-[#E85D3F]" />
                        <span>
                          {topItem.candidate.listing
                            ? topItem.candidate.listing.title
                            : `Looking for ${topItem.candidate.preferredRoom} · Move-in: ${topItem.candidate.moveInTimeline}`}
                        </span>
                      </div>
                      <span className="font-mono-num text-sm font-extrabold text-[#171412]">
                        {formatMoney(
                          convertPeriodAmount(
                            topItem.candidate.budgetMin,
                            countryConfig.defaultBillingPeriod,
                            billingPeriod
                          ),
                          countryConfig
                        )}
                        –
                        {formatMoney(
                          convertPeriodAmount(
                            topItem.candidate.budgetMax,
                            countryConfig.defaultBillingPeriod,
                            billingPeriod
                          ),
                          countryConfig
                        )}
                        /{billingPeriod === 'weekly' ? 'wk' : 'mo'}
                      </span>
                    </div>

                    {topItem.candidate.listing && (
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {topItem.candidate.listing.photos.map((ph) => (
                          <div
                            key={ph.label}
                            className={`rounded-xl bg-gradient-to-br ${ph.gradient} p-3 text-[10px] font-bold text-[#171412]`}
                          >
                            {ph.label}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Hinge-Style Prompts */}
                  <div className="mt-4 space-y-2.5">
                    {topItem.candidate.prompts.slice(0, 2).map((p) => (
                      <div
                        key={p.question}
                        className="rounded-2xl border border-[#EFE8DC] bg-white p-3.5"
                      >
                        <div className="text-[11px] font-bold text-[#6B6257]">
                          {p.question}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-[#171412]">
                          “{p.answer}”
                        </div>
                      </div>
                    ))}
                    {topItem.candidate.audioBioNote && (
                      <div className="flex items-center gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs font-semibold text-indigo-900">
                        <Mic className="h-4 w-4 text-indigo-600" />
                        <span>{topItem.candidate.audioBioNote}</span>
                      </div>
                    )}
                  </div>

                  {/* Country-Specific & Core Habits Summary */}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    <Badge>{SLEEP_LABELS[topItem.candidate.sleepSchedule]}</Badge>
                    <Badge>
                      Cleanliness {topItem.candidate.cleanlinessLevel}/5
                    </Badge>
                    <Badge>{GUEST_LABELS[topItem.candidate.guestFrequency]}</Badge>
                    <Badge>{SMOKING_LABELS[topItem.candidate.smokingPolicy]}</Badge>
                    <Badge>{PET_LABELS[topItem.candidate.petPolicy]}</Badge>
                    <Badge>{WORK_LABELS[topItem.candidate.workSchedule]}</Badge>
                    <Badge>{EXPENSE_LABELS[topItem.candidate.expenseStyle]}</Badge>
                    <Badge>{CHORE_LABELS[topItem.candidate.choreStyle]}</Badge>
                    {Object.entries(topItem.candidate.countryHabits).map(
                      ([k, v]) => (
                        <Badge key={k} variant="indigo">
                          {v}
                        </Badge>
                      )
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#EFE8DC] pt-5">
                    <button
                      type="button"
                      onClick={() => handleAction(topItem.candidate, 'PASS')}
                      className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#DDD4C7] bg-white text-[#6B6257] transition-all hover:border-[#C83E25] hover:text-[#C83E25]"
                      aria-label="Pass"
                    >
                      <X className="h-5 w-5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAction(topItem.candidate, 'SAVE')}
                      className={`inline-flex items-center gap-1.5 rounded-full border-2 px-4 py-2.5 text-xs font-bold transition-all ${
                        savedIds.includes(topItem.candidate.id)
                          ? 'border-amber-400 bg-amber-50 text-amber-700'
                          : 'border-[#DDD4C7] bg-white text-[#524940]'
                      }`}
                    >
                      <Bookmark className="h-4 w-4" />
                      <span>
                        {savedIds.includes(topItem.candidate.id)
                          ? 'Shortlisted'
                          : 'Shortlist'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAction(topItem.candidate, 'LIKE')}
                      className="inline-flex h-12 items-center gap-2 rounded-full bg-[#E85D3F] px-6 text-xs font-bold text-white shadow-md shadow-[#E85D3F]/25 transition-all hover:bg-[#D44C2F]"
                    >
                      <Heart className="h-4 w-4 fill-current" />
                      <span>Send Intro / Match</span>
                    </button>
                  </div>
                </Card>
              </motion.div>
            </AnimatePresence>
          ) : (
            <Card className="p-10 text-center">
              <Sparkles className="mx-auto h-10 w-10 text-[#E85D3F]" />
              <h2
                className="mt-3 text-2xl font-extrabold text-[#171412]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                You’ve seen every {countryConfig.name} profile in this filter!
              </h2>
              <p className="mt-2 text-sm text-[#6B6257]">
                Reset the deck, switch countries in the navbar, or review your matches.
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <button
                  onClick={resetDeck}
                  className="rounded-2xl bg-[#171412] px-5 py-2.5 text-xs font-bold text-white"
                >
                  Reset Deck
                </button>
                <Link
                  href="/matches"
                  className="rounded-2xl border border-[#DDD4C7] bg-white px-5 py-2.5 text-xs font-bold text-[#171412]"
                >
                  Open Matches
                </Link>
              </div>
            </Card>
          )}
        </div>

        {/* Right Sidebar: Weighted Compatibility Breakdown */}
        <div className="space-y-4 lg:col-span-5">
          {topItem && (
            <Card className="p-5">
              <h3
                className="text-lg font-extrabold text-[#171412]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Weighted Score Breakdown
              </h3>
              <p className="text-xs text-[#6B6257]">
                Calculated live by <code>lib/compatibility.ts</code>
              </p>

              <div className="mt-4 space-y-3">
                <ScoreMeter
                  label="Hard Dealbreakers (40%)"
                  value={topItem.breakdown.dealbreakerScore}
                  max={40}
                  barClass="bg-[#E85D3F]"
                />
                <ScoreMeter
                  label="Daily Rhythm & Cleanliness (35%)"
                  value={topItem.breakdown.rhythmScore}
                  max={35}
                  barClass="bg-indigo-600"
                />
                <ScoreMeter
                  label="Social & Financial Style (25%)"
                  value={topItem.breakdown.socialFinanceScore}
                  max={25}
                  barClass="bg-emerald-600"
                />
              </div>
            </Card>
          )}

          <Card className="p-5">
            <h3
              className="text-base font-extrabold text-[#171412]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Upcoming in {countryConfig.name}
            </h3>
            <div className="mt-3 space-y-2.5">
              {scoredDeck.slice(0, 4).map(({ candidate, breakdown }) => (
                <div
                  key={candidate.id}
                  className="flex items-center justify-between rounded-2xl border border-[#EFE8DC] bg-[#FAF8F5] p-3"
                >
                  <div>
                    <div className="text-xs font-bold text-[#171412]">
                      {candidate.name}
                    </div>
                    <div className="text-[11px] text-[#6B6257]">
                      {candidate.neighborhoods[0]} · {INTENT_LABELS[candidate.intent]}
                    </div>
                  </div>
                  <Badge
                    variant={
                      breakdown.totalScore >= 75
                        ? 'emerald'
                        : breakdown.totalScore >= 55
                        ? 'amber'
                        : 'coral'
                    }
                    className="font-mono-num"
                  >
                    {breakdown.totalScore}%
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Country-Specific Filtering Drawer */}
      {filterOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#171412]/50 backdrop-blur-xs">
          <div className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAE2D6] pb-4">
              <div>
                <h3
                  className="text-lg font-extrabold text-[#171412]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {countryConfig.name} Filters
                </h3>
                <p className="text-xs text-[#6B6257]">
                  Tailored to {countryConfig.name} rental rules
                </p>
              </div>
              <button
                onClick={() => setFilterOpen(false)}
                className="rounded-full p-1.5 hover:bg-[#F4EFE6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div>
                <label className="mb-2 block text-xs font-bold text-[#171412]">
                  Intent
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['ALL', 'All Profiles'],
                      ['HAS_FLAT', 'Has a Flat'],
                      ['NEEDS_BOTH', 'Needs Flat'],
                      ['TEAM_UP', 'Team Up'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      onClick={() => setIntentFilter(val)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                        intentFilter === val
                          ? 'border-[#171412] bg-[#171412] text-white'
                          : 'border-[#DDD4C7] bg-[#FAF8F5]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between rounded-2xl border border-[#EAE2D6] bg-[#FAF8F5] p-3.5 text-xs font-bold">
                <span>ID & Work Verified Only</span>
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => setVerifiedOnly(e.target.checked)}
                  className="h-4 w-4 accent-[#E85D3F]"
                />
              </label>

              {countryConfig.localizedHabits.map((field) => (
                <div key={field.key}>
                  <label className="mb-1.5 block text-xs font-bold text-[#171412]">
                    {field.label}
                  </label>
                  <select
                    value={localFilters[field.key] ?? ''}
                    onChange={(e) =>
                      setLocalFilters((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#DDD4C7] bg-[#FAF8F5] px-3 py-2 text-xs font-semibold"
                  >
                    <option value="">Any</option>
                    {field.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="mt-8 flex gap-3 border-t border-[#EAE2D6] pt-4">
              <button
                onClick={() => {
                  setIntentFilter('ALL');
                  setVerifiedOnly(false);
                  setLocalFilters({});
                }}
                className="flex-1 rounded-xl border border-[#DDD4C7] py-2.5 text-xs font-bold"
              >
                Clear All
              </button>
              <button
                onClick={() => setFilterOpen(false)}
                className="flex-1 rounded-xl bg-[#171412] py-2.5 text-xs font-bold text-white"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mutual Match Modal */}
      {matchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171412]/60 p-4 backdrop-blur-xs">
          <Card className="w-full max-w-md p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E85D3F] text-white">
              <Heart className="h-7 w-7 fill-current" />
            </div>
            <Badge variant="emerald">
              {matchModal.score}% Compatibility Match
            </Badge>
            <h3
              className="mt-3 text-2xl font-extrabold text-[#171412]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              You matched with {matchModal.candidate.name}!
            </h3>
            <p className="mt-1.5 text-xs text-[#5C5349]">
              Start chatting, calculate your {countryConfig.name} move-in costs,
              and schedule a quick coffee or video vibe check.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Link
                href={`/matches?chat=${matchModal.candidate.id}`}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#171412] py-3 text-xs font-bold text-white hover:bg-[#E85D3F]"
              >
                <MessageCircle className="h-4 w-4" />
                Open Chat & Move-In Toolkit
              </Link>
              <button
                onClick={() => setMatchModal(null)}
                className="rounded-2xl border border-[#DDD4C7] py-2.5 text-xs font-bold text-[#524940]"
              >
                Keep Swiping
              </button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function ScoreMeter({
  label,
  value,
  max,
  barClass,
}: {
  label: string;
  value: number;
  max: number;
  barClass: string;
}) {
  const pct = Math.round((value / max) * 100);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs font-semibold">
        <span className="text-[#4A423A]">{label}</span>
        <span className="font-mono-num font-bold text-[#171412]">
          {value}/{max}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[#EFE8DC]">
        <div className={`h-full rounded-full ${barClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
