import type { APIRoute } from 'astro';
import { authConfigured, startUrl } from '../../../../lib/planner/auth';
import { notFound, PRIVATE_HEADERS } from '../../../../lib/planner/access';

export const prerender = false;

// "Sign in with Google" button: sends the browser to Google's account picker.
export const GET: APIRoute = ({ url, cookies }) => {
  if (!authConfigured()) return notFound();
  return new Response(null, { status: 302, headers: { ...PRIVATE_HEADERS, location: startUrl(url, cookies) } });
};
