'use server';

import { createClient } from '@/lib/supabase/server';
import {
  EMPTY_TRUST,
  last4Of,
  parseLinkedIn,
  validateGovId,
  validateWorkEmail,
} from '@/lib/trust';
import type { TrustResult, TrustStatus } from '@/types/trust';

type Db = Awaited<ReturnType<typeof createClient>>;

type SendOtpResult =
  | { ok: true; verified: true; trust: TrustStatus } // not used now, kept so the component compiles
  | { ok: true; verified: false } // code was emailed
  | { ok: false; error: string };

/** The logged-in user plus a Supabase client that acts as that user (RLS applies). */
async function requireUser() {
  const sb = await createClient();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) throw new Error('Please sign in first.');
  return { sb, user: data.user };
}

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

async function readTrust(sb: Db, userId: string): Promise<TrustStatus> {
  const { data, error } = await sb
    .from('trust_verifications')
    .select('id_type, id_last4, work_email, work_email_verified_at, linkedin_url, local_check_consent_at')
    .eq('user_id', userId)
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

async function save(sb: Db, userId: string, fields: Record<string, unknown>): Promise<TrustResult> {
  const { error } = await sb
    .from('trust_verifications')
    .upsert({ user_id: userId, ...fields }, { onConflict: 'user_id' });
  if (error) return { ok: false, error: error.message };
  return { ok: true, trust: await readTrust(sb, userId) };
}

/** Current trust checks for the signed-in user. */
export async function getTrustStatus(): Promise<TrustResult> {
  try {
    const { sb, user } = await requireUser();
    return { ok: true, trust: await readTrust(sb, user.id) };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/** Saves the ID type and ONLY the last 4 characters. The full number is never stored. */
export async function saveGovId(idType: string, idNumber: string): Promise<TrustResult> {
  try {
    const { sb, user } = await requireUser();
    const err = validateGovId(idType, idNumber);
    if (err) return { ok: false, error: err };
    return await save(sb, user.id, {
      id_type: idType,
      id_last4: last4Of(idNumber),
      id_submitted_at: new Date().toISOString(),
    });
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/**
 * Step 1 of work email verification: email a one-time code to the address.
 * A code is always sent, even when it is the same as the sign-in email.
 */
export async function sendWorkEmailOtp(email: string): Promise<SendOtpResult> {
  try {
    const { sb, user } = await requireUser();
    const address = email.trim().toLowerCase();
    const err = validateWorkEmail(address);
    if (err) return { ok: false, error: err };

    // Same as the sign-in email: Supabase cannot "change" to the same address,
    // so email a one-time login code to it instead and verify that.
    if (user.email?.toLowerCase() === address) {
      const { error } = await sb.auth.signInWithOtp({
        email: address,
        options: { shouldCreateUser: false },
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true, verified: false };
    }

    // A code for this address is already pending: ask Supabase to send it again.
    if (user.new_email?.toLowerCase() === address) {
      const { error } = await sb.auth.resend({ type: 'email_change', email: address });
      if (error) return { ok: false, error: error.message };
      return { ok: true, verified: false };
    }

    // Start the change: Supabase emails a code to the new address.
    const { error } = await sb.auth.updateUser({ email: address });
    if (error) {
      if (error.code === 'email_exists') {
        return { ok: false, error: 'This email is already used by another account.' };
      }
      return { ok: false, error: error.message };
    }
    return { ok: true, verified: false };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/**
 * Step 2: check the code the user typed. Supabase verifies it on its own server,
 * so the browser cannot fake it. Only then do we store the verified work email.
 */
export async function verifyWorkEmailOtp(email: string, code: string): Promise<TrustResult> {
  try {
    const { sb, user } = await requireUser();
    const address = email.trim().toLowerCase();
    const err = validateWorkEmail(address);
    if (err) return { ok: false, error: err };

    // Same as the sign-in email -> normal email code; a new address -> email-change code.
    const sameAsLogin = user.email?.toLowerCase() === address;
    const { data, error } = await sb.auth.verifyOtp({
      email: address,
      token: code.trim(),
      type: sameAsLogin ? 'email' : 'email_change',
    });
    if (error) return { ok: false, error: 'That code is wrong or has expired.' };
    if (data.user?.email?.toLowerCase() !== address) {
      return { ok: false, error: 'This email is not verified yet.' };
    }

    return await save(sb, user.id, {
      work_email: address,
      work_email_verified_at: new Date().toISOString(),
    });
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

export async function saveLinkedIn(rawUrl: string): Promise<TrustResult> {
  try {
    const { sb, user } = await requireUser();
    const parsed = parseLinkedIn(rawUrl);
    if ('error' in parsed) return { ok: false, error: parsed.error };
    return await save(sb, user.id, {
      linkedin_url: parsed.url,
      linkedin_added_at: new Date().toISOString(),
    });
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

export async function setLocalCheckConsent(consent: boolean): Promise<TrustResult> {
  try {
    const { sb, user } = await requireUser();
    return await save(sb, user.id, {
      local_check_consent_at: consent ? new Date().toISOString() : null,
    });
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}