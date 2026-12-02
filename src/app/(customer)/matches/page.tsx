'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Calculator,
  Calendar,
  CheckCircle2,
  Coffee,
  Download,
  FileCheck2,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge, Card } from '@/components/ui/primitives';
import { convertPeriodAmount, formatMoney } from '@/config/countries';
import { useRoomider } from '@/context/RoomiderContext';
import { calculateCompatibility } from '@/lib/compatibility';
import { CHORE_LABELS, EXPENSE_LABELS, GUEST_LABELS, SLEEP_LABELS } from '@/lib/utils';

function MatchesContent() {
  const searchParams = useSearchParams();
  const requestedChat = searchParams.get('chat');

  const {
    countryCode,
    countryConfig,
    billingPeriod,
    setBillingPeriod,
    userProfile,
    candidates,
    matchedIds,
    messagesByMatch,
    meetupsByMatch,
    charterSignedIds,
    sendMessage,
    scheduleMeetup,
    signCharter,
  } = useRoomider();

  const localMatches = candidates.filter((c) => matchedIds.includes(c.id));
  const [selectedId, setSelectedId] = useState<string | null>(
    requestedChat ?? localMatches[0]?.id ?? null
  );

  useEffect(() => {
    if (requestedChat && localMatches.some((m) => m.id === requestedChat)) {
      setSelectedId(requestedChat);
    } else if (!localMatches.some((m) => m.id === selectedId)) {
      setSelectedId(localMatches[0]?.id ?? null);
    }
  }, [requestedChat, countryCode, localMatches, selectedId]);

  const activeMatch =
    localMatches.find((m) => m.id === selectedId) ?? localMatches[0] ?? null;

  const [draft, setDraft] = useState('');
  const [showMeetup, setShowMeetup] = useState(false);
  const [meetupType, setMeetupType] = useState<
    'Coffee Vibe Check' | 'Flat Walkthrough' | 'Video Call'
  >('Coffee Vibe Check');
  const [meetupSpot, setMeetupSpot] = useState('');
  const [meetupDate, setMeetupDate] = useState('This Saturday');
  const [meetupTime, setMeetupTime] = useState('11:00 AM');

  // Move-In Cost Calculator state
  const defaultRent = activeMatch
    ? activeMatch.listing?.rentAmount ??
      Math.round((activeMatch.budgetMin + activeMatch.budgetMax) / 2)
    : userProfile.budgetMax;
  const [rentInput, setRentInput] = useState<number>(defaultRent);
  const [depositUnits, setDepositUnits] = useState<number>(
    activeMatch?.listing?.depositUnits ?? countryConfig.defaultDepositUnits
  );
  const [setupCostPerPerson, setSetupCostPerPerson] = useState<number>(
    countryCode === 'IN' ? 4000 : countryCode === 'AU' ? 250 : 200
  );

  useEffect(() => {
    setRentInput(defaultRent);
    setDepositUnits(
      activeMatch?.listing?.depositUnits ?? countryConfig.defaultDepositUnits
    );
    setSetupCostPerPerson(
      countryCode === 'IN' ? 4000 : countryCode === 'AU' ? 250 : 200
    );
  }, [activeMatch?.id, countryCode, countryConfig.defaultDepositUnits, defaultRent]);

  // Charter Modal
  const [charterOpen, setCharterOpen] = useState(false);

  // Move-in cost math based on country rules
  const monthlyEquivalent = convertPeriodAmount(
    rentInput,
    countryConfig.defaultBillingPeriod,
    'monthly'
  );
  const weeklyEquivalent = convertPeriodAmount(
    rentInput,
    countryConfig.defaultBillingPeriod,
    'weekly'
  );
  const depositTotal =
    countryConfig.depositUnit === 'weeks'
      ? weeklyEquivalent * depositUnits
      : monthlyEquivalent * depositUnits;

  // US includes Last Month if 2+ units; AU includes 2 weeks rent advance
  const firstPeriodDue =
    countryCode === 'AU' ? weeklyEquivalent * 2 : rentInput;
  const totalMoveIn = firstPeriodDue + depositTotal + setupCostPerPerson;

  const activeMessages = activeMatch
    ? messagesByMatch[activeMatch.id] ?? []
    : [];
  const activeMeetup = activeMatch ? meetupsByMatch[activeMatch.id] : undefined;
  const activeScore = activeMatch
    ? calculateCompatibility(userProfile, activeMatch).totalScore
    : 0;

  const handleSend = async (text?: string) => {
    const body = (text ?? draft).trim();
    if (!body || !activeMatch) return;
    await sendMessage(activeMatch.id, body);
    if (!text) setDraft('');
  };

  const handleDownloadCharter = () => {
    if (!activeMatch) return;
    const lines = [
      countryConfig.legalNorm.agreementTitle.toUpperCase(),
      `Generated via Roomider · Compatibility Score: ${activeScore}%`,
      `============================================================`,
      `Co-Tenants: ${userProfile.name} & ${activeMatch.name}`,
      `City / Area: ${activeMatch.city} (${activeMatch.neighborhoods[0]})`,
      `Lease Norm: ${countryConfig.legalNorm.standardTerm}`,
      `Notice Period: ${countryConfig.legalNorm.noticePeriod}`,
      `Per-Person Rent: ${formatMoney(rentInput, countryConfig)} / ${
        countryConfig.defaultBillingPeriod === 'weekly' ? 'week' : 'month'
      }`,
      `${countryConfig.depositLabel}: ${formatMoney(depositTotal, countryConfig)} (${depositUnits} ${countryConfig.depositUnit})`,
      ``,
      `1. SHARED HOUSE RULES`,
      `- Sleep & Quiet Hours: ${SLEEP_LABELS[userProfile.sleepSchedule]} & ${SLEEP_LABELS[activeMatch.sleepSchedule]}`,
      `- Chore System: ${CHORE_LABELS[activeMatch.choreStyle]}`,
      `- Guests Policy: ${GUEST_LABELS[activeMatch.guestFrequency]}`,
      `- Expense Splitting: ${EXPENSE_LABELS[activeMatch.expenseStyle]}`,
      ``,
      `2. LOCAL ${countryConfig.name.toUpperCase()} CLAUSES`,
      ...countryConfig.legalNorm.localClauses.map((c, idx) => `${idx + 1}. ${c}`),
      ``,
      `3. DEPOSIT PROTECTION`,
      countryConfig.legalNorm.depositAuthorityNote,
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Roomider-Charter-${countryCode}-${activeMatch.name.replace(/\s+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (localMatches.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <Card className="p-10">
          <Sparkles className="mx-auto h-10 w-10 text-[#E85D3F]" />
          <h1
            className="mt-3 text-2xl font-extrabold text-[#171412]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            No {countryConfig.name} matches yet
          </h1>
          <p className="mt-2 text-sm text-[#6B6257]">
            Swipe right on compatible flatmates in the Discovery Feed to unlock chat,
            move-in cost math, and the digital Roommate Charter.
          </p>
          <Link
            href="/discover"
            className="mt-6 inline-flex rounded-2xl bg-[#E85D3F] px-6 py-3 text-xs font-bold text-white"
          >
            Go to Discovery Feed
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="emerald">
            {localMatches.length} Mutual Matches in {countryConfig.name}
          </Badge>
          <h1
            className="mt-2 text-3xl font-extrabold tracking-tight text-[#171412]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Chat & Move-In Toolkit
          </h1>
        </div>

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
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Match List + Chat */}
        <Card className="flex flex-col overflow-hidden lg:col-span-7">
          {/* Match Tabs */}
          <div className="flex gap-2 overflow-x-auto border-b border-[#EAE2D6] bg-[#FAF8F5] p-3">
            {localMatches.map((m) => {
              const selected = activeMatch?.id === m.id;
              const score = calculateCompatibility(userProfile, m).totalScore;
              return (
                <button
                  key={m.id}
                  onClick={() => setSelectedId(m.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-2xl border px-3.5 py-2 text-left transition-all ${
                    selected
                      ? 'border-[#E85D3F] bg-white shadow-2xs'
                      : 'border-[#E5DDD0] bg-white/60'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${m.avatarGradient} text-xs font-extrabold`}
                    style={{ color: m.avatarAccent }}
                  >
                    {m.avatarInitials}
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-[#171412]">
                      {m.name}
                    </div>
                    <div className="font-mono-num text-[10px] font-bold text-emerald-700">
                      {score}% Match
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {activeMatch && (
            <>
              {/* Chat Header + Vibe Check Scheduler Trigger */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE2D6] bg-white px-5 py-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-base font-extrabold text-[#171412]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {activeMatch.name}
                    </span>
                    <Badge variant="emerald">
                      <ShieldCheck className="h-3 w-3" />
                      {countryConfig.verificationLabels.govId}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-[#6B6257]">
                    {activeMatch.city} · {activeMatch.responseTime}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowMeetup((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#171412] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#E85D3F]"
                  >
                    <Coffee className="h-3.5 w-3.5" />
                    <span>Schedule Meet</span>
                  </button>
                  <button
                    onClick={() => setCharterOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD4C7] bg-white px-3.5 py-1.5 text-xs font-bold text-[#171412] hover:bg-[#FAF8F5]"
                  >
                    <FileCheck2 className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Charter</span>
                  </button>
                </div>
              </div>

              {/* Meetup Scheduler Drawer */}
              {showMeetup && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await scheduleMeetup(activeMatch.id, {
                      type: meetupType,
                      spot:
                        meetupType === 'Video Call'
                          ? 'Roomider Video Room'
                          : meetupSpot || `${activeMatch.neighborhoods[0]} Cafe`,
                      date: meetupDate,
                      time: meetupTime,
                      confirmed: true,
                    });
                    setShowMeetup(false);
                  }}
                  className="border-b border-[#EAE2D6] bg-[#FFF8F5] p-4"
                >
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#171412]">
                    <Calendar className="h-4 w-4 text-[#E85D3F]" />
                    Book Coffee / Flat Walkthrough / Video Vibe Check
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <select
                      value={meetupType}
                      onChange={(e) =>
                        setMeetupType(e.target.value as typeof meetupType)
                      }
                      className="rounded-xl border border-[#DDD4C7] bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="Coffee Vibe Check">Coffee Vibe Check</option>
                      <option value="Flat Walkthrough">Flat Walkthrough</option>
                      <option value="Video Call">Video Call</option>
                    </select>
                    <input
                      type="text"
                      value={meetupDate}
                      onChange={(e) => setMeetupDate(e.target.value)}
                      className="rounded-xl border border-[#DDD4C7] bg-white px-3 py-2 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={meetupTime}
                      onChange={(e) => setMeetupTime(e.target.value)}
                      className="rounded-xl border border-[#DDD4C7] bg-white px-3 py-2 text-xs font-semibold"
                    />
                  </div>
                  {meetupType !== 'Video Call' && (
                    <input
                      type="text"
                      value={meetupSpot}
                      onChange={(e) => setMeetupSpot(e.target.value)}
                      placeholder={`Cafe or flat spot in ${activeMatch.neighborhoods[0]}`}
                      className="mt-2 w-full rounded-xl border border-[#DDD4C7] bg-white px-3 py-2 text-xs font-semibold"
                    />
                  )}
                  <button
                    type="submit"
                    className="mt-2.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
                  >
                    Confirm Meetup Invite
                  </button>
                </form>
              )}

              {activeMeetup && (
                <div className="flex items-center justify-between border-b border-emerald-200 bg-emerald-50 px-5 py-2 text-xs font-semibold text-emerald-800">
                  <span>
                    Scheduled: {activeMeetup.type} · {activeMeetup.date} at{' '}
                    {activeMeetup.time} ({activeMeetup.spot})
                  </span>
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              )}

              {/* Messages */}
              <div className="h-80 space-y-3 overflow-y-auto bg-[#FAF8F5] p-5">
                {activeMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${
                      msg.senderId === 'me'
                        ? 'justify-end'
                        : msg.senderId === 'system'
                        ? 'justify-center'
                        : 'justify-start'
                    }`}
                  >
                    {msg.senderId === 'system' ? (
                      <span className="rounded-full bg-[#EDE6DA] px-3 py-1 text-[11px] font-semibold text-[#5C5349]">
                        {msg.body}
                      </span>
                    ) : (
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                          msg.senderId === 'me'
                            ? 'bg-[#171412] text-white'
                            : 'border border-[#E5DDD0] bg-white text-[#171412]'
                        }`}
                      >
                        <p>{msg.body}</p>
                        <span className="mt-1 block text-[10px] opacity-60">
                          {msg.timestamp}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Icebreakers & Input */}
              <div className="border-t border-[#EAE2D6] bg-white p-4">
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {activeMatch.icebreakers.map((ice) => (
                    <button
                      key={ice}
                      onClick={() => handleSend(ice)}
                      className="rounded-full border border-[#E5DDD0] bg-[#FAF8F5] px-3 py-1 text-[11px] font-semibold text-[#4A423A] hover:border-[#E85D3F]"
                    >
                      {ice}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message ${activeMatch.name}...`}
                    className="flex-1 rounded-2xl border border-[#DDD4C7] bg-[#FAF8F5] px-4 py-2.5 text-xs font-medium focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E85D3F] text-white"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </>
          )}
        </Card>

        {/* Right: Move-In Cost Calculator + Digital Roommate Charter */}
        <div className="space-y-5 lg:col-span-5">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-[#E85D3F]" />
                <h2
                  className="text-lg font-extrabold text-[#171412]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {countryConfig.name} Move-In Calculator
                </h2>
              </div>
              <Badge variant="indigo">{countryConfig.currencyCode}</Badge>
            </div>
            <p className="mt-1 text-xs text-[#6B6257]">
              {countryConfig.upfrontFormulaNote}
            </p>

            <div className="mt-4 space-y-3.5">
              <div>
                <div className="flex justify-between text-xs font-bold">
                  <span>
                    Per-Person Rent (
                    {countryConfig.defaultBillingPeriod === 'weekly'
                      ? 'Weekly'
                      : 'Monthly'}
                    )
                  </span>
                  <span className="font-mono-num">
                    {formatMoney(rentInput, countryConfig)}
                  </span>
                </div>
                <input
                  type="range"
                  min={countryConfig.budgetPresets.min}
                  max={countryConfig.budgetPresets.max}
                  step={countryConfig.budgetPresets.step}
                  value={rentInput}
                  onChange={(e) => setRentInput(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[#E85D3F]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold">
                  <span>{countryConfig.depositLabel}</span>
                  <span className="font-mono-num">
                    {depositUnits} {countryConfig.depositUnit}
                  </span>
                </div>
                <input
                  type="range"
                  min={countryConfig.depositMin}
                  max={countryConfig.depositMax}
                  step={1}
                  value={depositUnits}
                  onChange={(e) => setDepositUnits(Number(e.target.value))}
                  className="mt-1.5 w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold">
                  <span>Setup / WiFi / Kitchen Split</span>
                  <span className="font-mono-num">
                    {formatMoney(setupCostPerPerson, countryConfig)}
                  </span>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-[#EAE2D6] bg-[#FAF8F5] p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#5C5349]">
                    {countryCode === 'AU'
                      ? '2-Week Rent Advance'
                      : '1st Rent Installment'}
                  </span>
                  <span className="font-mono-num font-bold">
                    {formatMoney(firstPeriodDue, countryConfig)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5C5349]">
                    {countryConfig.depositLabel}
                  </span>
                  <span className="font-mono-num font-bold">
                    {formatMoney(depositTotal, countryConfig)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5C5349]">Move-In Setup Share</span>
                  <span className="font-mono-num font-bold">
                    {formatMoney(setupCostPerPerson, countryConfig)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#DDD4C7] pt-2 text-sm font-extrabold text-[#171412]">
                  <span>Total Upfront Per Person</span>
                  <span className="font-mono-num text-[#E85D3F]">
                    {formatMoney(totalMoveIn, countryConfig)}
                  </span>
                </div>
                {countryConfig.supportsBillingToggle && (
                  <div className="text-[11px] text-[#6B6257]">
                    Equivalent:{' '}
                    {formatMoney(
                      billingPeriod === 'weekly'
                        ? weeklyEquivalent
                        : monthlyEquivalent,
                      countryConfig
                    )}
                    /{billingPeriod === 'weekly' ? 'wk' : 'mo'}
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Charter Card */}
          {activeMatch && (
            <Card className="border-[#171412] bg-[#171412] p-5 text-white">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF9B82]">
                  <FileCheck2 className="h-4 w-4" />
                  Digital Roommate Charter
                </span>
                {charterSignedIds.includes(activeMatch.id) && (
                  <Badge variant="emerald">Signed</Badge>
                )}
              </div>
              <h3
                className="mt-2 text-lg font-extrabold"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {countryConfig.legalNorm.agreementTitle}
              </h3>
              <p className="mt-1 text-xs text-[#C8BFB3]">
                Plain-English house pact covering {countryConfig.legalNorm.standardTerm},{' '}
                {countryConfig.legalNorm.noticePeriod}, utility splits, chores & guests.
              </p>

              <button
                onClick={() => setCharterOpen(true)}
                className="mt-4 w-full rounded-2xl bg-[#E85D3F] py-3 text-xs font-bold text-white hover:bg-[#D44C2F]"
              >
                Generate & Preview Roommate Charter
              </button>
            </Card>
          )}
        </div>
      </div>

      {/* Printable / Downloadable Roommate Agreement Modal */}
      {charterOpen && activeMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171412]/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="no-print flex items-center justify-between border-b border-[#EAE2D6] pb-4">
              <Badge variant="indigo">{countryConfig.name} Tenancy Charter</Badge>
              <button
                onClick={() => setCharterOpen(false)}
                className="rounded-full p-1.5 hover:bg-[#F4EFE6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <h2
                className="text-2xl font-extrabold text-[#171412]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {countryConfig.legalNorm.agreementTitle}
              </h2>
              <p className="text-xs text-[#5C5349]">
                Between <strong>{userProfile.name}</strong> &{' '}
                <strong>{activeMatch.name}</strong> · {activeMatch.city} (
                {activeMatch.neighborhoods[0]}) · Compatibility:{' '}
                <strong>{activeScore}%</strong>
              </p>

              <div className="grid gap-3 rounded-2xl border border-[#EAE2D6] bg-[#FAF8F5] p-4 text-xs sm:grid-cols-2">
                <div>
                  <strong>Standard Term:</strong>{' '}
                  {countryConfig.legalNorm.standardTerm}
                </div>
                <div>
                  <strong>Notice Period:</strong>{' '}
                  {countryConfig.legalNorm.noticePeriod}
                </div>
                <div>
                  <strong>Per-Person Rent:</strong>{' '}
                  {formatMoney(rentInput, countryConfig)}
                </div>
                <div>
                  <strong>{countryConfig.depositLabel}:</strong>{' '}
                  {formatMoney(depositTotal, countryConfig)} ({depositUnits}{' '}
                  {countryConfig.depositUnit})
                </div>
              </div>

              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6B6257]">
                  Agreed House Rules
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-[#171412]">
                  <li>
                    • <strong>Sleep & Quiet Hours:</strong>{' '}
                    {SLEEP_LABELS[userProfile.sleepSchedule]} /{' '}
                    {SLEEP_LABELS[activeMatch.sleepSchedule]}
                  </li>
                  <li>
                    • <strong>Chores:</strong> {CHORE_LABELS[activeMatch.choreStyle]}
                  </li>
                  <li>
                    • <strong>Guests:</strong>{' '}
                    {GUEST_LABELS[activeMatch.guestFrequency]}
                  </li>
                  <li>
                    • <strong>Expenses:</strong>{' '}
                    {EXPENSE_LABELS[activeMatch.expenseStyle]}
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6B6257]">
                  Local {countryConfig.name} Tenancy Clauses
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-[#4A423A]">
                  {countryConfig.legalNorm.localClauses.map((clause, idx) => (
                    <li key={idx}>
                      {idx + 1}. {clause}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                <strong>Deposit Protection:</strong>{' '}
                {countryConfig.legalNorm.depositAuthorityNote}
              </div>
            </div>

            <div className="no-print mt-6 flex flex-wrap gap-2.5 border-t border-[#EAE2D6] pt-4">
              <button
                onClick={() => signCharter(activeMatch.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white"
              >
                <CheckCircle2 className="h-4 w-4" />
                {charterSignedIds.includes(activeMatch.id)
                  ? 'Charter Digitally Signed ✓'
                  : 'Sign Charter'}
              </button>
              <button
                onClick={handleDownloadCharter}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#171412] px-4 py-2.5 text-xs font-bold text-white"
              >
                <Download className="h-4 w-4" />
                Download .TXT
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD4C7] px-4 py-2.5 text-xs font-bold text-[#171412]"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MatchesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-[#6B6257]">
          Loading matches...
        </div>
      }
    >
      <MatchesContent />
    </Suspense>
  );
}
