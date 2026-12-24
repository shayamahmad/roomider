'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { useRoomider } from '@/context/RoomiderContext';
import {
  getTrustStatus,
  saveGovId,
  saveLinkedIn,
  sendWorkEmailOtp,
  setLocalCheckConsent,
  verifyWorkEmailOtp,
} from '@/app/actions/trust';
import {
  EMPTY_TRUST,
  ID_TYPES,
  defaultIdType,
  parseLinkedIn,
  validateGovId,
  validateWorkEmail,
} from '@/lib/trust';
import type { TrustStatus } from '@/types/trust';

const inputCls =
  'w-full rounded-xl border border-[#DDD4C7] bg-white px-3 py-2 text-xs font-medium focus:border-[#171412] focus:outline-none';
const btnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#171412] px-4 py-2 text-xs font-bold text-white hover:bg-[#E85D3F] disabled:opacity-60';
const linkBtnCls = 'text-[11px] font-bold text-[#E85D3F] hover:underline';

export function TrustCenter({ onChange }: { onChange?: (t: TrustStatus) => void }) {
  const { countryConfig } = useRoomider();
  const labels = countryConfig.verificationLabels;

  const [trust, setTrust] = useState<TrustStatus>(EMPTY_TRUST);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Always call the newest onChange, even from inside async handlers.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  const apply = (t: TrustStatus) => {
    setTrust(t);
    onChangeRef.current?.(t);
  };

  useEffect(() => {
    let cancelled = false;
    getTrustStatus().then((res) => {
      if (cancelled) return;
      if (res.ok) apply(res.trust);
      else setLoadError(res.error);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Government ID ----------
  const [idType, setIdType] = useState<string>(defaultIdType(labels.govId));
  const [idNumber, setIdNumber] = useState('');
  const [editingId, setEditingId] = useState(false);
  const [idBusy, setIdBusy] = useState(false);
  const [idError, setIdError] = useState('');

  const submitId = async () => {
    const err = validateGovId(idType, idNumber);
    if (err) return setIdError(err);
    setIdBusy(true);
    setIdError('');
    const res = await saveGovId(idType, idNumber);
    setIdBusy(false);
    if (!res.ok) return setIdError(res.error);
    setIdNumber(''); // the full number is not kept in the browser either
    setEditingId(false);
    apply(res.trust);
  };

  // ---------- Work / university email + OTP ----------
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'enter' | 'code'>('enter');
  const [changingEmail, setChangingEmail] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailInfo, setEmailInfo] = useState('');

  const sendCode = async () => {
    const address = email.trim().toLowerCase();
    const err = validateWorkEmail(address);
    if (err) return setEmailError(err);

    setEmailBusy(true);
    setEmailError('');
    setEmailInfo('');
    const res = await sendWorkEmailOtp(address);
    setEmailBusy(false);
    if (!res.ok) return setEmailError(res.error);

    if (res.verified) {
      // This is the address the user signed up with, so no code is needed.
      setEmail('');
      setChangingEmail(false);
      apply(res.trust);
      return;
    }
    setStage('code');
    setEmailInfo(`We sent a code to ${address}. Check your inbox.`);
  };

  const verifyCode = async () => {
    if (!/^\d{6,8}$/.test(code.trim())) return setEmailError('Enter the code from the email.');
    setEmailBusy(true);
    setEmailError('');
    const res = await verifyWorkEmailOtp(email.trim().toLowerCase(), code.trim());
    setEmailBusy(false);
    if (!res.ok) return setEmailError(res.error);

    setStage('enter');
    setCode('');
    setEmail('');
    setEmailInfo('');
    setChangingEmail(false);
    apply(res.trust);
  };

  const resendCode = async () => {
    setEmailBusy(true);
    setEmailError('');
    const res = await sendWorkEmailOtp(email.trim().toLowerCase());
    setEmailBusy(false);
    if (!res.ok) return setEmailError(res.error);
    setEmailInfo('A new code was sent.');
  };

  // ---------- LinkedIn ----------
  const [linkedIn, setLinkedIn] = useState('');
  const [editingLinkedIn, setEditingLinkedIn] = useState(false);
  const [liBusy, setLiBusy] = useState(false);
  const [liError, setLiError] = useState('');

  const submitLinkedIn = async () => {
    const parsed = parseLinkedIn(linkedIn);
    if ('error' in parsed) return setLiError(parsed.error);
    setLiBusy(true);
    setLiError('');
    const res = await saveLinkedIn(linkedIn);
    setLiBusy(false);
    if (!res.ok) return setLiError(res.error);
    setLinkedIn('');
    setEditingLinkedIn(false);
    apply(res.trust);
  };

  // ---------- Soft credit & background check consent ----------
  const [consentBusy, setConsentBusy] = useState(false);
  const [consentError, setConsentError] = useState('');

  const toggleConsent = async (consent: boolean) => {
    setConsentBusy(true);
    setConsentError('');
    const res = await setLocalCheckConsent(consent);
    setConsentBusy(false);
    if (!res.ok) return setConsentError(res.error);
    apply(res.trust);
  };

  const doneCount = [trust.govId.done, trust.workEmail.done, trust.linkedIn.done, trust.localCheck.done].filter(Boolean).length;

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-xs font-semibold text-[#6B6257]">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your verifications…
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {loadError && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-900">
          Could not load your saved verifications: {loadError}
        </p>
      )}

      <div>
        <div className="mb-1 flex justify-between text-xs font-bold text-[#171412]">
          <span>{doneCount} of 4 checks complete</span>
          <span>{doneCount * 25}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[#EFE8DC]">
          <div
            className={`h-full rounded-full transition-all ${doneCount === 4 ? 'bg-emerald-600' : 'bg-[#E85D3F]'}`}
            style={{ width: `${doneCount * 25}%` }}
          />
        </div>
      </div>

      {/* 1. Government ID */}
      <TrustCard
        title={labels.govId}
        done={trust.govId.done && !editingId}
        doneText={`${trust.govId.idType ?? 'ID'} on file · ending ${trust.govId.last4 ?? '••••'}`}
        onChange={() => setEditingId(true)}
      >
        <div className="grid gap-2 sm:grid-cols-3">
          <select
            value={idType}
            onChange={(e) => setIdType(e.target.value)}
            className={inputCls}
            aria-label="ID type"
          >
            {ID_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            type="text"
            inputMode="text"
            autoComplete="off"
            value={idNumber}
            onChange={(e) => setIdNumber(e.target.value)}
            placeholder={idType === 'Aadhaar Card' ? '12-digit Aadhaar number' : 'ID / passport number'}
            className={`${inputCls} sm:col-span-2`}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-[#6B6257]">
          For your privacy we save only the ID type and the last 4 characters.
        </p>
        {idError && <p className="mt-1.5 text-xs font-semibold text-rose-700">{idError}</p>}
        <button type="button" onClick={submitId} disabled={idBusy} className={`${btnCls} mt-2.5`}>
          {idBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save ID
        </button>
      </TrustCard>

      {/* 2. Work / university email with OTP */}
      <TrustCard
        title={labels.workOrEdu}
        done={trust.workEmail.done && !changingEmail}
        doneText={`Verified by OTP · ${trust.workEmail.email ?? ''}`}
        onChange={() => {
          setChangingEmail(true);
          setStage('enter');
        }}
      >
        {stage === 'enter' ? (
          <>
            <div className="flex flex-wrap gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com or you@university.edu"
                className={`${inputCls} flex-1`}
              />
              <button type="button" onClick={sendCode} disabled={emailBusy} className={btnCls}>
                {emailBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Send OTP
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-[#6B6257]">
              We email a one-time code to this address. Personal emails (Gmail, Yahoo…) are not accepted.
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Code from email"
                className={`${inputCls} w-40 text-center font-mono-num tracking-[0.3em]`}
              />
              <button type="button" onClick={verifyCode} disabled={emailBusy} className={btnCls}>
                {emailBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Verify OTP
              </button>
            </div>
            <div className="mt-2 flex gap-4">
              <button type="button" onClick={resendCode} disabled={emailBusy} className={linkBtnCls}>
                Resend code
              </button>
              <button
                type="button"
                onClick={() => {
                  setStage('enter');
                  setCode('');
                  setEmailInfo('');
                  setEmailError('');
                }}
                className={linkBtnCls}
              >
                Use a different email
              </button>
            </div>
          </>
        )}
        {emailInfo && <p className="mt-1.5 text-xs font-semibold text-emerald-700">{emailInfo}</p>}
        {emailError && <p className="mt-1.5 text-xs font-semibold text-rose-700">{emailError}</p>}
      </TrustCard>

      {/* 3. LinkedIn */}
      <TrustCard
        title={labels.linkedIn}
        done={trust.linkedIn.done && !editingLinkedIn}
        doneText={trust.linkedIn.url?.replace('https://www.', '') ?? 'Added'}
        onChange={() => setEditingLinkedIn(true)}
      >
        <div className="flex flex-wrap gap-2">
          <input
            type="url"
            value={linkedIn}
            onChange={(e) => setLinkedIn(e.target.value)}
            placeholder="linkedin.com/in/your-name"
            className={`${inputCls} flex-1`}
          />
          <button type="button" onClick={submitLinkedIn} disabled={liBusy} className={btnCls}>
            {liBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save link
          </button>
        </div>
        {liError && <p className="mt-1.5 text-xs font-semibold text-rose-700">{liError}</p>}
      </TrustCard>

      {/* 4. Soft credit & background check consent */}
      <TrustCard
        title={labels.localCheck}
        done={trust.localCheck.done}
        doneText="Consent given"
        onChange={() => toggleConsent(false)}
        changeLabel="Withdraw"
      >
        <p className="text-[11px] leading-relaxed text-[#6B6257]">
          I agree to a soft credit and background check when a flatmate or landlord requests one.
        </p>
        {consentError && <p className="mt-1.5 text-xs font-semibold text-rose-700">{consentError}</p>}
        <button
          type="button"
          onClick={() => toggleConsent(true)}
          disabled={consentBusy}
          className={`${btnCls} mt-2.5`}
        >
          {consentBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}I agree
        </button>
      </TrustCard>
    </div>
  );
}

// Default export too, so both `import TrustCenter from './TrustCenter'`
// and `import { TrustCenter } from './TrustCenter'` work.
export default TrustCenter;

function TrustCard({
  title,
  done,
  doneText,
  onChange,
  changeLabel = 'Change',
  children,
}: {
  title: string;
  done: boolean;
  doneText: string;
  onChange: () => void;
  changeLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${
        done ? 'border-emerald-300 bg-emerald-50/70' : 'border-[#DDD4C7] bg-[#FAF8F5]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldCheck className={`mt-0.5 h-5 w-5 ${done ? 'text-emerald-700' : 'text-[#8C8175]'}`} />
          <div>
            <div className="text-xs font-extrabold text-[#171412]">{title}</div>
            {done && (
              <div className="mt-0.5 break-all text-[11px] font-semibold text-emerald-800">{doneText}</div>
            )}
          </div>
        </div>
        {done ? (
          <div className="flex shrink-0 items-center gap-3">
            <button type="button" onClick={onChange} className={linkBtnCls}>
              {changeLabel}
            </button>
            <CheckCircle2 className="h-5 w-5 text-emerald-700" />
          </div>
        ) : (
          <span className="shrink-0 rounded-full border border-[#CFC6B8] bg-white px-2 py-0.5 text-[10px] font-bold text-[#6B6257]">
            Not done
          </span>
        )}
      </div>
      {!done && <div className="mt-3">{children}</div>}
    </div>
  );
}