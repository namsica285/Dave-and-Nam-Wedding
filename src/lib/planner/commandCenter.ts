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

// ---------- Step 4: Vendors (read, plus Status and Notes saves) ----------
// Same safety rules as above. Vendor notes in the sheet keep the newest update at the TOP, so a new note is added
// above the older ones there (Timeline and Budget notes add at the bottom, as those tabs already do).
export const VENDOR_STATUSES = ['Researching', 'Contacted', 'Quoted', 'Booked', 'Not needed'] as const;
export type VendorStatus = (typeof VENDOR_STATUSES)[number];
export type Vendor = { row: number; category: string; name: string; status: string; quote: string; deposit: string; contact: string; notes: string };
const VD = 'Vendors';
const VENDOR_COLS = ['Category', 'Name', 'Status', 'Quote ($)', 'Deposit due', 'Contact', 'Notes'];

export async function readVendors(): Promise<Vendor[]> {
  const [rows] = await getRanges([`${q(VD)}!A1:Z200`]);
  const [header = [], ...body] = rows;
  const c = headerIndex(header, VENDOR_COLS);
  return body
    .map((r, i) => ({
      row: i + 2, category: str(r[c.Category]), name: str(r[c.Name]), status: str(r[c.Status]),
      quote: str(r[c['Quote ($)']]), deposit: str(r[c['Deposit due']]), contact: str(r[c.Contact]), notes: str(r[c.Notes]),
    }))
    .filter((v) => v.name || v.category);
}

export async function setVendorStatus(row: number, name: string, status: VendorStatus): Promise<void> {
  if (!VENDOR_STATUSES.includes(status)) throw new NotWritableError('status');
  const { c, isFormula } = await freshRow(VD, VENDOR_COLS, row, 'Name', name);
  if (isFormula('Status')) throw new NotWritableError('Status is a formula');
  await write(VD, [{ col: c.Status, row, value: status }]);
}

/** "Dec 2 (Nam): text" on top, then the older notes underneath, unchanged. */
export function prependNote(existing: string, who: string, text: string, now = new Date()): string {
  const day = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Chicago' });
  const line = `${day} (${who}): ${text.trim()}`;
  return existing.trim() ? `${line}\n${existing.trim()}` : line;
}

export async function addVendorNote(row: number, name: string, who: string, text: string): Promise<string> {
  const { c, vals, isFormula } = await freshRow(VD, VENDOR_COLS, row, 'Name', name);
  if (isFormula('Notes')) throw new NotWritableError('Notes is a formula');
  const next = prependNote(str(vals[c.Notes]), who, text);
  await write(VD, [{ col: c.Notes, row, value: plain(next) }]);
  return next;
}

// ---------- Step 4: Guests (counts only, read-only) ----------
// The hidden "Guest summary" tab also has a column of guest NAMES. The planner never asks for it: it reads the
// header row first, then requests ONLY the count columns below, one column at a time. Names, notes and anything
// else never leave Google. Group labels ("Dave's friends") are read so the counts have a name.
export type GuestGroup = {
  group: string; side: string; status: string; count: number; onList: number; invite: number; tentative: number;
  wontGo: number; kids: number; halal: number; vegan: number; glutenFree: number;
};
const GS = 'Guest summary';
const GUEST_COLS: Record<keyof GuestGroup, string> = {
  group: 'Group or household', side: 'Side', status: 'Status', count: 'Count', onList: 'On invite list (people)',
  invite: 'Will Get an Invite', tentative: 'Tentative', wontGo: "Probably won't go", kids: 'Kids in Count',
  halal: 'Halal', vegan: 'Vegan', glutenFree: 'Gluten-free',
};

export async function readGuestCounts(): Promise<GuestGroup[]> {
  const [[header = []]] = await getRanges([`${q(GS)}!1:1`]);
  const h = header.map((x) => str(x).toLowerCase());
  const keys = Object.keys(GUEST_COLS) as (keyof GuestGroup)[];
  const idx = keys.map((k) => h.indexOf(GUEST_COLS[k].toLowerCase()));
  if (idx[0] < 0 || idx[3] < 0) throw new Error('Guest summary: group or count column not found');
  const wanted = keys.map((k, i) => ({ k, i: idx[i] })).filter((x) => x.i >= 0);
  const cols = await getRanges(wanted.map((x) => `${q(GS)}!${colLetter(x.i)}2:${colLetter(x.i)}100`));
  const n = Math.max(0, ...cols.map((c) => c.length));
  const out: GuestGroup[] = [];
  for (let r = 0; r < n; r++) {
    const g = { group: '', side: '', status: '', count: 0, onList: 0, invite: 0, tentative: 0, wontGo: 0, kids: 0, halal: 0, vegan: 0, glutenFree: 0 } as GuestGroup;
    wanted.forEach((x, j) => {
      const v = cols[j][r]?.[0];
      if (x.k === 'group' || x.k === 'side' || x.k === 'status') (g as any)[x.k] = str(v);
      else (g as any)[x.k] = typeof v === 'number' ? v : Number(str(v)) || 0;
    });
    if (g.group) out.push(g);
  }
  return out;
}

/** Just the Dashboard's labelled numbers. */
export async function readGlance(): Promise<Glance> {
  const [d] = await getRanges([`${q(DB)}!A1:H40`]);
  return toGlance(d);
}

/** Changes a vendor's Quote or Deposit text. The old wording is kept as a dated note on top, so a typo loses nothing. */
export async function setVendorText(row: number, name: string, field: 'quote' | 'deposit', value: string, who: string): Promise<{ notes: string }> {
  const col = field === 'quote' ? 'Quote ($)' : 'Deposit due';
  const label = field === 'quote' ? 'Quote' : 'Deposit';
  const v = value.trim();
  if (v.length > 500) throw new NotWritableError('too long');
  const { c, vals, isFormula } = await freshRow(VD, VENDOR_COLS, row, 'Name', name);
  if (isFormula(col) || isFormula('Notes')) throw new NotWritableError('formula cell');
  const old = str(vals[c[col]]);
  if (old === v) return { notes: str(vals[c.Notes]) };
  const notes = prependNote(str(vals[c.Notes]), who, old ? `${label} changed. It was: ${old}` : `${label} added.`);
  await write(VD, [{ col: c[col], row, value: plain(v) }, { col: c.Notes, row, value: plain(notes) }]);
  return { notes };
}
