// Saves from the Money screen: Log payment adds to an item's Paid cell and writes a dated note.
import type { APIRoute } from 'astro';
import { apiGuard, json } from '../../../lib/planner/access';
import { robotConfigured } from '../../../lib/planner/sheets';
import { logPayment, StaleRowError, NotWritableError, BUDGET_STATUSES } from '../../../lib/planner/commandCenter';
import { whoIs } from '../../../lib/planner/data';

export const prerender = false;

export const POST: APIRoute = async ({ request, url, cookies }) => {
  const g = await apiGuard(request, url, cookies);
  if (g instanceof Response) return g;
  const { row, item, amount, note = '', status = '' } = g.body || {};
  if (typeof row !== 'number' || typeof item !== 'string' || !item) return json(400, { ok: false, error: 'bad-request' });
  const amt = Math.round(Number(amount) * 100) / 100;
  if (!(amt > 0 && amt < 1_000_000)) return json(400, { ok: false, error: 'bad-amount' });
  if (typeof note !== 'string' || note.length > 300) return json(400, { ok: false, error: 'bad-note' });
  if (status && !BUDGET_STATUSES.includes(status)) return json(400, { ok: false, error: 'bad-status' });
  if (!robotConfigured()) return json(200, { ok: true, practice: true, amount: amt });
  try {
    const r = await logPayment(row, item, whoIs(g.email ?? undefined), amt, note, status || undefined);
    return json(200, { ok: true, amount: amt, paid: r.paid });
  } catch (e) {
    if (e instanceof StaleRowError) return json(409, { ok: false, error: 'stale' });
    if (e instanceof NotWritableError) return json(422, { ok: false, error: 'not-writable' });
    console.error('planner payment save', (e as Error).message);
    return json(502, { ok: false, error: 'sheet' });
  }
};
