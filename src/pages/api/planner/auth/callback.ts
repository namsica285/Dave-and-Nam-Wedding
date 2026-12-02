import type { APIRoute } from 'astro';
import { authConfigured, finish } from '../../../../lib/planner/auth';
import { notFound, PRIVATE_HEADERS } from '../../../../lib/planner/access';

export const prerender = false;

// Google sends the browser back here. Signed in and on the list: go to Today. Otherwise: back to sign-in with a reason.
export const GET: APIRoute = async ({ url, cookies }) => {
  if (!authConfigured()) return notFound();
  let to = '/planner/';
  try {
    const r = await finish(url, cookies);
    if (!r.ok) to = `/planner/sign-in/?e=${r.reason}`;
  } catch (e) {
    console.error('planner auth callback', (e as Error).message);
    to = '/planner/sign-in/?e=google';
  }
  return new Response(null, { status: 302, headers: { ...PRIVATE_HEADERS, location: to } });
};
