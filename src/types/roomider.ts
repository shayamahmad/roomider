export type CountryCode = 'IN' | 'US' | 'UK' | 'AU' | 'GLOBAL';

export type IntentType = 'HAS_FLAT' | 'NEEDS_BOTH' | 'TEAM_UP';
export type Gender = 'male' | 'female';
export type SleepSchedule = 'early_bird' | 'balanced' | 'night_owl';
export type GuestFrequency = 'rare' | 'weekends' | 'frequent';
export type SmokingPolicy = 'non_smoker' | 'outside_only' | 'smoker';
export type PetPolicy = 'no_pets' | 'pet_friendly' | 'has_pet';
export type WorkSchedule = 'wfh' | 'hybrid' | 'office';
export type ExpenseStyle = 'splitwise_exact' | '50_50' | 'shared_pot';
export type ChoreStyle = 'daily_zero' | 'rota' | 'hired_help' | 'relaxed';

export interface VerificationBadges {
  govId: boolean;
  workOrEdu: boolean;
  linkedIn: boolean;
  localCheck: boolean; // e.g., DigiLocker (IN), Credit Check (US), Right-to-Rent (UK), Rental Ledger (AU)
}

export interface HingePrompt {
  question: string;
  answer: string;
}

export interface EndorsementItem {
  id: string;
  author: string;
  tag: string;
  quote: string;
  duration: string;
}

export interface FlatListingInfo {
  id: string;
  title: string;
  roomType: string;
  neighborhood: string;
  rentAmount: number;
  depositUnits: number; // months or weeks depending on country
  billsIncluded: boolean;
  availableFrom: string;
  photos: { label: string; gradient: string }[];
  localHighlights: string[];
  verifiedListing: boolean;
}

export interface RoommateProfile {
  id: string;
  name: string;
  age: number;
  /** used for same-gender matching */
  gender?: Gender;
  occupation: string;
  companyOrSchool: string;
  countryCode: CountryCode;
  city: string;
  neighborhoods: string[];
  intent: IntentType;
  budgetMin: number;
  budgetMax: number;
  moveInTimeline: string;
  preferredRoom: string;
  sleepSchedule: SleepSchedule;
  cleanlinessLevel: 1 | 2 | 3 | 4 | 5;
  guestFrequency: GuestFrequency;
  smokingPolicy: SmokingPolicy;
  petPolicy: PetPolicy;
  workSchedule: WorkSchedule;
  expenseStyle: ExpenseStyle;
  choreStyle: ChoreStyle;
  countryHabits: Record<string, string>;
  prompts: HingePrompt[];
  audioBioNote?: string;
  verifications: VerificationBadges;
  bio: string;
  avatarInitials: string;
  avatarGradient: string;
  avatarAccent: string;
  listing?: FlatListingInfo;
  endorsements: EndorsementItem[];
  icebreakers: string[];
  willMatchBack: boolean;
  responseTime: string;
}

export interface CompatibilityReason {
  category: 'Dealbreaker' | 'Rhythm & Cleanliness' | 'Social & Finance';
  label: string;
  detail: string;
}

export interface CompatibilityBreakdown {
  totalScore: number;
  dealbreakerScore: number; // out of 40
  rhythmScore: number; // out of 35
  socialFinanceScore: number; // out of 25
  verdict: 'Ideal Match' | 'Strong Fit' | 'Discuss Rules' | 'High Friction';
  greenFlags: CompatibilityReason[];
  redFlags: CompatibilityReason[];
}

export interface ChatMessageItem {
  id: string;
  senderId: string; // 'me' | candidateId | 'system'
  body: string;
  timestamp: string;
}

export interface MeetupProposalItem {
  type: 'Coffee Vibe Check' | 'Flat Walkthrough' | 'Video Call';
  spot: string;
  date: string;
  time: string;
  confirmed: boolean;
}
