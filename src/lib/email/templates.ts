// Roomider-branded emails for account actions (sign-up confirmation, password reset, …).
// Plain HTML tables with inline styles, which is what email apps (Gmail, Outlook, Apple Mail) render reliably.

export type AuthEmailKind =
  | 'signup'
  | 'invite'
  | 'magiclink'
  | 'recovery'
  | 'email_change_current'
  | 'email_change_new'
  | 'email'
  | 'reauthentication'
  | 'notification';

type Content = { subject: string; heading: string; intro: string; button?: string; note: string };

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function content(kind: AuthEmailKind, name: string, extra: { newEmail?: string; notice?: string }): Content {
  const hi = name ? `Hi ${name},` : 'Hi,';
  switch (kind) {
    case 'signup':
      return {
        subject: 'Confirm your Roomider account',
        heading: 'Welcome to Roomider',
        intro: `${hi} confirm your email address to finish creating your account and start finding compatible flatmates.`,
        button: 'Confirm my email',
        note: 'If you didn’t sign up for Roomider, you can ignore this email.',
      };
    case 'invite':
      return {
        subject: 'You’re invited to Roomider',
        heading: 'You’ve been invited',
        intro: `${hi} you’ve been invited to join Roomider. Accept the invitation to set up your account.`,
        button: 'Accept invitation',
        note: 'If you weren’t expecting this, you can ignore this email.',
      };
    case 'magiclink':
      return {
        subject: 'Your Roomider sign-in link',
        heading: 'Sign in to Roomider',
        intro: `${hi} use the button below to sign in. It works once and expires soon.`,
        button: 'Sign in',
        note: 'If you didn’t ask to sign in, you can ignore this email. Your account is safe.',
      };
    case 'recovery':
      return {
        subject: 'Reset your Roomider password',
        heading: 'Reset your password',
        intro: `${hi} we got a request to reset your password. Use the button below to choose a new one.`,
        button: 'Reset password',
        note: 'If you didn’t ask for this, ignore this email — your password won’t change.',
      };
    case 'email_change_current':
      return {
        subject: 'Confirm your Roomider email change',
        heading: 'Confirm the change',
        intro: `${hi} someone asked to change your Roomider email to ${extra.newEmail ?? 'a new address'}. Confirm it was you.`,
        button: 'Confirm change',
        note: 'If this wasn’t you, don’t click the button and change your password.',
      };
    case 'email_change_new':
      return {
        subject: 'Confirm your new Roomider email',
        heading: 'Confirm your new email',
        intro: `${hi} confirm this address to use it for your Roomider account.`,
        button: 'Confirm new email',
        note: 'If you didn’t request this, you can ignore this email.',
      };
    case 'email':
      return {
        subject: 'Your Roomider sign-in code',
        heading: 'Your sign-in code',
        intro: `${hi} use this code or the button below to sign in.`,
        button: 'Sign in',
        note: 'If you didn’t ask to sign in, you can ignore this email.',
      };
    case 'reauthentication':
      return {
        subject: 'Your Roomider verification code',
        heading: 'Confirm it’s you',
        intro: `${hi} enter this code in Roomider to continue.`,
        note: 'If you didn’t ask for this code, change your password.',
      };
    case 'notification':
      return {
        subject: 'Security update for your Roomider account',
        heading: 'Account update',
        intro: `${hi} ${extra.notice ?? 'there was a change to your account.'}`,
        note: 'If this wasn’t you, reset your password right away.',
      };
  }
}

export function renderAuthEmail(
  kind: AuthEmailKind,
  opts: { name?: string; link?: string; code?: string; newEmail?: string; notice?: string },
): { subject: string; html: string; text: string } {
  const c = content(kind, opts.name?.trim() ?? '', opts);
  const link = opts.link;
  const code = opts.code && /^\d{6}$/.test(opts.code) ? opts.code : undefined;

  const button =
    link && c.button
      ? `<tr><td align="center" style="padding:8px 0 24px">
           <a href="${esc(link)}" style="display:inline-block;background:#F55D0B;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 28px;border-radius:12px">${esc(c.button)}</a>
         </td></tr>`
      : '';
  const codeBlock = code
    ? `<tr><td align="center" style="padding:0 0 24px">
         <div style="font-size:13px;color:#78716C;margin-bottom:6px">${link ? 'Or enter this code' : 'Your code'}</div>
         <div style="display:inline-block;font-family:Menlo,Consolas,monospace;font-size:28px;font-weight:800;letter-spacing:6px;color:#171412;background:#FEF3E6;border-radius:12px;padding:12px 20px">${code}</div>
       </td></tr>`
    : '';
  const fallback = link
    ? `<tr><td style="padding:0 0 8px;font-size:12px;color:#78716C;line-height:1.5">
         Button not working? Copy this link into your browser:<br>
         <a href="${esc(link)}" style="color:#E9560A;word-break:break-all">${esc(link)}</a>
       </td></tr>`
    : '';

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.subject)}</title></head>
<body style="margin:0;padding:0;background:#FAF8F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#171412">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF8F5;padding:32px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
        <tr><td style="padding:0 0 20px;font-size:22px;font-weight:800;letter-spacing:-0.3px">
          <span style="display:inline-block;background:#171412;color:#ffffff;border-radius:10px;padding:4px 9px;margin-right:6px">R</span>Roomider
        </td></tr>
        <tr><td style="background:#ffffff;border:1px solid #EFE4D6;border-radius:20px;padding:32px 28px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="font-size:22px;font-weight:800;padding:0 0 12px">${esc(c.heading)}</td></tr>
            <tr><td style="font-size:15px;line-height:1.6;color:#4A433D;padding:0 0 24px">${esc(c.intro)}</td></tr>
            ${button}
            ${codeBlock}
            ${fallback}
          </table>
        </td></tr>
        <tr><td style="padding:20px 8px 0;font-size:12px;line-height:1.5;color:#8C8175">
          ${esc(c.note)}<br>Roomider · Compatibility before keys
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const text = [
    c.heading,
    '',
    c.intro,
    '',
    link && c.button ? `${c.button}: ${link}` : '',
    code ? `${link ? 'Or enter this code' : 'Your code'}: ${code}` : '',
    '',
    c.note,
    '— Roomider',
  ]
    .filter((l, i, a) => l !== '' || a[i - 1] !== '')
    .join('\n');

  return { subject: c.subject, html, text };
}
