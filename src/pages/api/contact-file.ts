import type { APIRoute } from 'astro';
import { timingSafeEqual } from 'node:crypto';
import { get } from '@vercel/blob';
import { sign, blobConfigured } from '../../lib/contact';

export const prerender = false;
const OK = /^contact\/\d{4}-\d{2}\/[0-9a-f-]{36}\.(jpg|png|gif|webp)$/;

// Opens one attachment from a Contact message. Only the signed link saved in the sheet works.
export const GET: APIRoute = async ({ url }) => {
  const p = url.searchParams.get('p') || '', s = url.searchParams.get('s') || '';
  const good = sign(p);
  if (!blobConfigured() || !OK.test(p) || s.length !== good.length || !timingSafeEqual(Buffer.from(s), Buffer.from(good))) return new Response('Not found', { status: 404 });
  const r = await get(p, { access: 'private' });
  if (!r || r.statusCode !== 200) return new Response('Not found', { status: 404 });
  return new Response(r.stream, { headers: { 'content-type': r.blob.contentType, 'content-disposition': 'inline', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff' } });
};
