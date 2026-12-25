'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Mic,
  Sparkles,
} from 'lucide-react';
import { Badge, Card } from '@/components/ui/primitives';
import { COUNTRY_LIST, formatMoney } from '@/config/countries';
import { useRoomider } from '@/context/RoomiderContext';
import { TrustCenter } from './TrustCenter';
import type { TrustStatus } from '@/types/trust';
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
import {
  ChoreStyle,
  CountryCode,
  ExpenseStyle,
  GuestFrequency,
  Gender,
  IntentType,
  PetPolicy,
  SleepSchedule,
  SmokingPolicy,
  WorkSchedule,
} from '@/types/roomider';

const STEPS = [
  'Intent & Location',
  'Core Habits',
  'Local Norms',
  'Prompts & Vibe',
  'Trust Center',
];

const PROMPT_OPTIONS = [
  'My non-negotiable house rule is...',
  'On a Sunday morning you’ll find me...',
  'The fastest way to win me over as a flatmate is...',
  'My biggest flatmate pet peeve is...',
];

type WizardProps = {
  /** true when a saved profile is being edited */
  isEditing?: boolean;
  /** called when the user presses the final submit button */
  /** return an error message to show it, or nothing on success */
  onSubmit: () => Promise<string | void> | string | void;
  /** shown only while editing; restores the saved profile */
  onCancel?: () => void;
  /** which step to open first (0-4). 4 = Trust Center */
  initialStep?: number;
  /** called when "Next Step" is pressed on steps 1-4; saves the answers to Supabase.
   *  Return an error message to stay on the step, or nothing on success. */
  onSaveStep?: () => Promise<string | void> | string | void;
};

