// Saves from the Vendors screen: change a vendor's Status, Quote or Deposit, or add a dated note (newest on top, like the sheet).
// A Quote or Deposit change also keeps the old wording as a note.
import type { APIRoute } from 'astro';
import { apiGuard, json } from '../../../lib/planner/access';
import { robotConfigured } from '../../../lib/planner/sheets';
import { setVendorStatus, addVendorNote, setVendorText, StaleRowError, NotWritableError, VENDOR_STATUSES, type VendorStatus } from '../../../lib/planner/commandCenter';
import { whoIs } from '../../../lib/planner/data';

export const prerender = false;

export const POST: APIRoute = async ({ request, url, cookies }) => {
  const g = await apiGuard(request, url, cookies);
  if (g instanceof Response) return g;
  const { row, name, action, status, note, value } = g.body || {};
  if (typeof row !== 'number' || typeof name !== 'string' || !name) return json(400, { ok: false, error: 'bad-request' });
  if (action === 'status' && !VENDOR_STATUSES.includes(status)) return json(400, { ok: false, error: 'bad-status' });
  if (action === 'note' && (typeof note !== 'string' || !note.trim() || note.length > 500)) return json(400, { ok: false, error: 'bad-note' });
  const textField = action === 'quote' || action === 'deposit';
  if (textField && (typeof value !== 'string' || value.length > 500)) return json(400, { ok: false, error: 'bad-value' });
  if (action !== 'status' && action !== 'note' && !textField) return json(400, { ok: false, error: 'bad-action' });
  if (!robotConfigured()) return json(200, { ok: true, practice: true });
  try {
    if (action === 'status') { await setVendorStatus(row, name, status as VendorStatus); return json(200, { ok: true, status }); }
    if (textField) { const r = await setVendorText(row, name, action, value, whoIs(g.email ?? undefined)); return json(200, { ok: true, value: value.trim(), notes: r.notes }); }
    const notes = await addVendorNote(row, name, whoIs(g.email ?? undefined), note);
    return json(200, { ok: true, notes });
  } catch (e) {
    if (e instanceof StaleRowError) return json(409, { ok: false, error: 'stale' });
    if (e instanceof NotWritableError) return json(422, { ok: false, error: 'not-writable' });
    console.error('planner vendor save', (e as Error).message);
    return json(502, { ok: false, error: 'sheet' });
  }
};
