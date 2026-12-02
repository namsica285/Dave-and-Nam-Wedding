// Who may open the planner.
// - Sign-in not set up yet: CLOSED on the live site (404); preview links and local runs show practice data.
// - Sign-in set up: only a signed-in email from PLANNER_ALLOWED_EMAILS gets in; everyone else is sent to sign in.
import type { AstroCookies } from 'astro';
import { authConfigured, currentUser } from './auth';

export type Gate = { kind: 'closed' } | { kind: 'practice' } | { kind: 'signin' } | { kind: 'user'; email: string };

export function gate(cookies: AstroCookies): Gate {
  if (!authConfigured()) return process.env.VERCEL_ENV === 'production' ? { kind: 'closed' } : { kind: 'practice' };
  const email = currentUser(cookies);
  return email ? { kind: 'user', email } : { kind: 'signin' };
}

/** Headers for every planner page and planner API answer: never cached, never indexed. */
export const PRIVATE_HEADERS: Record<string, string> = {
  'cache-control': 'private, no-store',
  'x-robots-tag': 'noindex, nofollow',
};

export const notFound = () => new Response('Not found', { status: 404, headers: PRIVATE_HEADERS });
export const toSignIn = () => new Response(null, { status: 302, headers: { ...PRIVATE_HEADERS, location: '/planner/sign-in/' } });
