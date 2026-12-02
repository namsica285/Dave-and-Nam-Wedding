// Saves from the Money screen: edit a budget line (Category, Item, Estimate, Quote, Status, Due) or add a new one.
// Planned stays a formula in the sheet. Every change adds a dated note with the old values.
import type { APIRoute } from 'astro';
import { apiGuard, json } from '../../../lib/planner/access';
import { robotConfigured } from '../../../lib/planner/sheets';
import {
  updateBudgetLine, addBudgetLine, StaleRowError, NotWritableError, DuplicateError, FullError, BUDGET_STATUSES, type BudgetEdit,
} from '../../../lib/planner/commandCenter';
import { whoIs } from '../../../lib/planner/data';

export const prerender = false;

const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim().length <= max ? v.trim() : null);
const amount = (v: unknown) => { if (v === '' || v == null) return 0; const n = Math.round(Number(String(v).replace(/[$,\s]/g, '')) * 100) / 100; return n >= 0 && n < 10_000_000 ? n : null; };

export const POST: APIRoute = async ({ request, url, cookies }) => {
  const g = await apiGuard(request, url, cookies);
  if (g instanceof Response) return g;
  const b = g.body || {};
  const edit: BudgetEdit = {};
  for (const [k, max] of [['category', 60], ['item', 300]] as const) if (b[k] !== undefined) { const t = text(b[k], max); if (t == null || !t) return json(400, { ok: false, error: `bad-${k}` }); edit[k] = t; }
  for (const k of ['estimate', 'quote'] as const) if (b[k] !== undefined) { const n = amount(b[k]); if (n == null) return json(400, { ok: false, error: 'bad-amount' }); edit[k] = n; }
  if (b.status !== undefined) { if (!BUDGET_STATUSES.includes(b.status)) return json(400, { ok: false, error: 'bad-status' }); edit.status = b.status; }
  if (b.due !== undefined) { if (b.due && !/^\d{4}-\d{2}-\d{2}$/.test(b.due)) return json(400, { ok: false, error: 'bad-due' }); edit.due = b.due || null; }
  const note = text(b.note ?? '', 300);
  if (note == null) return json(400, { ok: false, error: 'bad-note' });
  if (b.action !== 'edit' && b.action !== 'add') return json(400, { ok: false, error: 'bad-action' });
  if (b.action === 'edit' && (typeof b.row !== 'number' || typeof b.was !== 'string' || !b.was)) return json(400, { ok: false, error: 'bad-request' });
  if (b.action === 'add' && (!edit.category || !edit.item)) return json(400, { ok: false, error: 'need-item' });
  if (!robotConfigured()) return json(200, { ok: true, practice: true });
  const who = whoIs(g.email ?? undefined);
  try {
    if (b.action === 'add') { const r = await addBudgetLine(who, { ...edit, category: edit.category!, item: edit.item!, note }); return json(200, { ok: true, row: r.row }); }
    const r = await updateBudgetLine(b.row, b.was, who, edit, note);
    return json(200, { ok: true, changed: r.changed });
  } catch (e) {
    if (e instanceof StaleRowError) return json(409, { ok: false, error: 'stale' });
    if (e instanceof DuplicateError) return json(409, { ok: false, error: 'duplicate' });
    if (e instanceof FullError) return json(409, { ok: false, error: 'full' });
    if (e instanceof NotWritableError) return json(422, { ok: false, error: 'not-writable' });
    console.error('planner budget save', (e as Error).message);
    return json(502, { ok: false, error: 'sheet' });
  }
};
