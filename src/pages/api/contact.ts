import type { APIRoute } from 'astro';
import { sendContact, tooMany, noteSent } from '../../lib/contact';

export const prerender = false;
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || clientAddress || 'unknown';
  let body: any;
  try { body = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  // Hidden "website" field: people never fill it in, simple bots do. Pretend it worked.
  if (body.website) return json({ ok: true });
  if (tooMany(ip)) return json({ error: 'many' }, 429);
  try {
    const r = await sendContact(body);
    if (!r.ok) return json({ error: r.error }, r.error === 'server' ? 500 : 400);
    noteSent(ip);
    return json({ ok: true, practice: r.practice });
  } catch (e) {
    console.error('contact', (e as Error).message);
    return json({ error: 'server' }, 500);
  }
};
