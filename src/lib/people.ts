import { COUNTRY_CONFIGS } from '@/config/countries';
import { calculateCompatibility } from '@/lib/compatibility';
import {
  CHORE_LABELS,
  EXPENSE_LABELS,
  INTENT_LABELS,
  GUEST_LABELS,
  PET_LABELS,
  SLEEP_LABELS,
  SMOKING_LABELS,
  WORK_LABELS,
} from '@/lib/utils';
import type {
  CompatibilityBreakdown,
  CountryCode,
  Gender,
  HingePrompt,
  IntentType,
  RoommateProfile,
} from '@/types/roomider';
import type { Person, TrustBadges } from '@/types/social';

/** A row of the `profiles` table, as selected by the social server actions. */
export type ProfileRow = {
  user_id: string;
  name: string | null;
  age: number | null;
  city: string | null;
  country_code: string | null;
  bio: string | null;
  avatar_url: string | null;
  gender?: string | null;
  data: Record<string, unknown> | null;
};

export const PROFILE_COLUMNS = 'user_id, name, age, city, country_code, bio, avatar_url, gender, data';

export const NO_BADGES: TrustBadges = { govId: false, workEmail: false, linkedIn: false, localCheck: false };

const pick = <T extends string>(v: unknown, allowed: Record<T, string>, fallback: T): T =>
  typeof v === 'string' && v in allowed ? (v as T) : fallback;

const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback);
const num = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

function countryOf(v: unknown): CountryCode {
  return typeof v === 'string' && v in COUNTRY_CONFIGS ? (v as CountryCode) : 'GLOBAL';
}

export function genderOf(v: unknown): Gender | null {
  return v === 'male' || v === 'female' ? v : null;
}

export function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('') || '?'
  );
}

/**
 * Turns a saved profile row into a complete RoommateProfile.
 * Missing answers get neutral values so the compatibility engine never crashes;
 * only fields the person actually answered are shown on their card.
 */
export function toRoommateProfile(row: ProfileRow): RoommateProfile {
  const d = row.data ?? {};
  const countryCode = countryOf(row.country_code ?? d.countryCode);
  const config = COUNTRY_CONFIGS[countryCode];
  const name = str(row.name) || str(d.name) || 'Roomider member';
  const cleanliness = Math.min(5, Math.max(1, Math.round(num(d.cleanlinessLevel, 3)))) as 1 | 2 | 3 | 4 | 5;
  const habits = d.countryHabits && typeof d.countryHabits === 'object' ? d.countryHabits : {};
  const prompts = Array.isArray(d.prompts)
    ? (d.prompts as HingePrompt[]).filter((p) => p && typeof p.answer === 'string' && p.answer.trim())
    : [];

  return {
    id: row.user_id,
    name,
    age: row.age ?? num(d.age, 0),
    gender: genderOf(row.gender) ?? genderOf(d.gender) ?? undefined,
    occupation: str(d.occupation),
    companyOrSchool: str(d.companyOrSchool),
    countryCode,
    city: str(row.city) || str(d.city) || config.defaultCity,
    neighborhoods: Array.isArray(d.neighborhoods) ? (d.neighborhoods as string[]) : [],
    intent: pick<IntentType>(d.intent, INTENT_LABELS, 'NEEDS_BOTH'),
    budgetMin: num(d.budgetMin, config.budgetPresets.defaultMin),
    budgetMax: num(d.budgetMax, config.budgetPresets.defaultMax),
    moveInTimeline: str(d.moveInTimeline),
    preferredRoom: str(d.preferredRoom),
    sleepSchedule: pick(d.sleepSchedule, SLEEP_LABELS, 'balanced'),
    cleanlinessLevel: cleanliness,
    guestFrequency: pick(d.guestFrequency, GUEST_LABELS, 'weekends'),
    smokingPolicy: pick(d.smokingPolicy, SMOKING_LABELS, 'non_smoker'),
    petPolicy: pick(d.petPolicy, PET_LABELS, 'pet_friendly'),
    workSchedule: pick(d.workSchedule, WORK_LABELS, 'hybrid'),
    expenseStyle: pick(d.expenseStyle, EXPENSE_LABELS, '50_50'),
    choreStyle: pick(d.choreStyle, CHORE_LABELS, 'rota'),
    countryHabits: habits as Record<string, string>,
    prompts,
    audioBioNote: str(d.audioBioNote) || undefined,
    verifications: { govId: false, workOrEdu: false, linkedIn: false, localCheck: false },
    bio: str(row.bio) || str(d.bio),
    avatarInitials: initialsOf(name),
    avatarGradient: 'from-[#FDDDB9] to-[#FEEFDE]',
    avatarAccent: '#E9560A',
    endorsements: [],
    icebreakers: [],
    willMatchBack: false,
    responseTime: '',
  };
}

function tagsOf(p: RoommateProfile): string[] {
  const tags: string[] = [];
  const d = p.countryHabits;
  if (d.diet) tags.push(d.diet);
  if (p.smokingPolicy === 'non_smoker') tags.push('Non-Smoker');
  if (p.cleanlinessLevel >= 4) tags.push('Clean & Tidy');
  if (p.sleepSchedule === 'early_bird') tags.push('Early Bird');
  if (p.sleepSchedule === 'night_owl') tags.push('Night Owl');
  if (p.petPolicy === 'has_pet') tags.push('Has a Pet');
  if (p.workSchedule === 'wfh') tags.push('Works from Home');
  return tags.slice(0, 4);
}

export function toPerson(
  row: ProfileRow,
  me: RoommateProfile | null,
  badges: TrustBadges = NO_BADGES
): Person {
  const p = toRoommateProfile(row);
  let match: CompatibilityBreakdown | null = null;
  if (me) {
    try {
      match = calculateCompatibility(me, p);
    } catch {
      match = null;
    }
  }

  return {
    userId: row.user_id,
    name: p.name,
    initials: p.avatarInitials,
    gender: p.gender ?? null,
    age: p.age || null,
    occupation: p.occupation,
    companyOrSchool: p.companyOrSchool,
    city: p.city,
    countryCode: p.countryCode,
    neighborhoods: p.neighborhoods,
    bio: p.bio,
    avatarUrl: row.avatar_url,
    intent: p.intent,
    budgetMin: p.budgetMin,
    budgetMax: p.budgetMax,
    moveInTimeline: p.moveInTimeline,
    preferredRoom: p.preferredRoom,
    lifestyle: [
      { label: 'Sleep', value: SLEEP_LABELS[p.sleepSchedule] },
      { label: 'Cleanliness', value: `${p.cleanlinessLevel} / 5` },
      { label: 'Smoking', value: SMOKING_LABELS[p.smokingPolicy] },
      { label: 'Pets', value: PET_LABELS[p.petPolicy] },
      { label: 'Work', value: WORK_LABELS[p.workSchedule] },
      { label: 'Bills', value: EXPENSE_LABELS[p.expenseStyle] },
      { label: 'Chores', value: CHORE_LABELS[p.choreStyle] },
    ],
    tags: tagsOf(p),
    prompts: p.prompts.slice(0, 3),
    score: match?.totalScore ?? null,
    verdict: match?.verdict ?? null,
    greenFlags: (match?.greenFlags ?? []).slice(0, 4).map((f) => f.label),
    redFlags: (match?.redFlags ?? []).slice(0, 3).map((f) => f.label),
    badges,
  };
}
