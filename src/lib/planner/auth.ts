// "Sign in with Google" for the private planner, limited to a short list of email addresses.
// No sign-in library: the standard Google flow (authorization code + PKCE), done by hand so every step is visible.
//
// Settings (Vercel > Project > Settings > Environment Variables, for Production and Preview):
//   GOOGLE_OAUTH_CLIENT_ID      from Google Cloud > APIs & Services > Credentials (a "Web application" client)
//   GOOGLE_OAUTH_CLIENT_SECRET  same place; secret
//   PLANNER_ALLOWED_EMAILS      comma-separated, e.g. "nam@example.com, dave@example.com" (kept out of the repo)
//   PLANNER_SESSION_SECRET      optional; any long random text. Falls back to the client secret.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { AstroCookies } from 'astro';

const SESSION = 'pl_session';
const FLOW = 'pl_oauth';
const SESSION_DAYS = 30;

const env = (k: string) => (process.env[k] || '').trim();
export const authConfigured = () => !!(env('GOOGLE_OAUTH_CLIENT_ID') && env('GOOGLE_OAUTH_CLIENT_SECRET') && allowedEmails().length);
export const allowedEmails = () => env('PLANNER_ALLOWED_EMAILS').toLowerCase().split(/[\s,;]+/).filter((e) => e.includes('@'));
const isAllowed = (email: string) => allowedEmails().includes(email.toLowerCase());
const key = () => env('PLANNER_SESSION_SECRET') || env('GOOGLE_OAUTH_CLIENT_SECRET');

const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const hmac = (s: string) => createHmac('sha256', key()).update(s).digest('base64url');
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const cookieOpts = (url: URL, maxAge: number) => ({ path: '/', httpOnly: true, secure: url.protocol === 'https:', sameSite: 'lax' as const, maxAge });

export const callbackUrl = (url: URL) => `${url.origin}/api/planner/auth/callback/`;

/** Signed-in email if the session cookie is valid and the email is still on the list; otherwise null. */
export function currentUser(cookies: AstroCookies): string | null {
  if (!authConfigured()) return null;
  const raw = cookies.get(SESSION)?.value;
  if (!raw) return null;
  const [body, sig] = raw.split('.');
  if (!body || !sig || !same(sig, hmac(body))) return null;
  try {
    const { e, x } = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (typeof e !== 'string' || typeof x !== 'number' || x < Date.now()) return null;
    return isAllowed(e) ? e : null; // removing an email from the list signs that person out at once
  } catch { return null; }
}

/** Step 1 of the Google flow: remember a one-time state and PKCE verifier, then send the browser to Google. */
export function startUrl(url: URL, cookies: AstroCookies): string {
  const state = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(48));
  const challenge = b64url(createHash('sha256').update(verifier).digest());
  const flow = b64url(JSON.stringify({ s: state, v: verifier }));
  cookies.set(FLOW, `${flow}.${hmac(flow)}`, cookieOpts(url, 600));
  const q = new URLSearchParams({
    client_id: env('GOOGLE_OAUTH_CLIENT_ID'), redirect_uri: callbackUrl(url), response_type: 'code',
    scope: 'openid email', state, code_challenge: challenge, code_challenge_method: 'S256',
    prompt: 'select_account', // always show the account picker, so trying a different account is easy
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export type FinishResult = { ok: true; email: string } | { ok: false; reason: 'state' | 'denied' | 'google' | 'not-allowed'; email?: string };

/** Step 2: Google sent the browser back with a code. Check the state, swap the code for the account's email, check the list. */
export async function finish(url: URL, cookies: AstroCookies): Promise<FinishResult> {
  const raw = cookies.get(FLOW)?.value || '';
  cookies.delete(FLOW, { path: '/' });
  if (url.searchParams.get('error')) return { ok: false, reason: 'denied' };
  const [flow, sig] = raw.split('.');
  if (!flow || !sig || !same(sig, hmac(flow))) return { ok: false, reason: 'state' };
  let saved: { s: string; v: string };
  try { saved = JSON.parse(Buffer.from(flow, 'base64url').toString()); } catch { return { ok: false, reason: 'state' }; }
  const state = url.searchParams.get('state') || '';
  const code = url.searchParams.get('code') || '';
  if (!code || !same(state, saved.s)) return { ok: false, reason: 'state' };

  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, code_verifier: saved.v, grant_type: 'authorization_code', redirect_uri: callbackUrl(url),
      client_id: env('GOOGLE_OAUTH_CLIENT_ID'), client_secret: env('GOOGLE_OAUTH_CLIENT_SECRET'),
    }),
  });
  if (!r.ok) { console.error('planner auth token', r.status); return { ok: false, reason: 'google' }; }
  const { id_token } = await r.json();
  // The ID token came straight from Google over HTTPS in exchange for our secret, so its contents can be trusted
  // as-is (OpenID Connect Core 3.1.3.7); we still check who it was issued to and that it is current.
  let claims: any;
  try { claims = JSON.parse(Buffer.from(String(id_token).split('.')[1], 'base64url').toString()); } catch { return { ok: false, reason: 'google' }; }
  const issOk = claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
  if (!issOk || claims.aud !== env('GOOGLE_OAUTH_CLIENT_ID') || claims.exp * 1000 < Date.now() || claims.email_verified !== true) return { ok: false, reason: 'google' };
  const email = String(claims.email || '').toLowerCase();
  if (!isAllowed(email)) return { ok: false, reason: 'not-allowed', email };

  startSession(url, cookies, email);
  return { ok: true, email };
}

/** Signs this browser in as `email` for SESSION_DAYS. Callers must have proven who it is (Google or Face ID). */
export function startSession(url: URL, cookies: AstroCookies, email: string) {
  const body = b64url(JSON.stringify({ e: email.toLowerCase(), x: Date.now() + SESSION_DAYS * 86_400_000 }));
  cookies.set(SESSION, `${body}.${hmac(body)}`, cookieOpts(url, SESSION_DAYS * 86_400));
}
export const emailAllowed = (email: string) => isAllowed(email);

/** A short-lived signed cookie holding one value (used for the Face ID challenge). */
export function setSigned(url: URL, cookies: AstroCookies, name: string, value: unknown, seconds: number) {
  const body = b64url(JSON.stringify({ v: value, x: Date.now() + seconds * 1000 }));
  cookies.set(name, `${body}.${hmac(body)}`, cookieOpts(url, seconds));
}
export function takeSigned<T>(cookies: AstroCookies, name: string): T | null {
  const raw = cookies.get(name)?.value || '';
  cookies.delete(name, { path: '/' });
  const [body, sig] = raw.split('.');
  if (!body || !sig || !same(sig, hmac(body))) return null;
  try { const { v, x } = JSON.parse(Buffer.from(body, 'base64url').toString()); return x > Date.now() ? (v as T) : null; } catch { return null; }
}

export function signOut(url: URL, cookies: AstroCookies) {
  cookies.delete(SESSION, { path: '/', secure: url.protocol === 'https:', httpOnly: true, sameSite: 'lax' });
}
