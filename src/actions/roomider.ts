'use server';

import { SEED_CANDIDATES } from '@/data/seedProfiles';
import { calculateCompatibility } from '@/lib/compatibility';
import { prisma } from '@/lib/prisma';
import { MeetupProposalItem, RoommateProfile } from '@/types/roomider';

export async function recordSwipeAction(params: {
  userProfile: RoommateProfile;
  candidateId: string;
  action: 'LIKE' | 'PASS' | 'SAVE';
}) {
  const candidate = SEED_CANDIDATES.find((c) => c.id === params.candidateId);
  if (!candidate) {
    return { ok: false as const, error: 'Candidate not found' };
  }

  const breakdown = calculateCompatibility(params.userProfile, candidate);
  const isMutualMatch =
    params.action === 'LIKE' &&
    (candidate.willMatchBack || breakdown.totalScore >= 70);

  // Persist to PostgreSQL via Prisma when DATABASE_URL is configured
  if (process.env.DATABASE_URL) {
    try {
      await prisma.swipe.upsert({
        where: {
          fromUserId_toUserId: {
            fromUserId: params.userProfile.id,
            toUserId: candidate.id,
          },
        },
        update: {
          action: params.action,
          compatibilityScore: breakdown.totalScore,
        },
        create: {
          fromUserId: params.userProfile.id,
          toUserId: candidate.id,
          action: params.action,
          compatibilityScore: breakdown.totalScore,
        },
      });
    } catch {
      // Graceful fallback when running locally without a live PostgreSQL server
    }
  }

  return {
    ok: true as const,
    candidateId: candidate.id,
    action: params.action,
    isMutualMatch,
    compatibilityScore: breakdown.totalScore,
    breakdown,
  };
}

export async function sendMatchMessageAction(params: {
  matchId: string;
  senderId: string;
  body: string;
}) {
  const clean = params.body.trim();
  if (!clean) {
    return { ok: false as const, error: 'Message cannot be empty' };
  }

  const timestamp = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return {
    ok: true as const,
    message: {
      id: `msg-${Date.now()}`,
      senderId: params.senderId,
      body: clean,
      timestamp,
    },
  };
}

export async function scheduleMeetupAction(params: {
  matchId: string;
  proposal: MeetupProposalItem;
}) {
  return {
    ok: true as const,
    matchId: params.matchId,
    proposal: { ...params.proposal, confirmed: true },
  };
}

export async function saveProfileAction(profile: RoommateProfile) {
  return {
    ok: true as const,
    savedAt: new Date().toISOString(),
    profile,
  };
}