export default function ProfileWizard({
  isEditing = false,
  onSubmit,
  onCancel,
  initialStep = 0,
  onSaveStep,
}: WizardProps) {
  const {
    countryCode,
    setCountryCode,
    countryConfig,
    userProfile,
    updateUserProfile,
  } = useRoomider();

  const [step, setStep] = useState(initialStep);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const cityNames = Object.keys(countryConfig.cities);
  const neighborhoodsForCity =
    countryConfig.cities[userProfile.city] ??
    countryConfig.cities[countryConfig.defaultCity] ??
    [];

  const toggleNeighborhood = (hood: string) => {
    const exists = userProfile.neighborhoods.includes(hood);
    const next = exists
      ? userProfile.neighborhoods.filter((h) => h !== hood)
      : [...userProfile.neighborhoods, hood];
    updateUserProfile({
      ...userProfile,
      neighborhoods: next.length ? next : [hood],
    });
  };

  // Keep the in-app profile's verification flags in step with the saved trust checks.
  const syncVerifications = (t: TrustStatus) => {
    updateUserProfile({
      ...userProfile,
      verifications: {
        ...userProfile.verifications,
        govId: t.govId.done,
        workOrEdu: t.workEmail.done,
        linkedIn: t.linkedIn.done,
        localCheck: t.localCheck.done,
      },
    } as typeof userProfile);
  };

  // Steps 1-4: save the answers to Supabase, then go to the next step.
  const genderMissing = userProfile.gender !== 'male' && userProfile.gender !== 'female';

  const handleNext = async () => {
    if (step === 0 && genderMissing) {
      setSaveError('Please choose whether you are male or female.');
      return;
    }
    if (onSaveStep && step <= 3) {
      setSaving(true);
      setSaveError('');
      try {
        const err = await onSaveStep();
        if (typeof err === 'string' && err) {
          setSaveError(err);
          return;
        }
      } catch {
        setSaveError('Could not save this step. Please try again.');
        return;
      } finally {
        setSaving(false);
      }
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleFinish = async () => {
    if (genderMissing) {
      setStep(0);
      setSaveError('Please choose whether you are male or female.');
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      const err = await onSubmit();
      if (typeof err === 'string' && err) setSaveError(err);
    } catch {
      setSaveError('Something went wrong while saving. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      {/* Header & Progress */}
      <div className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="indigo">
              {countryConfig.name} ({countryConfig.currencyCode}) Lifestyle Profiler
            </Badge>
            <h1
              className="mt-2 text-3xl font-extrabold tracking-tight text-[#171412]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {isEditing ? 'Edit your Roomider DNA' : 'Build your Roomider DNA'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-xl border border-[#DDD4C7] bg-white px-3.5 py-2 text-xs font-bold text-[#4A423A] hover:bg-[#FAF8F5]"
              >
                Cancel
              </button>
            )}
            <span className="font-mono-num text-xs font-bold text-[#6B6257]">
              Step {step + 1} of {STEPS.length}
            </span>
          </div>
        </div>

        {/* Stepper Pills */}
        <div className="mt-5 grid grid-cols-5 gap-2">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className="text-left"
            >
              <div
                className={`h-2 rounded-full transition-colors ${
                  idx <= step ? 'bg-[#E85D3F]' : 'bg-[#E5DDD0]'
                }`}
              />
              <span
                className={`mt-1.5 hidden text-[11px] font-bold sm:block ${
                  idx === step ? 'text-[#171412]' : 'text-[#8C8175]'
                }`}
              >
                {label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Step Content */}
      <Card className="p-6 sm:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${countryCode}-${step}`}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
          >
            {step === 0 && (
              <div className="space-y-6">
                <div>
                  <h2
                    className="text-xl font-extrabold text-[#171412]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    1. Intent, Country & Budget
                  </h2>
                  <p className="text-xs text-[#6B6257]">
                    Switching countries updates currencies, room types, and local rules instantly.
                  </p>
                </div>

                {/* Gender: men are matched only with men, women only with women */}
                <div>
                  <label className="mb-2 block text-xs font-bold text-[#4A423A]">
                    I am <span className="text-[#E85D3F]">*</span>
                  </label>
                  <div className="grid max-w-sm grid-cols-2 gap-2.5">
                    {([
                      ['male', 'Male'],
                      ['female', 'Female'],
                    ] as [Gender, string][]).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={userProfile.gender === value}
                        onClick={() => {
                          updateUserProfile({ ...userProfile, gender: value });
                          setSaveError('');
                        }}
                        className={`rounded-2xl border p-3.5 text-center text-xs font-extrabold transition-all ${
                          userProfile.gender === value
                            ? 'border-[#E85D3F] bg-[#FFF5F2] text-[#171412] ring-2 ring-[#E85D3F]/15'
                            : 'border-[#E5DDD0] bg-[#FAF8F5] text-[#4A423A] hover:bg-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#6B6257]">
                    Roomider matches men with men and women with women. You&apos;ll only see, and be seen by,
                    members of the same gender.
                  </p>
                </div>

                {/* Role / Intent */}
                <div>
                  <label className="mb-2 block text-xs font-bold text-[#4A423A]">
                    What are you looking for?
                  </label>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {(['HAS_FLAT', 'NEEDS_BOTH', 'TEAM_UP'] as IntentType[]).map(
                      (intent) => (
                        <button
                          key={intent}
                          type="button"
                          onClick={() =>
                            updateUserProfile({ ...userProfile, intent })
                          }
                          className={`rounded-2xl border p-3.5 text-left transition-all ${
                            userProfile.intent === intent
                              ? 'border-[#E85D3F] bg-[#FFF5F2] ring-2 ring-[#E85D3F]/15'
                              : 'border-[#E5DDD0] bg-[#FAF8F5] hover:bg-white'
                          }`}
                        >
                          <div className="text-xs font-extrabold text-[#171412]">
                            {INTENT_LABELS[intent]}
                          </div>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Country + City */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#4A423A]">
                      Country
                    </label>
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value as CountryCode)}
                      className="w-full rounded-xl border border-[#DDD4C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-semibold"
                    >
                      {COUNTRY_LIST.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.currencyCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#4A423A]">
                      City
                    </label>
                    <select
                      value={userProfile.city}
                      onChange={(e) => {
                        const nextCity = e.target.value;
                        const nextHoods = countryConfig.cities[nextCity] ?? [];
                        updateUserProfile({
                          ...userProfile,
                          city: nextCity,
                          neighborhoods: nextHoods.slice(0, 2),
                        });
                      }}
                      className="w-full rounded-xl border border-[#DDD4C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-semibold"
                    >
                      {cityNames.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Neighborhood Multi-select */}
                <div>
                  <label className="mb-2 block text-xs font-bold text-[#4A423A]">
                    Preferred Neighborhoods in {userProfile.city}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {neighborhoodsForCity.map((hood) => {
                      const active = userProfile.neighborhoods.includes(hood);
                      return (
                        <button
                          key={hood}
                          type="button"
                          onClick={() => toggleNeighborhood(hood)}
                          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                            active
                              ? 'border-[#171412] bg-[#171412] text-white'
                              : 'border-[#DDD4C7] bg-white text-[#4A423A]'
                          }`}
                        >
                          {hood}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Budget + Room Type */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#EAE2D6] bg-[#FAF8F5] p-4">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>Max {countryConfig.rentTerm}</span>
                      <span className="font-mono-num text-[#E85D3F]">
                        {formatMoney(userProfile.budgetMax, countryConfig)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={countryConfig.budgetPresets.min}
                      max={countryConfig.budgetPresets.max}
                      step={countryConfig.budgetPresets.step}
                      value={userProfile.budgetMax}
                      onChange={(e) => {
                        const max = Number(e.target.value);
                        updateUserProfile({
                          ...userProfile,
                          budgetMax: max,
                          budgetMin: Math.max(
                            countryConfig.budgetPresets.min,
                            Math.round(max * 0.7)
                          ),
                        });
                      }}
                      className="mt-3 w-full accent-[#E85D3F]"
                    />
                    <div className="mt-1 flex justify-between text-[11px] text-[#6B6257]">
                      <span>
                        Min overlap:{' '}
                        {formatMoney(userProfile.budgetMin, countryConfig)}
                      </span>
                      <span>
                        Max:{' '}
                        {formatMoney(
                          countryConfig.budgetPresets.max,
                          countryConfig
                        )}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#4A423A]">
                      Preferred Room Type ({countryConfig.name})
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {countryConfig.roomTypes.map((rt) => (
                        <button
                          key={rt}
                          type="button"
                          onClick={() =>
                            updateUserProfile({
                              ...userProfile,
                              preferredRoom: rt,
                            })
                          }
                          className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                            userProfile.preferredRoom === rt
                              ? 'border-[#E85D3F] bg-[#FFF5F2] text-[#C83E25]'
                              : 'border-[#DDD4C7] bg-white text-[#4A423A]'
                          }`}
                        >
                          {rt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-6">
                <div>
                  <h2
                    className="text-xl font-extrabold text-[#171412]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    2. Universal Daily Habits
                  </h2>
                  <p className="text-xs text-[#6B6257]">
                    Powers Daily Rhythm & Cleanliness (35%) and Social & Finance (25%) weights.
                  </p>
                </div>

                {/* Cleanliness 1-5 */}
                <div className="rounded-2xl border border-[#EAE2D6] bg-[#FAF8F5] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#171412]">
                      Cleanliness Standard (1 = Relaxed, 5 = Sink-Zero)
                    </span>
                    <span className="font-mono-num rounded-full bg-[#171412] px-2.5 py-0.5 text-xs font-bold text-white">
                      {userProfile.cleanlinessLevel} / 5
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-5 gap-2">
                    {([1, 2, 3, 4, 5] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() =>
                          updateUserProfile({
                            ...userProfile,
                            cleanlinessLevel: lvl,
                          })
                        }
                        className={`rounded-xl border py-2 text-xs font-bold transition-all ${
                          userProfile.cleanlinessLevel === lvl
                            ? 'border-[#E85D3F] bg-[#E85D3F] text-white'
                            : 'border-[#DDD4C7] bg-white text-[#4A423A]'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectCard
                    label="Sleep Schedule"
                    value={userProfile.sleepSchedule}
                    options={SLEEP_LABELS}
                    onChange={(v) =>
                      updateUserProfile({
                        ...userProfile,
                        sleepSchedule: v as SleepSchedule,
                      })
                    }
                  />
                  <SelectCard
                    label="Guest Frequency"
                    value={userProfile.guestFrequency}
                    options={GUEST_LABELS}
                    onChange={(v) =>
                      updateUserProfile({
                        ...userProfile,
                        guestFrequency: v as GuestFrequency,
                      })
                    }
                  />
                  <SelectCard
                    label="Smoking Policy"
                    value={userProfile.smokingPolicy}
                    options={SMOKING_LABELS}
                    onChange={(v) =>
                      updateUserProfile({
                        ...userProfile,
                        smokingPolicy: v as SmokingPolicy,
                      })
                    }
                  />
                  <SelectCard
                    label="Pets"
                    value={userProfile.petPolicy}
                    options={PET_LABELS}
                    onChange={(v) =>
                      updateUserProfile({
                        ...userProfile,
                        petPolicy: v as PetPolicy,
                      })
                    }
                  />
                  <SelectCard
                    label="WFH vs Office"
                    value={userProfile.workSchedule}
                    options={WORK_LABELS}
                    onChange={(v) =>
                      updateUserProfile({
                        ...userProfile,
                        workSchedule: v as WorkSchedule,
                      })
                    }
                  />
                  <SelectCard
                    label="Expense Splitting"
                    value={userProfile.expenseStyle}
                    options={EXPENSE_LABELS}
                    onChange={(v) =>
                      updateUserProfile({
                        ...userProfile,
                        expenseStyle: v as ExpenseStyle,
                      })
                    }
                  />
                  <SelectCard
                    label="Chore System"
                    value={userProfile.choreStyle}
                    options={CHORE_LABELS}
                    onChange={(v) =>
                      updateUserProfile({
                        ...userProfile,
                        choreStyle: v as ChoreStyle,
                      })
                    }
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h2
                    className="text-xl font-extrabold text-[#171412]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    3. {countryConfig.name}-Specific House Norms
                  </h2>
                  <p className="text-xs text-[#6B6257]">
                    Rendered dynamically from <code>config/countries.ts</code> for{' '}
                    {countryConfig.name}.
                  </p>
                </div>

                <div className="space-y-4">
                  {countryConfig.localizedHabits.map((field) => {
                    const current = userProfile.countryHabits[field.key];
                    return (
                      <div
                        key={field.key}
                        className="rounded-2xl border border-[#EAE2D6] bg-[#FAF8F5] p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-extrabold text-[#171412]">
                              {field.label}
                            </div>
                            <div className="text-xs text-[#6B6257]">
                              {field.description}
                            </div>
                          </div>
                          {field.isDealbreaker && (
                            <Badge variant="coral">Hard Dealbreaker</Badge>
                          )}
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {field.options.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                updateUserProfile({
                                  ...userProfile,
                                  countryHabits: {
                                    ...userProfile.countryHabits,
                                    [field.key]: opt,
                                  },
                                })
                              }
                              className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
                                current === opt
                                  ? 'border-[#171412] bg-[#171412] text-white'
                                  : 'border-[#DDD4C7] bg-white text-[#4A423A]'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2
                    className="text-xl font-extrabold text-[#171412]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    4. Hinge-Style Prompts & Vibe Check
                  </h2>
                  <p className="text-xs text-[#6B6257]">
                    Give matches something real to talk about before you ever tour a room.
                  </p>
                </div>

                {userProfile.prompts.map((prompt, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-[#EAE2D6] bg-[#FAF8F5] p-4 space-y-2"
                  >
                    <select
                      value={prompt.question}
                      onChange={(e) => {
                        const next = [...userProfile.prompts];
                        next[idx] = { ...next[idx], question: e.target.value };
                        updateUserProfile({ ...userProfile, prompts: next });
                      }}
                      className="w-full rounded-xl border border-[#DDD4C7] bg-white px-3 py-2 text-xs font-bold text-[#171412]"
                    >
                      {PROMPT_OPTIONS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                      {!PROMPT_OPTIONS.includes(prompt.question) && (
                        <option value={prompt.question}>
                          {prompt.question}
                        </option>
                      )}
                    </select>
                    <textarea
                      rows={2}
                      value={prompt.answer}
                      onChange={(e) => {
                        const next = [...userProfile.prompts];
                        next[idx] = { ...next[idx], answer: e.target.value };
                        updateUserProfile({ ...userProfile, prompts: next });
                      }}
                      className="w-full rounded-xl border border-[#DDD4C7] bg-white px-3 py-2 text-xs leading-relaxed"
                    />
                  </div>
                ))}

                {/* Audio Bio Placeholder */}
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-white">
                      <Mic className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-indigo-950">
                        20-Second Audio Vibe Intro
                      </div>
                      <div className="text-[11px] text-indigo-700">
                        {userProfile.audioBioNote ??
                          'Optional voice clip so matches hear your vibe before calling'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateUserProfile({
                        ...userProfile,
                        audioBioNote:
                          '0:21 · Recorded: "Chill weekday routine, clean kitchen, zero drama!"',
                      })
                    }
                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    Simulate Voice Clip
                  </button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div>
                  <h2
                    className="text-xl font-extrabold text-[#171412]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    5. Trust & Verification Center ({countryConfig.name})
                  </h2>
                  <p className="text-xs text-[#6B6257]">
                    Fill in each check. Verified flatmates receive 3x more replies and unlock instant meetups.
                  </p>
                </div>

                <TrustCenter onChange={syncVerifications} />
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Footer Controls */}
        <div className="mt-8 flex items-center justify-between border-t border-[#EAE2D6] pt-5">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD4C7] bg-white px-4 py-2.5 text-xs font-bold text-[#4A423A] disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#171412] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#E85D3F] disabled:opacity-60"
            >
              <span>{saving ? 'Saving…' : 'Next Step'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleFinish}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E85D3F] px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#D44C2F]"
            >
              <Sparkles className="h-4 w-4" />
              <span>{saving ? 'Saving Profile...' : isEditing ? 'Save Changes' : 'Submit & Save Profile'}</span>
            </button>
          )}
        </div>

        {saveError && (
          <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-900">
            Could not save: {saveError}
          </p>
        )}
      </Card>
    </div>
  );
}

function SelectCard({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Record<string, string>;
  onChange: (val: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-[#EAE2D6] bg-[#FAF8F5] p-3.5">
      <label className="mb-1.5 block text-xs font-bold text-[#4A423A]">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-[#DDD4C7] bg-white px-3 py-2 text-xs font-semibold text-[#171412]"
      >
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </div>
  );
}