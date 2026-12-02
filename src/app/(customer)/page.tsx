'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  FileCheck2,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { Badge, Card } from '@/components/ui/primitives';
import {
  COUNTRY_LIST,
  convertPeriodAmount,
  formatMoney,
} from '@/config/countries';
import { useRoomider } from '@/context/RoomiderContext';
import { calculateCompatibility } from '@/lib/compatibility';
import { INTENT_LABELS, SLEEP_LABELS } from '@/lib/utils';

export default function HomePage() {
  const {
    countryCode,
    setCountryCode,
    countryConfig,
    billingPeriod,
    setBillingPeriod,
    userProfile,
    candidates,
  } = useRoomider();

  const previewCandidates = candidates
    .map((c) => ({
      candidate: c,
      breakdown: calculateCompatibility(userProfile, c),
    }))
    .sort((a, b) => b.breakdown.totalScore - a.breakdown.totalScore)
    .slice(0, 2);

  return (
    <div className="bg-[#FAF8F5]">
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-[#EAE2D6] bg-warm-grid pt-10 pb-16 sm:pt-16 sm:pb-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-0 h-96 w-96 rounded-full bg-[#E85D3F]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 -left-24 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Interactive Country Pills */}
          <div className="mb-8 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-bold uppercase tracking-wider text-[#6B6257]">
              Live Country Engine:
            </span>
            {COUNTRY_LIST.map((c) => {
              const active = c.code === countryCode;
              return (
                <button
                  key={c.code}
                  onClick={() => setCountryCode(c.code)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                    active
                      ? 'bg-[#171412] text-white shadow-sm'
                      : 'border border-[#E2D9CB] bg-white text-[#4A423A] hover:border-[#171412]/40'
                  }`}
                >
                  {c.name} ({c.currencySymbol})
                </button>
              );
            })}
          </div>

          <div className="grid items-center gap-10 lg:grid-cols-12">
            {/* Hero Copy */}
            <div className="lg:col-span-6">
              <Badge variant="coral" className="mb-4 px-3 py-1 text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Tinder meets Hinge for Flatmates · {countryConfig.name}
              </Badge>

              <h1
                className="text-4xl leading-[1.05] font-extrabold tracking-tight text-[#171412] sm:text-5xl lg:text-[3.4rem]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Don’t sign a long lease with an{' '}
                <span className="text-[#E85D3F]">incompatible stranger.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4A423A] sm:text-lg">
                On dating apps, you can unmatch in two seconds. With a flatmate,
                you’re locked into{' '}
                <strong className="text-[#171412]">
                  {countryConfig.legalNorm.standardTerm}
                </strong>
                . {countryConfig.tagline}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#E85D3F] px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-[#E85D3F]/20 transition-all hover:-translate-y-0.5 hover:bg-[#D44C2F]"
                >
                  <Compass className="h-4 w-4" />
                  <span>Swipe in {countryConfig.defaultCity}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-2 rounded-2xl border border-[#D8CFC2] bg-white px-5 py-3.5 text-sm font-bold text-[#171412] transition-all hover:border-[#171412]"
                >
                  <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
                  <span>Build Your Lifestyle Profile</span>
                </Link>
              </div>

              {/* Dynamic Country Snapshot Strip */}
              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-[#EAE2D6] bg-white/90 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B6257]">
                    Currency & Rent
                  </div>
                  <div className="font-mono-num mt-1 text-sm font-extrabold text-[#171412]">
                    {countryConfig.currencyCode} · {countryConfig.rentTerm}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#EAE2D6] bg-white/90 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B6257]">
                    Local Deposit Rule
                  </div>
                  <div className="mt-1 text-sm font-extrabold text-[#171412]">
                    {countryConfig.defaultDepositUnits}{' '}
                    {countryConfig.depositUnit}
                  </div>
                </div>
                <div className="col-span-2 rounded-2xl border border-[#EAE2D6] bg-white/90 p-3.5 sm:col-span-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B6257]">
                    Trust Check
                  </div>
                  <div className="mt-1 text-sm font-extrabold text-emerald-700">
                    {countryConfig.verificationLabels.localCheck}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Live Localized Sample Cards */}
            <div className="space-y-4 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#6B6257]">
                    Live {countryConfig.name} Preview
                  </span>
                  <p className="text-xs text-[#6B6257]">
                    Active local filters:{' '}
                    {countryConfig.localizedHabits
                      .map((h) => h.label)
                      .slice(0, 3)
                      .join(' · ')}
                  </p>
                </div>

                {countryConfig.supportsBillingToggle && (
                  <div className="inline-flex rounded-full border border-[#DDD4C7] bg-white p-0.5 text-[11px] font-bold">
                    {(['monthly', 'weekly'] as const).map((period) => (
                      <button
                        key={period}
                        onClick={() => setBillingPeriod(period)}
                        className={`rounded-full px-2.5 py-1 capitalize transition-colors ${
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
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {previewCandidates.map(({ candidate, breakdown }) => {
                  const displayMin = convertPeriodAmount(
                    candidate.budgetMin,
                    countryConfig.defaultBillingPeriod,
                    billingPeriod
                  );
                  const displayMax = convertPeriodAmount(
                    candidate.budgetMax,
                    countryConfig.defaultBillingPeriod,
                    billingPeriod
                  );

                  return (
                    <motion.div
                      key={candidate.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                    >
                      <Card className="p-5 transition-shadow hover:shadow-md">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${candidate.avatarGradient} text-sm font-extrabold`}
                              style={{ color: candidate.avatarAccent }}
                            >
                              {candidate.avatarInitials}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <h3
                                  className="text-base font-extrabold text-[#171412]"
                                  style={{ fontFamily: 'var(--font-display)' }}
                                >
                                  {candidate.name}, {candidate.age}
                                </h3>
                                {candidate.verifications.govId && (
                                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                                )}
                              </div>
                              <p className="text-xs font-medium text-[#6B6257]">
                                {candidate.occupation} @ {candidate.companyOrSchool}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#4A423A]">
                                <MapPin className="h-3 w-3 text-[#E85D3F]" />
                                {candidate.neighborhoods[0]}, {candidate.city}
                              </p>
                            </div>
                          </div>

                          <div className="text-right">
                            <Badge
                              variant={
                                breakdown.totalScore >= 75
                                  ? 'emerald'
                                  : breakdown.totalScore >= 55
                                  ? 'amber'
                                  : 'coral'
                              }
                              className="font-mono-num text-xs"
                            >
                              {breakdown.totalScore}% Match
                            </Badge>
                            <div className="font-mono-num mt-1 text-xs font-extrabold text-[#171412]">
                              {formatMoney(displayMin, countryConfig)}–
                              {formatMoney(displayMax, countryConfig)}
                              <span className="font-normal text-[#6B6257]">
                                /{billingPeriod === 'weekly' ? 'wk' : 'mo'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Localized tags */}
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <Badge variant="indigo">
                            {INTENT_LABELS[candidate.intent]}
                          </Badge>
                          <Badge>{SLEEP_LABELS[candidate.sleepSchedule]}</Badge>
                          {Object.entries(candidate.countryHabits)
                            .slice(0, 2)
                            .map(([k, v]) => (
                              <Badge key={k}>{v}</Badge>
                            ))}
                        </div>

                        {/* Green vs Red Flag preview */}
                        <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                          {breakdown.greenFlags[0] && (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {breakdown.greenFlags[0].label}
                            </span>
                          )}
                          {breakdown.redFlags[0] && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#C83E25]">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              {breakdown.redFlags[0].label}
                            </span>
                          )}
                        </div>
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURE HIGHLIGHTS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-[#E85D3F]">
            Built for Global Renting Realities
          </span>
          <h2
            className="mt-2 text-3xl font-extrabold tracking-tight text-[#171412]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            One modular engine. Tailored to every country’s tenancy culture.
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Sparkles,
              title: '40 / 35 / 25 Compatibility Score',
              body: 'Weighted scoring across Hard Dealbreakers (40%), Daily Rhythm & Cleanliness (35%), and Social & Financial Style (25%).',
              color: 'text-[#E85D3F] bg-[#FFF3EE]',
            },
            {
              icon: AlertTriangle,
              title: 'Explicit Dealbreaker Alerts',
              body: 'Instantly flags clashes like Veg-only kitchens in India, Council Tax mixing in the UK, or 2 AM gaming vs 11 PM sleep.',
              color: 'text-amber-700 bg-amber-50',
            },
            {
              icon: ShieldCheck,
              title: 'Localized Trust Verification',
              body: `Supports ${countryConfig.verificationLabels.govId}, ${countryConfig.verificationLabels.workOrEdu}, and ${countryConfig.verificationLabels.localCheck}.`,
              color: 'text-emerald-700 bg-emerald-50',
            },
            {
              icon: FileCheck2,
              title: 'Digital Roommate Charter',
              body: `Generate a printable ${countryConfig.legalNorm.agreementTitle} with move-in deposit math before touching a key.`,
              color: 'text-indigo-700 bg-indigo-50',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <Card key={feat.title} className="p-5">
                <div
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl ${feat.color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3
                  className="mt-4 text-base font-extrabold text-[#171412]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5C5349]">
                  {feat.body}
                </p>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
