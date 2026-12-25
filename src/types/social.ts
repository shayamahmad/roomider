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
  type: 'match' | 'message' | 'like' | 'system' | 'call' | 'roommate';
  title: string;
  body: string;
  link: string | null;
  createdAt: string;
  readAt: string | null;
};

export type NavCounts = { unreadMessages: number; unreadNotifications: number; pendingRoommates: number };

export type Result<T> = ({ ok: true } & T) | { ok: false; error: string; needsSetup?: boolean };

/** A private roommate connection made with roommate codes. Visible only to the two people in it. */
export type RoommateConnection = {
  id: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'ended';
  direction: 'incoming' | 'outgoing';
  /** Hidden (null) until the other person has agreed to connect. */
  other: { userId: string; name: string; avatarUrl: string | null; city: string | null } | null;
  createdAt: string;
  respondedAt: string | null;
  endedAt: string | null;
  endedByMe: boolean;
};

/** One roommate chat in the chat list. */
export type RoommateChat = {
  connectionId: string;
  ended: boolean;
  other: { userId: string; name: string; avatarUrl: string | null };
  last: {
    body: string | null;
    deleted: boolean;
    fromMe: boolean;
    at: string;
    delivered: boolean;
    read: boolean;
  } | null;
  unread: number;
  connectedAt: string | null;
};

/** A message in a private roommate chat. */
export type RoommateMessage = {
  id: string;
  connectionId: string;
  senderId: string;
  body: string | null; // null once deleted
  replyTo: string | null;
  reactions: Record<string, string>; // user id → emoji
  createdAt: string;
  deliveredAt: string | null;
  readAt: string | null;
  deletedAt: string | null;
};

export type RoommatePeer = {
  userId: string;
  name: string;
  avatarUrl: string | null;
  city: string | null;
  ended: boolean;
  lastSeenAt: string | null;
};
