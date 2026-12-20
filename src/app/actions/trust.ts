'use server';

import { auth, clerkClient } from '@clerk/nextjs/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import {
  EMPTY_TRUST,
  last4Of,
  parseLinkedIn,
  validateGovId,
  validateWorkEmail,
} from '@/lib/trust';
import type { TrustResult, TrustStatus } from '@/types/trust';

type Db = ReturnType<typeof supabaseAdmin>;

async function requireUserId(): Promise<string> {
  const { userId } = await auth();
  if (!userId) throw new Error('Please sign in first.');
  return userId;
}
const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

async function readTrust(sb: Db, userId: string): Promise<TrustStatus> {
  const { data, error } = await sb
    .from('trust_verifications')
    .select('id_type, id_last4, work_email, work_email_verified_at, linkedin_url, local_check_consent_at')
    .eq('clerk_user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return EMPTY_TRUST;

  return {
    govId: { done: !!data.id_last4, idType: data.id_type, last4: data.id_last4 },
    workEmail: { done: !!data.work_email_verified_at, email: data.work_email },
    linkedIn: { done: !!data.linkedin_url, url: data.linkedin_url },
    localCheck: { done: !!data.local_check_consent_at },
  };
}

async function save(userId: string, fields: Record<string, unknown>): Promise<TrustResult> {
  const sb = supabaseAdmin();
  const { error } = await sb
    .from('trust_verifications')
    .upsert({ clerk_user_id: userId, ...fields }, { onConflict: 'clerk_user_id' });
  if (error) return { ok: false, error: error.message };
  return { ok: true, trust: await readTrust(sb, userId) };
}

/** Current trust checks for the signed-in user. */
export async function getTrustStatus(): Promise<TrustResult> {
  try {
    const userId = await requireUserId();
    return { ok: true, trust: await readTrust(supabaseAdmin(), userId) };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/** Saves the ID type and ONLY the last 4 characters. The full number is never stored. */
export async function saveGovId(idType: string, idNumber: string): Promise<TrustResult> {
  try {
    const userId = await requireUserId();
    const err = validateGovId(idType, idNumber);
    if (err) return { ok: false, error: err };
    return await save(userId, {
      id_type: idType,
      id_last4: last4Of(idNumber),
      id_submitted_at: new Date().toISOString(),
    });
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/**
 * Called after the user typed the OTP in the browser. We do not trust the browser:
 * Clerk is asked directly whether this email address is verified for this user.
 */
export async function confirmWorkEmail(email: string): Promise<TrustResult> {
  try {
    const userId = await requireUserId();
    const err = validateWorkEmail(email);
    if (err) return { ok: false, error: err };

    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    const address = user.emailAddresses.find(
      (a) => a.emailAddress.toLowerCase() === email.trim().toLowerCase()
    );
    if (!address || address.verification?.status !== 'verified') {
      return { ok: false, error: 'This email is not verified yet. Enter the code we sent you.' };
    }

    return await save(userId, {
      work_email: address.emailAddress.toLowerCase(),
      work_email_verified_at: new Date().toISOString(),
    });
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

export async function saveLinkedIn(rawUrl: string): Promise<TrustResult> {
  try {
    const userId = await requireUserId();
    const parsed = parseLinkedIn(rawUrl);
    if ('error' in parsed) return { ok: false, error: parsed.error };
    return await save(userId, {
      linkedin_url: parsed.url,
      linkedin_added_at: new Date().toISOString(),
    });
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

export async function setLocalCheckConsent(consent: boolean): Promise<TrustResult> {
  try {
    const userId = await requireUserId();
    return await save(userId, {
      local_check_consent_at: consent ? new Date().toISOString() : null,
    });
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}
