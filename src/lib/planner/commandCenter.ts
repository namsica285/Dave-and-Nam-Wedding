// Reads and writes the Command Center for the planner (Step 3: Timeline and Budget).
//
// Safety rules (agreed with Nam, Dec 2 2026):
// - Columns are found by their header name in row 1, never by letter, so moving a column doesn't break anything.
// - Rows have no ID column. A save names the row number AND the row's text (task or item). Before writing, the row
//   is read again; if the text no longer matches (someone sorted, moved or edited it), nothing is written.
// - Only plain input cells are written: Timeline Status and Notes; Budget Paid, Status and Notes. A cell that holds a
//   formula is never overwritten.
// - Guest data is never read. The Dashboard is read for its labelled numbers only.
import { ccApi } from './sheets';

export const TASK_STATUSES = ['To do', 'In progress', 'Done'] as const;
export const BUDGET_STATUSES = ['Estimate', 'Quoted', 'Booked', 'Paid in full'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export type Task = { row: number; phase: string; task: string; due: string | null; owner: string; status: string; notes: string };
export type BudgetLine = { row: number; category: string; item: string; planned: number; paid: number; status: string; notes: string };
export type Glance = {
  weddingDate: string | null; target: number; ceiling: number; planned: number; paid: number;
  guestsExpected: number; guestsConfirmed: number; inviteList: number; vendorsBooked: number; vendorsOpen: number;
};

export class StaleRowError extends Error {}
export class NotWritableError extends Error {}

const TL = 'Timeline';
const BG = 'Budget';
const DB = 'Dashboard';

/** Google stores dates as days since Dec 30, 1899. */
export function serialToIso(n: unknown): string | null {
  if (typeof n !== 'number' || !isFinite(n) || n < 1) return null;
  return new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 86_400_000).toISOString().slice(0, 10);
}
const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : 0);
const str = (v: unknown) => (v == null ? '' : String(v)).trim();
const q = (tab: string) => `'${tab.replace(/'/g, "''")}'`;
export function colLetter(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function headerIndex(header: unknown[], names: string[]): Record<string, number> {
  const h = header.map((x) => str(x).toLowerCase());
  const out: Record<string, number> = {};
  for (const name of names) {
    const i = h.indexOf(name.toLowerCase());
    if (i < 0) throw new Error(`column "${name}" not found`);
    out[name] = i;
  }
  return out;
}

async function getRanges(ranges: string[], render: 'UNFORMATTED_VALUE' | 'FORMULA' = 'UNFORMATTED_VALUE'): Promise<unknown[][][]> {
  const p = new URLSearchParams({ valueRenderOption: render, dateTimeRenderOption: 'SERIAL_NUMBER' });
  for (const r of ranges) p.append('ranges', r);
  const j = await ccApi(`/values:batchGet?${p}`);
  return (j.valueRanges || []).map((v: any) => v.values || []);
}

const TASK_COLS = ['Phase', 'Task', 'Due', 'Owner', 'Status', 'Notes'];
const BUDGET_COLS = ['Category', 'Item', 'Planned ($)', 'Paid ($)', 'Status', 'Notes'];

function toTasks(rows: unknown[][]): Task[] {
  const [header = [], ...body] = rows;
  const c = headerIndex(header, TASK_COLS);
  return body
    .map((r, i) => ({ row: i + 2, phase: str(r[c.Phase]), task: str(r[c.Task]), due: serialToIso(r[c.Due]), owner: str(r[c.Owner]), status: str(r[c.Status]) || 'To do', notes: str(r[c.Notes]) }))
    .filter((t) => t.task);
}
function toBudget(rows: unknown[][]): BudgetLine[] {
  const [header = [], ...body] = rows;
  const c = headerIndex(header, BUDGET_COLS);
  return body
    .map((r, i) => ({ row: i + 2, category: str(r[c.Category]), item: str(r[c.Item]), planned: num(r[c['Planned ($)']]), paid: num(r[c['Paid ($)']]), status: str(r[c.Status]), notes: str(r[c.Notes]) }))
    .filter((b) => b.item);
}
/** The Dashboard's labelled numbers: a label in one cell, its value in the next cell to the right. */
function toGlance(rows: unknown[][]): Glance {
  const map = new Map<string, unknown>();
  for (const r of rows) for (let i = 0; i < r.length - 1; i++) { const k = str(r[i]).toLowerCase(); if (k && !map.has(k)) map.set(k, r[i + 1]); }
  const g = (k: string) => map.get(k.toLowerCase());
  return {
    weddingDate: serialToIso(g('Target date')),
    target: num(g('Budget target ($)')), ceiling: num(g('Budget ceiling ($)')),
    planned: num(g('Planned spend ($)')), paid: num(g('Paid so far ($)')),
    guestsExpected: num(g('Guests expected')), guestsConfirmed: num(g('Guests confirmed')), inviteList: num(g('Everyone on invite list')),
    vendorsBooked: num(g('Vendors booked')), vendorsOpen: num(g('Vendors still open')),
  };
}

export async function readAll(): Promise<{ tasks: Task[]; budget: BudgetLine[]; glance: Glance }> {
  const [t, b, d] = await getRanges([`${q(TL)}!A1:Z500`, `${q(BG)}!A1:Z500`, `${q(DB)}!A1:H40`]);
  return { tasks: toTasks(t), budget: toBudget(b), glance: toGlance(d) };
}

/** Re-reads one row (values and formulas) and checks it is still the one the person tapped. */
async function freshRow(tab: string, cols: string[], row: number, keyCol: string, expect: string) {
  if (!Number.isInteger(row) || row < 2 || row > 2000) throw new StaleRowError('bad row');
  const [header, vals, forms] = await Promise.all([
    getRanges([`${q(tab)}!1:1`]).then((x) => x[0]?.[0] || []),
    getRanges([`${q(tab)}!${row}:${row}`]).then((x) => x[0]?.[0] || []),
    getRanges([`${q(tab)}!${row}:${row}`], 'FORMULA').then((x) => x[0]?.[0] || []),
  ]);
  const c = headerIndex(header, cols);
  if (str(vals[c[keyCol]]) !== expect.trim()) throw new StaleRowError('row changed');
  const isFormula = (col: string) => String(forms[c[col]] ?? '').startsWith('=');
  return { c, vals, isFormula };
}

async function write(tab: string, cells: { col: number; row: number; value: string | number }[]) {
  await ccApi('/values:batchUpdate', {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: cells.map((x) => ({ range: `${q(tab)}!${colLetter(x.col)}${x.row}`, values: [[x.value]] })),
    }),
  });
}

