import type { User } from '@supabase/supabase-js';

const capitalise = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

/** Name for greetings: Google/sign-up full name, otherwise made from the email. */
export function displayNameOf(user: User | null): string {
  if (!user) return '';
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const name = String(meta.full_name ?? meta.name ?? '').trim();
  if (name) return name;
  if (user.email) return capitalise(user.email.split('@')[0].replace(/[._-]+/g, ' ').trim());
  return 'there';
}

export function firstNameOf(user: User | null): string {
  return displayNameOf(user).split(/\s+/)[0] ?? '';
}

export function avatarOf(user: User | null): string | null {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const url = meta.avatar_url ?? meta.picture;
  return typeof url === 'string' && url ? url : null;
}
