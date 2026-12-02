import type { APIRoute } from 'astro';
import { signOut } from '../../../../lib/planner/auth';
import { PRIVATE_HEADERS } from '../../../../lib/planner/access';

export const prerender = false;

export const POST: APIRoute = ({ url, cookies }) => {
  signOut(url, cookies);
  return new Response(null, { status: 303, headers: { ...PRIVATE_HEADERS, location: '/planner/sign-in/?e=out' } });
};
