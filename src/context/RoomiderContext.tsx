'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  recordSwipeAction,
  scheduleMeetupAction,
  sendMatchMessageAction,
} from '@/app/actions/roomider';
import { COUNTRY_CONFIGS, CountryConfig } from '@/config/countries';
import { DEFAULT_USER_BY_COUNTRY, SEED_CANDIDATES } from '@/data/seedProfiles';
import { calculateCompatibility } from '@/lib/compatibility';
import {
  ChatMessageItem,
  CountryCode,
  MeetupProposalItem,
  RoommateProfile,
} from '@/types/roomider';

interface RoomiderContextValue {
  countryCode: CountryCode;
  countryConfig: CountryConfig;
  billingPeriod: 'monthly' | 'weekly';
  setCountryCode: (code: CountryCode) => void;
  setBillingPeriod: (period: 'monthly' | 'weekly') => void;
  userProfile: RoommateProfile;
  updateUserProfile: (updated: RoommateProfile) => void;
  candidates: RoommateProfile[];
  matchedIds: string[];
  passedIds: string[];
  savedIds: string[];
  messagesByMatch: Record<string, ChatMessageItem[]>;
  meetupsByMatch: Record<string, MeetupProposalItem>;
  charterSignedIds: string[];
  swipeCandidate: (
    candidateId: string,
    action: 'LIKE' | 'PASS' | 'SAVE'
  ) => Promise<{ isMutualMatch: boolean; score: number }>;
  resetDeck: () => void;
  sendMessage: (matchId: string, body: string) => Promise<void>;
  scheduleMeetup: (matchId: string, proposal: MeetupProposalItem) => Promise<void>;
  signCharter: (matchId: string) => void;
}

const RoomiderContext = createContext<RoomiderContextValue | null>(null);

const INITIAL_MESSAGES: Record<string, ChatMessageItem[]> = {
  'in-aarav': [
    {
      id: 'init-1',
      senderId: 'in-aarav',
      body: 'Hey! Saw we both matched on 11 PM lights-out and Veg-only kitchen rules. Want to grab coffee on 100ft Rd before checking the 2BHK?',
      timestamp: '10:15 AM',
    },
  ],
  'us-maya': [
    {
      id: 'init-2',
      senderId: 'us-maya',
      body: 'Hi! 780 credit + 40x ready here. Let me know if you want to tour the Bedford Ave 2-bed this weekend!',
      timestamp: '11:02 AM',
    },
  ],
  'uk-clara': [
    {
      id: 'init-3',
      senderId: 'uk-clara',
      body: 'Hey! Both working professionals so Council Tax splits cleanly. Free for a quick flat viewing this week?',
      timestamp: '09:40 AM',
    },
  ],
  'au-chloe': [
    {
      id: 'init-4',
      senderId: 'au-chloe',
      body: 'G’day! Loved that we’re aligned on the Surry Hills terrace and eco AC. Fancy a flat white this Saturday?',
      timestamp: '08:50 AM',
    },
  ],
};

