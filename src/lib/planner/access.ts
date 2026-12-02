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

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...PRIVATE_HEADERS, 'content-type': 'application/json' } });
export { json };

/**
 * Checks for every planner save: same-site JSON request from a signed-in person on the list.
 * Returns the person's email (or null in practice mode, where nothing is saved), or a Response to send back.
 */
export async function apiGuard(request: Request, url: URL, cookies: AstroCookies): Promise<{ email: string | null; body: any } | Response> {
  const g = gate(cookies);
  if (g.kind === 'closed') return notFound();
  if (g.kind === 'signin') return json(401, { ok: false, error: 'signed-out' });
  const origin = request.headers.get('origin');
  if (!origin || origin !== url.origin) return json(403, { ok: false, error: 'origin' });
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json(415, { ok: false, error: 'type' });
  let body: any;
  try { body = await request.json(); } catch { return json(400, { ok: false, error: 'bad-json' }); }
  return { email: g.kind === 'user' ? g.email : null, body };
}
