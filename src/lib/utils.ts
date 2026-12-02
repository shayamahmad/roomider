import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import {
  ChoreStyle,
  ExpenseStyle,
  GuestFrequency,
  IntentType,
  PetPolicy,
  SleepSchedule,
  SmokingPolicy,
  WorkSchedule,
} from '@/types/roomider';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const INTENT_LABELS: Record<IntentType, string> = {
  HAS_FLAT: 'Has a flat · needs flatmate',
  NEEDS_BOTH: 'Needs flat & flatmate',
  TEAM_UP: 'Team up to hunt together',
};

export const SLEEP_LABELS: Record<SleepSchedule, string> = {
  early_bird: 'Early Bird (by 11 PM)',
  balanced: 'Balanced (11:30–12:30)',
  night_owl: 'Night Owl (2 AM+)',
};

export const GUEST_LABELS: Record<GuestFrequency, string> = {
  rare: 'Quiet Sanctuary (Rare Guests)',
  weekends: 'Weekend Friends & Dinners',
  frequent: 'Social / Frequent Hosting',
};

export const SMOKING_LABELS: Record<SmokingPolicy, string> = {
  non_smoker: '100% Smoke-Free',
  outside_only: 'Balcony / Outdoors Only',
  smoker: 'Smoker Friendly',
};

export const PET_LABELS: Record<PetPolicy, string> = {
  no_pets: 'No Pets',
  pet_friendly: 'Pet-Friendly',
  has_pet: 'Has a Pet',
};

export const WORK_LABELS: Record<WorkSchedule, string> = {
  wfh: 'Full WFH',
  hybrid: 'Hybrid (2–3 days)',
  office: 'Office 5 Days',
};

export const EXPENSE_LABELS: Record<ExpenseStyle, string> = {
  splitwise_exact: 'Splitwise Exact',
  '50_50': 'Simple 50/50 Split',
  shared_pot: 'Monthly House Kitty',
};

export const CHORE_LABELS: Record<ChoreStyle, string> = {
  daily_zero: 'Daily Sink Zero',
  rota: 'Weekly Chore Rota',
  hired_help: 'Shared Cook / Cleaner',
  relaxed: 'Chill / As Needed',
};
