// Server-only: sends email through your own SMTP account with Nodemailer.
//
// Settings (in .env.local and in Vercel → Settings → Environment Variables):
//   SMTP_HOST     e.g. smtp.gmail.com, smtp-relay.brevo.com, smtp.zoho.in
//   SMTP_PORT     465 (SSL) or 587 (STARTTLS). Default 587.
//   SMTP_USER     the login, usually the full email address
//   SMTP_PASS     the password (for Gmail: a 16-letter App Password, not your normal password)
//   EMAIL_FROM    optional, e.g. "Roomider <hello@yourdomain.com>". Default: "Roomider <SMTP_USER>".
//                 Gmail only allows sending as the signed-in address (or its verified aliases).
import nodemailer, { type Transporter } from 'nodemailer';

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (transporter) return transporter;
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) {
    throw new Error('Email is not set up: add SMTP_HOST, SMTP_USER and SMTP_PASS to the environment.');
  }
  const port = Number(process.env.SMTP_PORT ?? 587);
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // 465 = SSL from the start; 587 upgrades with STARTTLS
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return transporter;
}

export type Mail = { to: string; subject: string; html: string; text: string };

export async function sendMail(mail: Mail): Promise<void> {
  const from = process.env.EMAIL_FROM || `Roomider <${process.env.SMTP_USER}>`;
  await getTransporter().sendMail({ from, ...mail });
}
