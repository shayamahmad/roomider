import type { TrustStatus } from '@/types/trust';

export const EMPTY_TRUST: TrustStatus = {
  govId: { done: false, idType: null, last4: null },
  workEmail: { done: false, email: null },
  linkedIn: { done: false, url: null },
  localCheck: { done: false },
};

export const ID_TYPES = ['State ID', 'Passport', 'Aadhaar Card', "Driver's License", 'National ID'] as const;

/** Pick a sensible default from the country's label, e.g. "Aadhaar / PAN" or "State ID / Passport". */
export function defaultIdType(label: string): string {
  if (/aadhaar|aadhar/i.test(label)) return 'Aadhaar Card';
  if (/passport/i.test(label) && !/state/i.test(label)) return 'Passport';
  return 'State ID';
}

const clean = (raw: string) => raw.replace(/[\s-]/g, '').toUpperCase();

/** Returns an error message, or null when the ID number looks valid. */
export function validateGovId(idType: string, raw: string): string | null {
  if (!(ID_TYPES as readonly string[]).includes(idType)) return 'Please choose an ID type.';
  const v = clean(raw);
  if (idType === 'Aadhaar Card') {
    return /^[2-9]\d{11}$/.test(v) ? null : 'An Aadhaar number has 12 digits.';
  }
  return /^[A-Z0-9]{5,20}$/.test(v) ? null : 'Enter 5 to 20 letters or digits (no symbols).';
}

/** Only the last 4 characters are ever stored. */
export function last4Of(raw: string): string {
  return clean(raw).slice(-4);
}

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'ymail.com', 'outlook.com', 'hotmail.com',
  'live.com', 'msn.com', 'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com',
  'gmx.com', 'mail.com', 'yandex.com',
]);

/** Returns an error message, or null when it looks like a work / university address. */
export function validateWorkEmail(email: string): string | null {
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return 'Enter a valid email address.';
  const domain = e.split('@')[1];
  if (FREE_EMAIL_DOMAINS.has(domain)) {
    return 'Please use your work or university email, not a personal one (Gmail, Yahoo, etc.).';
  }
  return null;
}

export function parseLinkedIn(raw: string): { url: string } | { error: string } {
  let v = raw.trim();
  if (!v) return { error: 'Paste your LinkedIn profile link.' };
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    const u = new URL(v);
    const host = u.hostname.toLowerCase();
    const okHost = host === 'linkedin.com' || host.endsWith('.linkedin.com');
    if (!okHost || !/^\/(in|pub)\/[^/]+/i.test(u.pathname)) {
      return { error: 'Use your profile link, like linkedin.com/in/your-name.' };
    }
    return { url: `https://www.linkedin.com${u.pathname.replace(/\/+$/, '')}` };
  } catch {
    return { error: 'That does not look like a valid link.' };
  }
}

type Labels = { govId: string; workOrEdu: string; linkedIn: string; localCheck: string };

export function trustItems(t: TrustStatus | null, labels: Labels) {
  const s = t ?? EMPTY_TRUST;
  return [
    {
      key: 'govId' as const,
      label: labels.govId,
      done: s.govId.done,
      detail: s.govId.done ? `${s.govId.idType ?? 'ID'} · ending ${s.govId.last4 ?? '••••'}` : '',
    },
    { key: 'workOrEdu' as const, label: labels.workOrEdu, done: s.workEmail.done, detail: s.workEmail.email ?? '' },
    { key: 'linkedIn' as const, label: labels.linkedIn, done: s.linkedIn.done, detail: s.linkedIn.url?.replace('https://www.', '') ?? '' },
    { key: 'localCheck' as const, label: labels.localCheck, done: s.localCheck.done, detail: s.localCheck.done ? 'Consent given' : '' },
  ];
}
