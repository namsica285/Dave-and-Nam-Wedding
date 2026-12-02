// Data for the private planner (daveandnam.com/planner/).
// With the planner robot set up, everything comes from the Command Center (see commandCenter.ts).
// Without it (a preview with no settings, or local runs), the screens show made-up practice data and save nothing.
import { readAll, readVendors, readGuestCounts, readGlance, type Task, type BudgetLine, type Glance, type Vendor, type GuestGroup } from './commandCenter';
import { robotConfigured } from './sheets';

export type { Task, BudgetLine, Glance, Vendor, GuestGroup };
export type Plan = { practice: boolean; updatedAt: string; tasks: Task[]; budget: BudgetLine[]; glance: Glance };

export const WEDDING_DATE = '2028-02-18';

/** Whole days from today (Arizona time, which never changes clocks) to the given date. */
export function daysUntil(isoDate: string, now = new Date()): number {
  const az = new Date(now.toLocaleString('en-US', { timeZone: 'America/Phoenix' }));
  const today = Date.UTC(az.getFullYear(), az.getMonth(), az.getDate());
  const [y, m, d] = isoDate.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - today) / 86_400_000);
}

/** "Nam" or "Dave", from the signed-in email. Used for "Mine" and for the name on notes. */
export const whoIs = (email?: string) => (email && /dave|david/i.test(email) ? 'Dave' : 'Nam');

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/** Made-up tasks and numbers for reviewing the design. Not the real wedding plan. */
function practice(): Plan {
  const t = (row: number, phase: string, task: string, due: number, owner: string, status: string): Task => ({ row, phase, task, due: inDays(due), owner, status, notes: '' });
  const b = (row: number, category: string, item: string, planned: number, paid: number, status: string): BudgetLine => ({ row, category, item, planned, paid, status, notes: '', estimate: planned, quote: 0, due: null, locked: { estimate: row === 3, quote: false } });
  return {
    practice: true,
    updatedAt: new Date().toISOString(),
    tasks: [
      t(2, 'Foundation', 'Send the venue a list of family favorite dishes', -2, 'Nam', 'In progress'),
      t(3, 'Foundation', 'Agree guest count and kids policy with family', 5, 'Both', 'To do'),
      t(4, 'Venue and vendors', 'Ask the photographer for a sample full-day gallery', 9, 'Dave', 'To do'),
      t(5, 'Guests and travel', 'Book visitor visa interview dates', 13, 'Nam', 'To do'),
      t(6, 'Venue and vendors', 'Pick three dates for the venue tour', 40, 'Both', 'To do'),
      t(7, 'Foundation', 'Practice task that is already done', -10, 'Both', 'Done'),
    ],
    budget: [
      b(2, 'Venue', 'Practice venue package', 18_850, 1_000, 'Booked'),
      b(3, 'Food and drink', 'Practice open bar', 2_500, 0, 'Estimate'),
      b(4, 'Photo and video', 'Practice photographer travel', 5_000, 0, 'Estimate'),
      b(5, 'Travel', 'Practice family flights', 5_500, 0, 'Estimate'),
      b(6, 'Buffer', 'Practice contingency', 6_950, 0, 'Estimate'),
    ],
    glance: {
      weddingDate: WEDDING_DATE, target: 35_000, ceiling: 45_000, planned: 38_800, paid: 1_000,
      guestsExpected: 145, guestsConfirmed: 0, inviteList: 178, vendorsBooked: 5, vendorsOpen: 7,
    },
  };
}

export class PlannerDataError extends Error {}

/** Everything the planner screens need. Throws PlannerDataError if the Command Center can't be read. */
export async function loadPlan(opts: { simulate?: 'empty' | 'error' } = {}): Promise<Plan> {
  if (opts.simulate === 'error') throw new PlannerDataError('simulated');
  let plan: Plan;
  if (!robotConfigured()) plan = practice();
  else {
    try {
      plan = { practice: false, updatedAt: new Date().toISOString(), ...(await readAll()) };
    } catch (e) {
      throw new PlannerDataError((e as Error).message);
    }
  }
  if (opts.simulate === 'empty') { plan.tasks = []; plan.budget = []; }
  return plan;
}

/** Open tasks first by due date (no date last); done tasks keep their order at the end. */
export function byDue(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.row - b.row);
}

// ---------- Step 4 ----------
export type VendorData = { practice: boolean; updatedAt: string; vendors: Vendor[] };
export type GuestData = { practice: boolean; updatedAt: string; groups: GuestGroup[]; glance: Glance };

function practiceVendors(): Vendor[] {
  const v = (row: number, category: string, name: string, status: string, quote = '', contact = '', notes = ''): Vendor =>
    ({ row, category, name, status, quote, deposit: '', contact, notes });
  return [
    v(2, 'Venue', 'Practice Venue A', 'Quoted', '$17,000 (practice)', 'hello@example.com, 520-555-0100', 'Dec 1 (Nam): Practice note. Asked about the date hold.'),
    v(3, 'Venue', 'Practice Venue B', 'Contacted', '', 'info@example.com'),
    v(4, 'Photo and video', 'Practice photographer', 'Booked'),
    v(5, 'Cake', 'Practice bakery', 'Researching'),
    v(6, 'Decor and flowers', 'Practice florist', 'Not needed'),
  ];
}
function practiceGuests(): GuestGroup[] {
  const g = (group: string, side: string, count: number, onList: number, wontGo: number, kids: number, status = 'Estimate'): GuestGroup =>
    ({ group, side, status, count, onList, invite: count, tentative: 0, wontGo, kids, halal: 0, vegan: 0, glutenFree: 0 });
  return [
    g('Practice: Nam family', 'Nam', 10, 12, 2, 1, 'Listed'),
    g('Practice: Dave family', 'Dave', 20, 24, 4, 3),
    g('Practice: Dave’s parents’ friends', "Dave's parents", 15, 15, 0, 0),
    g('Practice: Shared friends', 'Shared', 50, 60, 10, 4),
  ];
}

export async function loadVendors(opts: { simulate?: 'empty' | 'error' } = {}): Promise<VendorData> {
  if (opts.simulate === 'error') throw new PlannerDataError('simulated');
  let vendors: Vendor[];
  const practice = !robotConfigured();
  if (practice) vendors = practiceVendors();
  else {
    try { vendors = await readVendors(); } catch (e) { throw new PlannerDataError((e as Error).message); }
  }
  return { practice, updatedAt: new Date().toISOString(), vendors: opts.simulate === 'empty' ? [] : vendors };
}

export async function loadGuests(opts: { simulate?: 'empty' | 'error' } = {}): Promise<GuestData> {
  if (opts.simulate === 'error') throw new PlannerDataError('simulated');
  if (!robotConfigured()) {
    const p = practice();
    return { practice: true, updatedAt: p.updatedAt, groups: opts.simulate === 'empty' ? [] : practiceGuests(), glance: p.glance };
  }
  try {
    const [groups, glance] = await Promise.all([readGuestCounts(), readGlance()]);
    return { practice: false, updatedAt: new Date().toISOString(), groups: opts.simulate === 'empty' ? [] : groups, glance };
  } catch (e) { throw new PlannerDataError((e as Error).message); }
}
