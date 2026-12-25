import type { CountryCode, Gender, HingePrompt, IntentType } from '@/types/roomider';

export type TrustBadges = {
  govId: boolean;
  workEmail: boolean;
  linkedIn: boolean;
  localCheck: boolean;
};

/** Another member, as shown on Discover, Matches and profile pages. */
export type Person = {
  userId: string;
  name: string;
  initials: string;
  gender: Gender | null;
  age: number | null;
  occupation: string;
  companyOrSchool: string;
  city: string;
  countryCode: CountryCode;
  neighborhoods: string[];
  bio: string;
  avatarUrl: string | null;
  intent: IntentType;
  budgetMin: number;
  budgetMax: number;
  moveInTimeline: string;
  preferredRoom: string;
  lifestyle: { label: string; value: string }[];
  tags: string[];
  prompts: HingePrompt[];
  /** compatibility with the signed-in user, 0–100 (null when they have no profile yet) */
  score: number | null;
  verdict: string | null;
  greenFlags: string[];
  redFlags: string[];
  badges: TrustBadges;
};

export type SwipeAction = 'like' | 'pass' | 'save';

export type MatchItem = {
  matchId: string;
  matchedAt: string;
  person: Person;
  lastMessage: { body: string; fromMe: boolean; createdAt: string } | null;
  unread: number;
};

export type ChatMessage = {
  id: string;
  matchId: string;
  senderId: string;
  body: string;
  createdAt: string;
  readAt: string | null;
};

export type NotificationItem = {
  id: string;
  type: 'match' | 'message' | 'like' | 'system' | 'call';
  title: string;
  body: string;
  link: string | null;
  createdAt: string;
  readAt: string | null;
};

export type NavCounts = { unreadMessages: number; unreadNotifications: number };

export type Result<T> = ({ ok: true } & T) | { ok: false; error: string; needsSetup?: boolean };
