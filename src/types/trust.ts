export type TrustStatus = {
  govId: { done: boolean; idType: string | null; last4: string | null };
  workEmail: { done: boolean; email: string | null };
  linkedIn: { done: boolean; url: string | null };
  localCheck: { done: boolean };
};

export type TrustResult =
  | { ok: true; trust: TrustStatus }
  | { ok: false; error: string };

export type OtpSendResult =
  | { ok: true; verified: true; trust: TrustStatus } // email already confirmed at sign-up
  | { ok: true; verified: false } // a code was emailed
  | { ok: false; error: string };