/** "Dec 2 (Nam): text", added on a new line under any existing note. Never erases what's there. */
export function appendNote(existing: string, who: string, text: string, now = new Date()): string {
  const day = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Chicago' });
  const line = `${day} (${who}): ${text.trim()}`;
  return existing.trim() ? `${existing.trim()}\n${line}` : line;
}
/** A note that starts with "=", "+", "-" or "@" could be read as a formula; a leading apostrophe keeps it plain text. */
const plain = (s: string) => (/^[=+\-@]/.test(s) ? `'${s}` : s);

export async function setTaskStatus(row: number, task: string, status: TaskStatus): Promise<void> {
  if (!TASK_STATUSES.includes(status)) throw new NotWritableError('status');
  const { c, isFormula } = await freshRow(TL, TASK_COLS, row, 'Task', task);
  if (isFormula('Status')) throw new NotWritableError('Status is a formula');
  await write(TL, [{ col: c.Status, row, value: status }]);
}

export async function addTaskNote(row: number, task: string, who: string, text: string): Promise<string> {
  const { c, vals, isFormula } = await freshRow(TL, TASK_COLS, row, 'Task', task);
  if (isFormula('Notes')) throw new NotWritableError('Notes is a formula');
  const next = appendNote(str(vals[c.Notes]), who, text);
  await write(TL, [{ col: c.Notes, row, value: plain(next) }]);
  return next;
}

export async function logPayment(row: number, item: string, who: string, amount: number, note: string, status?: string): Promise<{ paid: number }> {
  if (!(amount > 0 && amount < 1_000_000)) throw new NotWritableError('amount');
  if (status && !BUDGET_STATUSES.includes(status as any)) throw new NotWritableError('status');
  const { c, vals, isFormula } = await freshRow(BG, BUDGET_COLS, row, 'Item', item);
  if (isFormula('Paid ($)') || isFormula('Notes') || (status && isFormula('Status'))) throw new NotWritableError('formula cell');
  const paid = Math.round((num(vals[c['Paid ($)']]) + amount) * 100) / 100;
  const cents = amount % 1 ? 2 : 0;
  const money = amount.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: cents, maximumFractionDigits: cents });
  const noteText = `paid ${money}${note.trim() ? `. ${note.trim()}` : ''}`;
  const cells: { col: number; row: number; value: string | number }[] = [
    { col: c['Paid ($)'], row, value: paid },
    { col: c.Notes, row, value: plain(appendNote(str(vals[c.Notes]), who, noteText)) },
  ];
  if (status) cells.push({ col: c.Status, row, value: status });
  await write(BG, cells);
  return { paid };
}