export function RoomiderProvider({ children }: { children: React.ReactNode }) {
  const [countryCode, setCountryState] = useState<CountryCode>('IN');
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'weekly'>(
    COUNTRY_CONFIGS.IN.defaultBillingPeriod
  );
  const [profilesByCountry, setProfilesByCountry] = useState<
    Record<CountryCode, RoommateProfile>
  >(DEFAULT_USER_BY_COUNTRY);
  const [matchedIds, setMatchedIds] = useState<string[]>([
    'in-aarav',
    'us-maya',
    'uk-clara',
    'au-chloe',
  ]);
  const [passedIds, setPassedIds] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [messagesByMatch, setMessagesByMatch] =
    useState<Record<string, ChatMessageItem[]>>(INITIAL_MESSAGES);
  const [meetupsByMatch, setMeetupsByMatch] = useState<
    Record<string, MeetupProposalItem>
  >({});
  const [charterSignedIds, setCharterSignedIds] = useState<string[]>([]);

  // Hydrate country & custom profile from URL query or localStorage
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlCountry = params.get('country')?.toUpperCase() as
        | CountryCode
        | undefined;
      const storedCountry = localStorage.getItem('roomider_country') as
        | CountryCode
        | null;
      const chosen =
        urlCountry && COUNTRY_CONFIGS[urlCountry]
          ? urlCountry
          : storedCountry && COUNTRY_CONFIGS[storedCountry]
          ? storedCountry
          : 'IN';
      setCountryState(chosen);
      setBillingPeriod(COUNTRY_CONFIGS[chosen].defaultBillingPeriod);

      const savedProfiles = localStorage.getItem('roomider_profiles_map');
      if (savedProfiles) {
        setProfilesByCountry(JSON.parse(savedProfiles));
      }
      const savedMatches = localStorage.getItem('roomider_matched_ids');
      if (savedMatches) {
        setMatchedIds(JSON.parse(savedMatches));
      }
    } catch {
      // Ignore storage parse errors
    }
  }, []);

  const setCountryCode = (code: CountryCode) => {
    setCountryState(code);
    setBillingPeriod(COUNTRY_CONFIGS[code].defaultBillingPeriod);
    try {
      localStorage.setItem('roomider_country', code);
    } catch {
      // Ignore storage errors
    }
  };

  const userProfile = profilesByCountry[countryCode];

  const updateUserProfile = (updated: RoommateProfile) => {
    setProfilesByCountry((prev) => {
      const next = { ...prev, [countryCode]: updated };
      try {
        localStorage.setItem('roomider_profiles_map', JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const countryConfig = COUNTRY_CONFIGS[countryCode];
  const candidates = SEED_CANDIDATES.filter((c) => c.countryCode === countryCode);

  const swipeCandidate = async (
    candidateId: string,
    action: 'LIKE' | 'PASS' | 'SAVE'
  ) => {
    if (action === 'SAVE') {
      setSavedIds((prev) =>
        prev.includes(candidateId)
          ? prev.filter((id) => id !== candidateId)
          : [...prev, candidateId]
      );
      return { isMutualMatch: false, score: 0 };
    }

    const candidate = SEED_CANDIDATES.find((c) => c.id === candidateId);
    const fallbackScore = candidate
      ? calculateCompatibility(userProfile, candidate).totalScore
      : 75;

    const result = await recordSwipeAction({
      userProfile,
      candidateId,
      action,
    });

    if (action === 'PASS') {
      setPassedIds((prev) => (prev.includes(candidateId) ? prev : [...prev, candidateId]));
      return { isMutualMatch: false, score: fallbackScore };
    }

    const isMutual = result.ok ? result.isMutualMatch : true;
    const score = result.ok ? result.compatibilityScore : fallbackScore;

    if (isMutual) {
      setMatchedIds((prev) => {
        const next = prev.includes(candidateId) ? prev : [candidateId, ...prev];
        try {
          localStorage.setItem('roomider_matched_ids', JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
      if (candidate) {
        setMessagesByMatch((prev) => {
          if (prev[candidateId]?.length) return prev;
          return {
            ...prev,
            [candidateId]: [
              {
                id: `sys-${Date.now()}`,
                senderId: 'system',
                body: `${score}% Compatibility Match · Verified in ${countryConfig.name}`,
                timestamp: 'Now',
              },
              {
                id: `hello-${Date.now()}`,
                senderId: candidateId,
                body: `Hey ${userProfile.name}! Excited we matched on ${candidate.neighborhoods[0]}. ${
                  candidate.icebreakers[0] ?? 'Want to do a quick vibe check?'
                }`,
                timestamp: 'Just now',
              },
            ],
          };
        });
      }
    } else {
      setPassedIds((prev) => (prev.includes(candidateId) ? prev : [...prev, candidateId]));
    }

    return { isMutualMatch: isMutual, score };
  };

  const resetDeck = () => {
    setPassedIds([]);
  };

  const sendMessage = async (matchId: string, body: string) => {
    const res = await sendMatchMessageAction({
      matchId,
      senderId: 'me',
      body,
    });
    if (!res.ok) return;

    setMessagesByMatch((prev) => ({
      ...prev,
      [matchId]: [...(prev[matchId] ?? []), res.message],
    }));

    const candidate = SEED_CANDIDATES.find((c) => c.id === matchId);
    if (candidate) {
      setTimeout(() => {
        setMessagesByMatch((prev) => ({
          ...prev,
          [matchId]: [
            ...(prev[matchId] ?? []),
            {
              id: `reply-${Date.now()}`,
              senderId: matchId,
              body: `Sounds great! Let’s lock a quick coffee or video tour first, and review the ${countryConfig.legalNorm.standardTerm} charter together.`,
              timestamp: 'Just now',
            },
          ],
        }));
      }, 650);
    }
  };

  const scheduleMeetup = async (matchId: string, proposal: MeetupProposalItem) => {
    const res = await scheduleMeetupAction({ matchId, proposal });
    if (!res.ok) return;
    setMeetupsByMatch((prev) => ({ ...prev, [matchId]: res.proposal }));
    setMessagesByMatch((prev) => ({
      ...prev,
      [matchId]: [
        ...(prev[matchId] ?? []),
        {
          id: `meet-${Date.now()}`,
          senderId: 'system',
          body: `Confirmed ${proposal.type} · ${proposal.date} at ${proposal.time} (${proposal.spot})`,
          timestamp: 'Now',
        },
      ],
    }));
  };

  const signCharter = (matchId: string) => {
    setCharterSignedIds((prev) =>
      prev.includes(matchId) ? prev : [...prev, matchId]
    );
  };

  return (
    <RoomiderContext.Provider
      value={{
        countryCode,
        countryConfig,
        billingPeriod,
        setCountryCode,
        setBillingPeriod,
        userProfile,
        updateUserProfile,
        candidates,
        matchedIds,
        passedIds,
        savedIds,
        messagesByMatch,
        meetupsByMatch,
        charterSignedIds,
        swipeCandidate,
        resetDeck,
        sendMessage,
        scheduleMeetup,
        signCharter,
      }}
    >
      {children}
    </RoomiderContext.Provider>
  );
}

export function useRoomider() {
  const ctx = useContext(RoomiderContext);
  if (!ctx) throw new Error('useRoomider must be used inside RoomiderProvider');
  return ctx;
}
