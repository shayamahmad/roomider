// Supabase "Send Email" auth hook → Nodemailer.
//
// Supabase still creates accounts and the secure one-time links; instead of emailing them itself,
// it POSTs them here and we send a Roomider-branded email through our own SMTP account.
//
// Set up (once):
// 1. Supabase → Authentication → Hooks → "Send Email" → HTTPS → URL: https://<your-site>/api/auth/send-email
//    Generate a secret there and copy it.
// 2. Add SEND_EMAIL_HOOK_SECRET (the "v1,whsec_..." value) and the SMTP_* settings (see src/lib/email/mailer.ts)
//    to Vercel and .env.local.
//
// Every request is checked against that secret, so nobody else can use this endpoint to send mail.
import { NextResponse } from 'next/server';
import { Webhook } from 'standardwebhooks';
import { sendMail, type Mail } from '@/lib/email/mailer';
import { renderAuthEmail, type AuthEmailKind } from '@/lib/email/templates';

export const runtime = 'nodejs'; // Nodemailer needs Node, not the Edge runtime
export const dynamic = 'force-dynamic';

type HookPayload = {
  user: {
    email: string;
    new_email?: string;
    user_metadata?: { full_name?: string; name?: string };
  };
  email_data: {
    token: string;
    token_hash: string;
    redirect_to: string;
    email_action_type: string;
    site_url: string;
    token_new: string;
    token_hash_new: string;
  };
};

const NOTICES: Record<string, string> = {
  password_changed_notification: 'your password was just changed.',
  email_changed_notification: 'the email address on your account was just changed.',
  phone_changed_notification: 'the phone number on your account was just changed.',
  identity_linked_notification: 'a new sign-in method was linked to your account.',
  identity_unlinked_notification: 'a sign-in method was removed from your account.',
  mfa_factor_enrolled_notification: 'two-step verification was turned on for your account.',
  mfa_factor_unenrolled_notification: 'a two-step verification method was removed from your account.',
};

const fail = (status: number, message: string) =>
  NextResponse.json({ error: { http_code: status, message } }, { status });

/** The one-time link: Supabase checks it, then sends the person on to /auth/callback in our app. */
function verifyLink(tokenHash: string, type: string, redirectTo: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/+$/, '');
  const params = new URLSearchParams({ token: tokenHash, type, redirect_to: redirectTo });
  return `${base}/auth/v1/verify?${params}`;
}

/** Turn one hook call into the email(s) to send. */
function buildMails({ user, email_data: d }: HookPayload): Mail[] {
  const name = user.user_metadata?.full_name || user.user_metadata?.name || '';
  const type = d.email_action_type;
  const redirect = d.redirect_to || d.site_url;
  const mail = (to: string, kind: AuthEmailKind, extra: Parameters<typeof renderAuthEmail>[1]) => ({
    to,
    ...renderAuthEmail(kind, { name, ...extra }),
  });

  switch (type) {
    // The app confirms by link, so link emails carry no code (there is nowhere to type one).
    case 'signup':
    case 'invite':
    case 'magiclink':
    case 'recovery':
      return [mail(user.email, type, { link: verifyLink(d.token_hash, type, redirect) })];
    case 'email':
      return [
        mail(user.email, type as AuthEmailKind, { link: verifyLink(d.token_hash, type, redirect), code: d.token }),
      ];

    case 'email_change': {
      // Supabase's field names are swapped here on purpose (backward compatibility):
      // current address → token + token_hash_new; new address → token_new + token_hash.
      const newEmail = user.new_email || user.email;
      if (d.token_hash_new && user.new_email) {
        return [
          mail(user.email, 'email_change_current', {
            link: verifyLink(d.token_hash_new, type, redirect),
            newEmail,
          }),
          mail(newEmail, 'email_change_new', { link: verifyLink(d.token_hash, type, redirect) }),
        ];
      }
      // "Secure email change" off: one email, to the new address.
      return [
        mail(newEmail, 'email_change_new', {
          link: verifyLink(d.token_hash, type, redirect),
        }),
      ];
    }

    case 'reauthentication':
      return [mail(user.email, 'reauthentication', { code: d.token })];

    default:
      if (NOTICES[type]) return [mail(user.email, 'notification', { notice: NOTICES[type] })];
      throw new Error(`Unsupported email type: ${type}`);
  }
}

export async function POST(req: Request) {
  const secret = process.env.SEND_EMAIL_HOOK_SECRET;
  if (!secret) return fail(500, 'SEND_EMAIL_HOOK_SECRET is not set on the server.');

  const body = await req.text();
  let payload: HookPayload;
  try {
    const wh = new Webhook(secret.replace(/^v1,whsec_/, ''));
    payload = wh.verify(body, Object.fromEntries(req.headers)) as HookPayload;
  } catch {
    return fail(401, 'Invalid signature.');
  }

  try {
    const mails = buildMails(payload);
    await Promise.all(mails.map(sendMail));
    return NextResponse.json({});
  } catch (e) {
    console.error('[send-email hook]', e);
    // Details stay in the server log; Supabase may show this message to the person signing up.
    return fail(500, 'We couldn’t send the email right now. Please try again in a minute.');
  }
}
