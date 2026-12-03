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

export type Task = { row: number; phase: string; task: string; due: string | null; owner: string; status: string; notes: string; summary?: string };
export type BudgetLine = {
  row: number; category: string; item: string; planned: number; paid: number; status: string; notes: string;
  estimate: number; quote: number; due: string | null;
  /** Cells that hold a formula in the sheet (worked out from the guest count or date), so the planner won't change them. */
  locked: { estimate: boolean; quote: boolean };
};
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

/** The optional "Summary" column (filled by Gemini's =AI() or by hand). Missing column, blanks, errors and
 *  still-generating cells and "No notes yet" all count as no summary, so the planner falls back to the newest note. */
function summaryAt(header: unknown[], r: unknown[]): string {
  const i = header.map((x) => str(x).toLowerCase()).indexOf('summary');
  const v = i < 0 ? '' : str(r[i]);
  return !v || v.startsWith('#') || /^(loading|generating|no notes yet)/i.test(v) ? '' : v;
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
    .map((r, i) => ({ row: i + 2, phase: str(r[c.Phase]), task: str(r[c.Task]), due: serialToIso(r[c.Due]), owner: str(r[c.Owner]), status: str(r[c.Status]) || 'To do', notes: str(r[c.Notes]), summary: summaryAt(header, r) }))
    .filter((t) => t.task);
}
const BUDGET_EDIT_COLS = ['Category', 'Item', 'Estimate ($)', 'Quote ($)', 'Planned ($)', 'Paid ($)', 'Status', 'Due', 'Notes'];
function toBudget(rows: unknown[][], formulas: unknown[][] = []): BudgetLine[] {
  const [header = [], ...body] = rows;
  const c = headerIndex(header, BUDGET_EDIT_COLS);
  const isF = (i: number, col: string) => String(formulas[i + 1]?.[c[col]] ?? '').startsWith('=');
  return body
    .map((r, i) => ({
      row: i + 2, category: str(r[c.Category]), item: str(r[c.Item]), planned: num(r[c['Planned ($)']]), paid: num(r[c['Paid ($)']]),
      status: str(r[c.Status]), notes: str(r[c.Notes]), estimate: num(r[c['Estimate ($)']]), quote: num(r[c['Quote ($)']]), due: serialToIso(r[c.Due]),
      locked: { estimate: isF(i, 'Estimate ($)'), quote: isF(i, 'Quote ($)') },
    }))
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
  const [[t, b, d], [bf]] = await Promise.all([
    getRanges([`${q(TL)}!A1:Z500`, `${q(BG)}!A1:Z500`, `${q(DB)}!A1:H40`]),
    getRanges([`${q(BG)}!A1:Z500`], 'FORMULA'),
  ]);
  return { tasks: toTasks(t), budget: toBudget(b, bf), glance: toGlance(d) };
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

/** Moves a task's Due date (or clears it with null). Writes only the Due cell, plus a dated note with the old and new date. A Due that holds a formula (like "Wedding day") is never overwritten. */
export async function setTaskDue(row: number, task: string, who: string, due: string | null): Promise<{ notes: string; due: string | null }> {
  if (due !== null && !isoOkDate(due)) throw new NotWritableError('due');
  const { c, vals, isFormula } = await freshRow(TL, TASK_COLS, row, 'Task', task);
  if (isFormula('Due')) throw new NotWritableError('Due is a formula');
  if (isFormula('Notes')) throw new NotWritableError('Notes is a formula');
  const before = serialToIso(vals[c.Due]);
  if (before === due) return { notes: str(vals[c.Notes]), due };
  const text = `changed Due ${fmtDueDate(before)} to ${fmtDueDate(due)}`;
  const notes = appendNote(str(vals[c.Notes]), who, text);
  await write(TL, [{ col: c.Due, row, value: due ?? '' }, { col: c.Notes, row, value: plain(notes) }]);
  return { notes, due };
}
const isoOkDate = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T12:00:00Z')) && s >= '2020-01-01' && s <= '2035-12-31';
const fmtDueDate = (iso: string | null) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'blank');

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
export type Vendor = { row: number; category: string; name: string; status: string; quote: string; deposit: string; contact: string; notes: string; summary?: string };
const VD = 'Vendors';
const VENDOR_COLS = ['Category', 'Name', 'Status', 'Quote ($)', 'Deposit due', 'Contact', 'Notes'];

