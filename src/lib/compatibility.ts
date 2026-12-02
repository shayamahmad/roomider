import { COUNTRY_CONFIGS } from '@/config/countries';
import {
  CompatibilityBreakdown,
  CompatibilityReason,
  RoommateProfile,
} from '@/types/roomider';
import {
  CHORE_LABELS,
  EXPENSE_LABELS,
  GUEST_LABELS,
  SLEEP_LABELS,
  SMOKING_LABELS,
  WORK_LABELS,
} from './utils';

/**
 * Weighted Roommate Compatibility Engine
 * - Hard Dealbreakers: 40 pts
 * - Daily Rhythm & Cleanliness: 35 pts
 * - Social & Financial Style: 25 pts
 */
export function calculateCompatibility(
  me: RoommateProfile,
  candidate: RoommateProfile
): CompatibilityBreakdown {
  const greenFlags: CompatibilityReason[] = [];
  const redFlags: CompatibilityReason[] = [];

  // =========================================================================
  // 1. HARD DEALBREAKERS (Weight: 40 points)
  // =========================================================================
  let dealbreakerScore = 40;

  // 1a. Budget Overlap (up to -12)
  const overlapMin = Math.max(me.budgetMin, candidate.budgetMin);
  const overlapMax = Math.min(me.budgetMax, candidate.budgetMax);
  if (overlapMin <= overlapMax) {
    greenFlags.push({
      category: 'Dealbreaker',
      label: 'Budget Overlap',
      detail: `Shared range around ${COUNTRY_CONFIGS[candidate.countryCode].currencySymbol}${Math.round(
        (overlapMin + overlapMax) / 2
      ).toLocaleString(COUNTRY_CONFIGS[candidate.countryCode].locale)}`,
    });
  } else {
    const gap = overlapMin - overlapMax;
    const penalty = gap > me.budgetMax * 0.25 ? 12 : 7;
    dealbreakerScore -= penalty;
    redFlags.push({
      category: 'Dealbreaker',
      label: 'Budget Mismatch',
      detail: 'Your target rent ranges do not overlap',
    });
  }

  // 1b. City & Neighborhood Overlap (up to -10)
  const sharedHoods = me.neighborhoods.filter((h) =>
    candidate.neighborhoods.includes(h)
  );
  if (me.city === candidate.city && sharedHoods.length > 0) {
    greenFlags.push({
      category: 'Dealbreaker',
      label: `Same Area (${sharedHoods[0]})`,
      detail: `Both targeting ${sharedHoods.join(', ')}`,
    });
  } else if (me.city === candidate.city) {
    dealbreakerScore -= 3;
    greenFlags.push({
      category: 'Dealbreaker',
      label: `Same City (${candidate.city})`,
      detail: 'Adjacent neighborhoods',
    });
  } else {
    dealbreakerScore -= 10;
    redFlags.push({
      category: 'Dealbreaker',
      label: 'Different City',
      detail: `You want ${me.city}; they are in ${candidate.city}`,
    });
  }

  // 1c. Smoking & Pets (up to -10)
  if (me.smokingPolicy === candidate.smokingPolicy) {
    greenFlags.push({
      category: 'Dealbreaker',
      label: 'Smoking Aligned',
      detail: SMOKING_LABELS[candidate.smokingPolicy],
    });
  } else if (
    me.smokingPolicy === 'non_smoker' &&
    candidate.smokingPolicy === 'smoker'
  ) {
    dealbreakerScore -= 10;
    redFlags.push({
      category: 'Dealbreaker',
      label: 'Smoking Dealbreaker',
      detail: 'Warning: You prefer 100% smoke-free, they are smoker-friendly indoors',
    });
  } else if (
    me.smokingPolicy === 'non_smoker' &&
    candidate.smokingPolicy === 'outside_only'
  ) {
    dealbreakerScore -= 4;
    redFlags.push({
      category: 'Dealbreaker',
      label: 'Balcony Smoke Boundary',
      detail: 'Confirm strict balcony-only smoking rule before move-in',
    });
  }

  if (
    (me.petPolicy === 'no_pets' && candidate.petPolicy === 'has_pet') ||
    (me.petPolicy === 'has_pet' && candidate.petPolicy === 'no_pets')
  ) {
    dealbreakerScore -= 9;
    redFlags.push({
      category: 'Dealbreaker',
      label: 'Pet Policy Conflict',
      detail:
        candidate.petPolicy === 'has_pet'
          ? 'Candidate has a pet while your profile says No Pets'
          : 'Candidate prefers a pet-free home',
    });
  } else if (me.petPolicy !== 'no_pets' && candidate.petPolicy !== 'no_pets') {
    greenFlags.push({
      category: 'Dealbreaker',
      label: 'Pet-Friendly Alignment',
      detail: 'Both happy sharing space with pets',
    });
  }

  // 1d. Country-Specific Dealbreakers (up to -12)
  const config = COUNTRY_CONFIGS[candidate.countryCode];
  for (const field of config.localizedHabits) {
    if (!field.isDealbreaker) continue;
    const myVal = me.countryHabits[field.key];
    const theirVal = candidate.countryHabits[field.key];
    if (!myVal || !theirVal) continue;

    if (myVal === theirVal) {
      greenFlags.push({
        category: 'Dealbreaker',
        label: field.label,
        detail: `Both selected "${theirVal}"`,
      });
    } else {
      // Check specific high-friction pairs
      const isHardClash =
        (field.key === 'diet' &&
          myVal === 'Veg Only' &&
          theirVal === 'Non-Veg Allowed') ||
        (field.key === 'kitchenRules' &&
          myVal.includes('Separate') &&
          theirVal.includes('Shared')) ||
        (field.key === 'weed420' &&
          myVal === 'Strict Non-420' &&
          theirVal === '420-Friendly') ||
        (field.key === 'councilTax' &&
          myVal.includes('Student') &&
          theirVal.includes('Working Professional')) ||
        (field.key === 'parking' &&
          myVal.includes('Garage') &&
          theirVal.includes('No Car'));

      if (isHardClash) {
        dealbreakerScore -= 8;
        redFlags.push({
          category: 'Dealbreaker',
          label: `${field.label} Alert`,
          detail: `You: ${myVal} vs Them: ${theirVal}`,
        });
      } else {
        dealbreakerScore -= 3;
      }
    }
  }

  dealbreakerScore = Math.max(0, Math.min(40, dealbreakerScore));

  // =========================================================================
  // 2. DAILY RHYTHM & CLEANLINESS (Weight: 35 points)
  // =========================================================================
  let rhythmScore = 35;

  // 2a. Sleep schedule alignment (up to -16)
  if (me.sleepSchedule === candidate.sleepSchedule) {
    greenFlags.push({
      category: 'Rhythm & Cleanliness',
      label: 'Sleep Sync',
      detail: `Both ${SLEEP_LABELS[candidate.sleepSchedule]}`,
    });
  } else if (
    (me.sleepSchedule === 'early_bird' &&
      candidate.sleepSchedule === 'night_owl') ||
    (me.sleepSchedule === 'night_owl' &&
      candidate.sleepSchedule === 'early_bird')
  ) {
    rhythmScore -= 16;
    redFlags.push({
      category: 'Rhythm & Cleanliness',
      label: '11 PM vs 2 AM Sleep Clash',
      detail: `You: ${SLEEP_LABELS[me.sleepSchedule]} · Them: ${SLEEP_LABELS[candidate.sleepSchedule]}`,
    });
  } else {
    rhythmScore -= 5;
  }

  // 2b. Cleanliness level delta 1..5 (up to -14)
  const cleanDelta = Math.abs(me.cleanlinessLevel - candidate.cleanlinessLevel);
  if (cleanDelta === 0) {
    greenFlags.push({
      category: 'Rhythm & Cleanliness',
      label: `Cleanliness ${candidate.cleanlinessLevel}/5 Match`,
      detail: 'Identical kitchen & common-area standards',
    });
  } else if (cleanDelta === 1) {
    rhythmScore -= 3;
    greenFlags.push({
      category: 'Rhythm & Cleanliness',
      label: 'Close Cleanliness Standards',
      detail: `${me.cleanlinessLevel}/5 vs ${candidate.cleanlinessLevel}/5`,
    });
  } else if (cleanDelta === 2) {
    rhythmScore -= 9;
    redFlags.push({
      category: 'Rhythm & Cleanliness',
      label: 'Cleanliness Gap',
      detail: `You rate ${me.cleanlinessLevel}/5 vs their ${candidate.cleanlinessLevel}/5`,
    });
  } else {
    rhythmScore -= 14;
    redFlags.push({
      category: 'Rhythm & Cleanliness',
      label: 'Major Hygiene Friction',
      detail: `High risk of sink & chore arguments (${me.cleanlinessLevel}/5 vs ${candidate.cleanlinessLevel}/5)`,
    });
  }

  // 2c. WFH noise compatibility (up to -5)
  if (me.workSchedule === 'wfh' && candidate.workSchedule === 'wfh') {
    rhythmScore -= 2;
    greenFlags.push({
      category: 'Rhythm & Cleanliness',
      label: 'Dual WFH Setup',
      detail: 'Confirm desk zones & call hours',
    });
  } else {
    greenFlags.push({
      category: 'Rhythm & Cleanliness',
      label: 'Daytime Space Harmony',
      detail: `${WORK_LABELS[me.workSchedule]} + ${WORK_LABELS[candidate.workSchedule]}`,
    });
  }

  rhythmScore = Math.max(0, Math.min(35, rhythmScore));

  // =========================================================================
  // 3. SOCIAL & FINANCIAL STYLE (Weight: 25 points)
  // =========================================================================
  let socialFinanceScore = 25;

  // 3a. Guest policy (up to -12)
  const guestOrder: Record<string, number> = { rare: 0, weekends: 1, frequent: 2 };
  const guestDiff = Math.abs(
    guestOrder[me.guestFrequency] - guestOrder[candidate.guestFrequency]
  );
  if (guestDiff === 0) {
    greenFlags.push({
      category: 'Social & Finance',
      label: 'Guest Policy Sync',
      detail: GUEST_LABELS[candidate.guestFrequency],
    });
  } else if (guestDiff === 2) {
    socialFinanceScore -= 12;
    redFlags.push({
      category: 'Social & Finance',
      label: 'Guest Vibe Clash',
      detail: `Warning: You prefer "${GUEST_LABELS[me.guestFrequency]}", they want "${GUEST_LABELS[candidate.guestFrequency]}"`,
    });
  } else {
    socialFinanceScore -= 4;
  }

  // 3b. Expense splitting (up to -7)
  if (me.expenseStyle === candidate.expenseStyle) {
    greenFlags.push({
      category: 'Social & Finance',
      label: 'Bill Splitting Sync',
      detail: EXPENSE_LABELS[candidate.expenseStyle],
    });
  } else {
    socialFinanceScore -= 4;
  }

  // 3c. Chore style (up to -6)
  if (me.choreStyle === candidate.choreStyle) {
    greenFlags.push({
      category: 'Social & Finance',
      label: 'Chore System Aligned',
      detail: CHORE_LABELS[candidate.choreStyle],
    });
  } else if (
    (me.choreStyle === 'daily_zero' && candidate.choreStyle === 'relaxed') ||
    (me.choreStyle === 'relaxed' && candidate.choreStyle === 'daily_zero')
  ) {
    socialFinanceScore -= 6;
    redFlags.push({
      category: 'Social & Finance',
      label: 'Chore Style Friction',
      detail: `${CHORE_LABELS[me.choreStyle]} vs ${CHORE_LABELS[candidate.choreStyle]}`,
    });
  } else {
    socialFinanceScore -= 2;
  }

  socialFinanceScore = Math.max(0, Math.min(25, socialFinanceScore));

  const totalScore = Math.max(
    12,
    Math.min(99, dealbreakerScore + rhythmScore + socialFinanceScore)
  );

  let verdict: CompatibilityBreakdown['verdict'] = 'Discuss Rules';
  if (totalScore >= 85) verdict = 'Ideal Match';
  else if (totalScore >= 70) verdict = 'Strong Fit';
  else if (totalScore < 54) verdict = 'High Friction';

  return {
    totalScore,
    dealbreakerScore,
    rhythmScore,
    socialFinanceScore,
    verdict,
    greenFlags: greenFlags.slice(0, 5),
    redFlags: redFlags.slice(0, 4),
  };
}
