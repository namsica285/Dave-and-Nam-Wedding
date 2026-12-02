// Data for the private planner (daveandnam.com/planner/).
// With the planner robot set up, everything comes from the Command Center (see commandCenter.ts).
// Without it (a preview with no settings, or local runs), the screens show made-up practice data and save nothing.
import { readAll, type Task, type BudgetLine, type Glance } from './commandCenter';
import { robotConfigured } from './sheets';

export type { Task, BudgetLine, Glance };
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
  const b = (row: number, category: string, item: string, planned: number, paid: number, status: string): BudgetLine => ({ row, category, item, planned, paid, status, notes: '' });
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