export async function readVendors(): Promise<Vendor[]> {
  const [rows] = await getRanges([`${q(VD)}!A1:Z200`]);
  const [header = [], ...body] = rows;
  const c = headerIndex(header, VENDOR_COLS);
  return body
    .map((r, i) => ({
      row: i + 2, category: str(r[c.Category]), name: str(r[c.Name]), status: str(r[c.Status]),
      quote: str(r[c['Quote ($)']]), deposit: str(r[c['Deposit due']]), contact: str(r[c.Contact]), notes: str(r[c.Notes]), summary: summaryAt(header, r),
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

// ---------- Budget lines: edit and add (Dec 2) ----------
// Edit: Category, Item, Estimate, Quote, Status and Due. Planned is a formula in the sheet (the Quote if there is one,
// otherwise the Estimate) and is never written. A cell that holds a formula (like an estimate worked out from the guest
// count) is never overwritten. Every edit adds a dated note with the old values, so nothing is lost.
// Add: fills the first empty row (no Category and no Item) above row 500, which the Dashboard totals cover.
export type BudgetEdit = { category?: string; item?: string; estimate?: number; quote?: number; status?: string; due?: string | null };
const FIELD: Record<keyof BudgetEdit, { col: string; label: string }> = {
  category: { col: 'Category', label: 'Category' }, item: { col: 'Item', label: 'Item' },
  estimate: { col: 'Estimate ($)', label: 'Estimate' }, quote: { col: 'Quote ($)', label: 'Quote' },
  status: { col: 'Status', label: 'Status' }, due: { col: 'Due', label: 'Due' },
};
export class DuplicateError extends Error {}
export class FullError extends Error {}
const money0 = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: n % 1 ? 2 : 0 });
const isoOk = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const fmtDue = (iso: string | null) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'blank');
const shown = (k: keyof BudgetEdit, v: unknown) =>
  k === 'estimate' || k === 'quote' ? (typeof v === 'number' && v ? money0(v) : 'blank') : k === 'due' ? fmtDue((v as string) || null) : str(v) || 'blank';
/** Google stores dates as serial days; USER_ENTERED turns "2027-03-01" into a real date cell. */
const cellFor = (k: keyof BudgetEdit, v: unknown): string | number =>
  k === 'estimate' || k === 'quote' ? (Number(v) || 0) : k === 'due' ? ((v as string) || '') : plain(str(v));

async function budgetItems(): Promise<string[]> {
  const [rows] = await getRanges([`${q(BG)}!A1:Z500`]);
  const c = headerIndex(rows[0] || [], ['Item']);
  return rows.slice(1).map((r) => str(r[c.Item]).toLowerCase()).filter(Boolean);
}

export async function updateBudgetLine(row: number, item: string, who: string, edit: BudgetEdit, note = ''): Promise<{ changed: string[] }> {
  if (edit.status && !BUDGET_STATUSES.includes(edit.status as any)) throw new NotWritableError('status');
  if (edit.due != null && edit.due !== '' && !isoOk(edit.due)) throw new NotWritableError('due');
  for (const k of ['estimate', 'quote'] as const) if (edit[k] != null && !(Number(edit[k]) >= 0 && Number(edit[k]) < 10_000_000)) throw new NotWritableError(k);
  if (edit.item != null && !str(edit.item)) throw new NotWritableError('item');
  const { c, vals, isFormula } = await freshRow(BG, BUDGET_EDIT_COLS, row, 'Item', item);
  const before: Record<string, unknown> = {
    category: str(vals[c.Category]), item: str(vals[c.Item]), estimate: num(vals[c['Estimate ($)']]), quote: num(vals[c['Quote ($)']]),
    status: str(vals[c.Status]), due: serialToIso(vals[c.Due]),
  };
  if (edit.item != null && str(edit.item).toLowerCase() !== item.trim().toLowerCase() && (await budgetItems()).includes(str(edit.item).toLowerCase())) throw new DuplicateError('item');
  const cells: { col: number; row: number; value: string | number }[] = [];
  const changed: string[] = [];
  for (const k of Object.keys(FIELD) as (keyof BudgetEdit)[]) {
    if (edit[k] === undefined) continue;
    const next = k === 'estimate' || k === 'quote' ? Number(edit[k]) || 0 : k === 'due' ? (edit.due || null) : str(edit[k]);
    if (shown(k, next) === shown(k, before[k])) continue;
    if (isFormula(FIELD[k].col)) throw new NotWritableError(`${FIELD[k].col} is a formula`);
    cells.push({ col: c[FIELD[k].col], row, value: cellFor(k, next) });
    changed.push(`${FIELD[k].label} ${shown(k, before[k])} to ${shown(k, next)}`);
  }
  if (!changed.length && !note.trim()) return { changed };
  if (isFormula('Notes')) throw new NotWritableError('Notes is a formula');
  const text = [changed.length ? `changed ${changed.join('; ')}` : '', note.trim()].filter(Boolean).join('. ');
  cells.push({ col: c.Notes, row, value: plain(appendNote(str(vals[c.Notes]), who, text)) });
  await write(BG, cells);
  return { changed };
}

export async function addBudgetLine(who: string, line: Required<Pick<BudgetEdit, 'category' | 'item'>> & BudgetEdit & { note?: string }): Promise<{ row: number }> {
  const category = str(line.category); const item = str(line.item);
  if (!category || !item || item.length > 300 || category.length > 60) throw new NotWritableError('text');
  if (line.status && !BUDGET_STATUSES.includes(line.status as any)) throw new NotWritableError('status');
  if (line.due && !isoOk(line.due)) throw new NotWritableError('due');
  const [[rows], [forms]] = await Promise.all([getRanges([`${q(BG)}!A1:Z500`]), getRanges([`${q(BG)}!A1:Z500`], 'FORMULA')]);
  const c = headerIndex(rows[0] || [], BUDGET_EDIT_COLS);
  if (rows.slice(1).some((r) => str(r[c.Item]).toLowerCase() === item.toLowerCase())) throw new DuplicateError('item');
  let row = 0;
  for (let r = 2; r <= 500; r++) {
    const v = rows[r - 1] || []; const f = forms[r - 1] || [];
    const blank = !str(v[c.Category]) && !str(v[c.Item]) && !String(f[c.Category] ?? '').startsWith('=') && !String(f[c.Item] ?? '').startsWith('=');
    if (blank) { row = r; break; }
  }
  if (!row) throw new FullError('no empty row above 500');
  const plannedF = String(forms[row - 1]?.[c['Planned ($)']] ?? '');
  const cells: { col: number; row: number; value: string | number }[] = [
    { col: c.Category, row, value: plain(category) }, { col: c.Item, row, value: plain(item) },
    { col: c['Estimate ($)'], row, value: Number(line.estimate) || 0 }, { col: c['Quote ($)'], row, value: Number(line.quote) || 0 },
    { col: c['Paid ($)'], row, value: 0 }, { col: c.Status, row, value: line.status || 'Estimate' },
    { col: c.Notes, row, value: plain(appendNote('', who, `added from the planner${line.note?.trim() ? `. ${line.note.trim()}` : ''}`)) },
  ];
  if (line.due) cells.push({ col: c.Due, row, value: line.due });
  // Planned is normally already a formula in every row. If this row has none, add the same one the other rows use.
  if (!plannedF.startsWith('=')) {
    const L = (k: string) => colLetter(c[k]);
    cells.push({ col: c['Planned ($)'], row, value: `=IF(LEN(${L('Item')}${row}),IF(${L('Quote ($)')}${row}>0,${L('Quote ($)')}${row},${L('Estimate ($)')}${row}),"")` });
  }
  // Last check that nobody filled this row in the meantime.
  const [[again = []]] = await getRanges([`${q(BG)}!${row}:${row}`]);
  if (str(again[c.Category]) || str(again[c.Item])) throw new StaleRowError('row taken');
  await write(BG, cells);
  return { row };
}

// Accommodation: the hotel research table. Read only. The header row sits under a title and an intro line, so it is
// found by looking for the row that starts with "Rank". Photos are IMAGE("…") formulas; only their https address is kept.
export type Hotel = {
  rank: number; name: string; bestFor: string; score: number; toVenue: string; toAirport: string; toDowntown: string;
  price: string; rating: string; rooms: string; included: string; watchOuts: string; website: string; breakdown: string;
  notes: string; photo: string; scoreMax: number;
  weights: Record<string, number>; // factor weights read from the sheet's "How ranked" line, e.g. { venue: 5, airport: 3 }
};
const AC = 'Accommodation';
const imageUrl = (f: unknown) => {
  const m = String(f ?? '').match(/IMAGE\(\s*"(https:\/\/[^"]+)"/i);
  return m ? m[1] : '';
};
export async function readHotels(): Promise<Hotel[]> {
  const [rows, formulas] = await Promise.all([getRanges([`${q(AC)}!A1:R60`]), getRanges([`${q(AC)}!A1:R60`], 'FORMULA')]).then(([a, b]) => [a[0], b[0]]);
  const h = rows.findIndex((r) => str(r[0]).toLowerCase() === 'rank');
  if (h < 0) throw new Error('Accommodation header row not found');
  // Headers are matched by their first words, so "Guest rating (combined, all sites)" still counts as "Guest rating".
  // Only Rank and Hotel are required; any other column that goes missing is just left blank instead of breaking the tab.
  const hdr = rows[h].map((x) => str(x).toLowerCase());
  const col = (name: string) => {
    const n = name.toLowerCase();
    const exact = hdr.indexOf(n);
    return exact >= 0 ? exact : hdr.findIndex((x) => x.startsWith(n + ' ('));
  };
  const c = Object.fromEntries(['Rank', 'Photo', 'Hotel', 'Best for', 'To venue', 'To airport', 'To downtown', 'Price per night', 'Guest rating', 'Rooms', 'Included', 'Watch-outs', 'Website', 'Score breakdown', 'Full notes'].map((n) => [n, col(n)])) as Record<string, number>;
  if (c.Rank < 0 || c.Hotel < 0) throw new Error('Accommodation needs "Rank" and "Hotel" columns');
  const cell = (r: unknown[], n: string) => (c[n] >= 0 ? r[c[n]] : '');
  // The score column is found by its name ("Score (out of 100)"), so changing the scale in the sheet needs no code change.
  const sc = hdr.findIndex((x) => /^score\s*\(\s*out of/.test(x));
  if (sc < 0) throw new Error('column "Score (out of …)" not found');
  const scoreMax = Number(hdr[sc].match(/out of\s*(\d+)/)?.[1]) || 100;
  // Weights come from the "(x5)" notes in the intro lines above the table, so re-weighting in the sheet needs no code change.
  const above = rows.slice(0, h).flat().map((x) => str(x)).find((t) => /\(x\d+\)/i.test(t)) ?? '';
  const weights: Record<string, number> = {};
  for (const k of ['venue', 'airport', 'rating', 'afford', 'explor', 'value']) {
    const m = above.match(new RegExp(`${k}[^()]*\\(x(\\d+(?:\\.\\d+)?)\\)`, 'i'));
    if (m) weights[k] = Number(m[1]);
  }
  const out: Hotel[] = [];
  for (let i = h + 1; i < rows.length; i++) {
    const r = rows[i];
    const rank = num(r[c.Rank]);
    if (!rank || !str(r[c.Hotel])) break; // the table ends at the first row without a rank (the notes start below it)
    const web = str(cell(r, 'Website'));
    out.push({
      rank, name: str(r[c.Hotel]), bestFor: str(cell(r, 'Best for')), score: num(r[sc]), scoreMax, weights,
      toVenue: str(cell(r, 'To venue')), toAirport: str(cell(r, 'To airport')), toDowntown: str(cell(r, 'To downtown')),
      price: str(cell(r, 'Price per night')), rating: str(cell(r, 'Guest rating')), rooms: str(cell(r, 'Rooms')), included: str(cell(r, 'Included')),
      watchOuts: str(cell(r, 'Watch-outs')), website: /^https:\/\//.test(web) ? web : '',
      breakdown: str(cell(r, 'Score breakdown')), notes: str(cell(r, 'Full notes')), photo: c.Photo >= 0 ? imageUrl(formulas[i]?.[c.Photo]) : '',
    });
  }
  return out;
}
