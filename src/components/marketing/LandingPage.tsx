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
  LayoutDashboard,
  LogIn,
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
import { useAuth } from '@/components/auth/AuthProvider';
import { useRoomider } from '@/context/RoomiderContext';
import { calculateCompatibility } from '@/lib/compatibility';
import { INTENT_LABELS, SLEEP_LABELS } from '@/lib/utils';

export default function LandingPage() {
  const {
    countryCode,
    setCountryCode,
    countryConfig,
    billingPeriod,
    setBillingPeriod,
    userProfile,
    candidates,
  } = useRoomider();

  // Logged out: the buttons lead to sign up / sign in.  Logged in: dashboard / profile.
  // Change the href and label values below to rename a button or point it somewhere else.
  const { user } = useAuth();
  const primaryBtn = user
    ? { href: '/dashboard', label: 'Go to Dashboard', Icon: LayoutDashboard }
    : { href: '/sign-up', label: 'Get started free', Icon: Compass };
  const secondaryBtn = user
    ? { href: '/profile', label: 'Build Your Lifestyle Profile', Icon: SlidersHorizontal }
    : { href: '/sign-in', label: 'Sign in', Icon: LogIn };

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
                  href={primaryBtn.href}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#E85D3F] px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-[#E85D3F]/20 transition-all hover:-translate-y-0.5 hover:bg-[#D44C2F]"
                >
                  <primaryBtn.Icon className="h-4 w-4" />
                  <span>{primaryBtn.label}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  href={secondaryBtn.href}
                  className="inline-flex items-center gap-2 rounded-2xl border border-[#D8CFC2] bg-white px-5 py-3.5 text-sm font-bold text-[#171412] transition-all hover:border-[#171412]"
                >
                  <secondaryBtn.Icon className="h-4 w-4 text-indigo-600" />
                  <span>{secondaryBtn.label}</span>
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

            {/* Right Column: Roomider hero image (file: public/main.png) */}
            <div className="flex items-center justify-center lg:col-span-6">
              <div className="relative w-full max-w-[700px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/main.png"
                  alt="Roomider - Find your compatible flatmates"
                  className="h-auto w-full object-contain"
                />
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