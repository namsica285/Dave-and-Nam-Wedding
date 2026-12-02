// Locks the planner: ends this browser's session. Called by the page itself when the Home Screen app is left
// (see the lock script in layouts/Planner.astro). It only ever REDUCES access, so it needs no sign-in and no JSON body;
// a request that names a different site as its origin is still refused.
import type { APIRoute } from 'astro';
import { signOut } from '../../../../lib/planner/auth';
import { PRIVATE_HEADERS } from '../../../../lib/planner/access';

export const prerender = false;

export const POST: APIRoute = ({ request, url, cookies }) => {
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) return new Response(null, { status: 403, headers: PRIVATE_HEADERS });
  signOut(url, cookies);
  return new Response(null, { status: 204, headers: PRIVATE_HEADERS });
};
