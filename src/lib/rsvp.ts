// RSVP rules in one place: find a household by code, remember its last answer, add one row per reply.
import { practiceMode, getRange, appendRow } from './sheets';

export const CODE_RE = /^[2346789BCDFGHJKMNPQRTVWXYZ]{4}$/;
export const normalizeCode = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export type Household = { id: string; name: string; max: number; attending?: 'yes' | 'no'; count?: number; email?: string; notes?: string };

// Made-up households for practice mode (no key configured): nothing is read from or saved to the real sheet.
const PRACTICE: Record<string, Household> = {
  '2346': { id: 'P1', name: 'The Practice Family', max: 4 },
  '7777': { id: 'P2', name: 'Alex & Sam', max: 2 },
};

type Found = Household & { latest: string[] | null };
async function find(code: string): Promise<Found | null> {
  if (practiceMode()) { const h = PRACTICE[code]; return h ? { ...h, latest: null } : null; }
  const log = await getRange("'Invite code log'!A2:B");
  const hid = log.find((r) => (r[0] || '').trim().toUpperCase() === code)?.[1]?.trim();
  if (!hid) return null;
  const list = await getRange("'Invite List'!B5:I");           // B name, C people, D kids ... I household id
  const row = list.find((r) => (r[7] || '').trim() === hid);
  if (!row) return null;
  const people = parseInt(row[1] || '0', 10);
  const responses = await getRange("'Form responses'!A2:J");
  const mine = responses.filter((r) => (r[1] || '').trim() === hid);
  const latest = mine[mine.length - 1] || null;
  // Each reply row holds only what the guest typed that time, so email and note come from the newest row that has one.
  const lastFilled = (col: number) => [...mine].reverse().find((r) => (r[col] || '').trim())?.[col]?.trim() || undefined;
  const said = (latest?.[6] || '').toLowerCase();
  return {
    id: hid, name: (row[0] || '').trim(), max: Math.min(Math.max(people || 1, 1), 12), latest,
    attending: said.startsWith('y') ? 'yes' : said.startsWith('n') ? 'no' : undefined,
    count: latest?.[7] ? parseInt(latest[7], 10) : undefined, email: lastFilled(4), notes: lastFilled(9),
  };
}


// Just the household name, for the personal invitation page. Read live from the Invite List (kept 30 seconds
// so a burst of guests opening their links does not hammer the sheet; edits show up within half a minute).
const nameCache = new Map<string, { name: string | null; exp: number }>();
export async function householdName(code: string): Promise<string | null> {
  if (practiceMode()) return PRACTICE[code]?.name ?? null;
  const c = nameCache.get(code);
  if (c && c.exp > Date.now()) return c.name;
  const log = await getRange("'Invite code log'!A2:B");
  const hid = log.find((r) => (r[0] || '').trim().toUpperCase() === code)?.[1]?.trim();
  let name: string | null = null;
  if (hid) {
    const list = await getRange("'Invite List'!B5:I");
    name = (list.find((r) => (r[7] || '').trim() === hid)?.[0] || '').trim().slice(0, 80) || null;
  }
  nameCache.set(code, { name, exp: Date.now() + 30_000 });
  return name;
}

/** "nam@gmail.com" -> "n•••@gmail.com": enough for a guest to recognise their own address, not enough to read it. */
export function maskEmail(email?: string) {
  const m = /^([^@\s])[^@\s]*@([^@\s]+)$/.exec((email || '').trim());
  return m ? `${m[1]}•••@${m[2]}` : undefined;
}

/** What a guest may see: their household's name, how many seats, and their own earlier yes/no and count.
 *  Anyone holding the printed code can see this, so the saved email is only shown masked and the private note
 *  is never sent back (just whether one exists). Never addresses. */
export async function lookup(code: string) {
  const f = await find(code);
  if (!f) return null;
  return { name: f.name, max: f.max, attending: f.attending, count: f.count, emailOnFile: maskEmail(f.email), hasNotes: !!f.notes };
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
export async function submit(code: string, input: { attending?: unknown; count?: unknown; email?: unknown; notes?: unknown }) {
  const f = await find(code);
  if (!f) return { ok: false as const, error: 'code' };
  const yes = input.attending === 'yes';
  if (!yes && input.attending !== 'no') return { ok: false as const, error: 'attending' };
  const count = yes ? Number(input.count) : 0;
  if (yes && (!Number.isInteger(count) || count < 1 || count > f.max)) return { ok: false as const, error: 'count' };
  const email = String(input.email ?? '').trim();
  if (email && !EMAIL.test(email)) return { ok: false as const, error: 'email' };
  // Dietary needs, questions or any note for the couple (column J). Plain text only, kept short.
  const notes = String(input.notes ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 500);
  // The earlier note is never shown again; a blank box keeps it (see lastFilled above).
  if (!practiceMode()) {
    // One row per reply, holding only what the guest typed this time (blank = unchanged). The Addresses tab and
    // lookups take the newest filled-in value for each column, so nothing is copied forward from older rows.
    await appendRow("'Form responses'!A:J", [new Date().toISOString(), f.id, '', '', email, '', yes ? 'Yes' : 'No', yes ? count : 0, code, notes]);
  }
  return { ok: true as const, practice: practiceMode() };
}

// Wrong-code limits (best effort per server instance): slows after 5 misses, locks for an hour after 10.
const misses = new Map<string, { n: number; first: number; lockUntil: number }>();
const HOUR = 3_600_000;
export function throttle(ip: string): { locked: boolean; delayMs: number } {
  const m = misses.get(ip);
  const now = Date.now();
  if (!m) return { locked: false, delayMs: 0 };
  if (m.lockUntil > now) return { locked: true, delayMs: 0 };
  if (now - m.first > HOUR) { misses.delete(ip); return { locked: false, delayMs: 0 }; }
  return { locked: false, delayMs: m.n >= 5 ? Math.min((m.n - 4) * 1200, 6000) : 0 };
}
export function miss(ip: string) {
  const now = Date.now();
  const m = misses.get(ip) ?? { n: 0, first: now, lockUntil: 0 };
  m.n += 1;
  if (m.n >= 10) m.lockUntil = now + HOUR;
  misses.set(ip, m);
}
export function hit(ip: string) { misses.delete(ip); }
