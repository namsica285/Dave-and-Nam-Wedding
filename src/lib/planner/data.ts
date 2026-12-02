// Data for the private planner (daveandnam.com/planner/).
// Step 1: practice data only. Nothing here reads or writes any Google Sheet yet.
// Step 3 swaps `loadToday()` for real reads from the Command Center, through the planner's OWN robot account,
// which is shared on the Command Center only (never on the Guest Data sheet).

export type Owner = 'Nam' | 'Dave' | 'Both' | "Dave's parents";
export type TaskStatus = 'To do' | 'In progress' | 'Waiting' | 'Done';
export type Task = { id: string; task: string; due: string; owner: Owner; status: TaskStatus };
export type Today = {
  practice: boolean;
  updatedAt: string; // ISO time the data was read
  weddingDate: string; // YYYY-MM-DD
  tasks: Task[]; // open tasks only, sorted by due date
  money: { planned: number; paid: number; target: number; ceiling: number };
  guests: { expected: number; yes: number; no: number; waiting: number };
  vendors: { booked: number; open: number; next?: { name: string; step: string; date?: string } };
};

export const WEDDING_DATE = '2028-02-18';

/** Whole days from today (Arizona time, which never changes clocks) to the given date. */
export function daysUntil(isoDate: string, now = new Date()): number {
  const az = new Date(now.toLocaleString('en-US', { timeZone: 'America/Phoenix' }));
  const today = Date.UTC(az.getFullYear(), az.getMonth(), az.getDate());
  const [y, m, d] = isoDate.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - today) / 86_400_000);
}

/** A practice date `n` days from today, so the practice list always has something overdue and something soon. */
function inDays(n: number): string {
  const d = new Date(Date.now() + n * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/** Made-up tasks and numbers for reviewing the design. Not the real wedding plan. */
function practiceToday(): Today {
  return {
    practice: true,
    updatedAt: new Date().toISOString(),
    weddingDate: WEDDING_DATE,
    tasks: [
      { id: 'p1', task: 'Send the venue a list of family favorite dishes', due: inDays(-2), owner: 'Nam', status: 'In progress' },
      { id: 'p2', task: 'Agree guest count and kids policy with family', due: inDays(5), owner: 'Both', status: 'To do' },
      { id: 'p3', task: 'Ask the photographer for a sample full-day gallery', due: inDays(9), owner: 'Dave', status: 'Waiting' },
      { id: 'p4', task: 'Book visitor visa interview dates', due: inDays(13), owner: 'Nam', status: 'To do' },
      { id: 'p5', task: 'Pick three dates for the venue tour', due: inDays(40), owner: 'Both', status: 'To do' },
    ],
    money: { planned: 38_800, paid: 1_000, target: 35_000, ceiling: 45_000 },
    guests: { expected: 145, yes: 0, no: 0, waiting: 0 },
    vendors: { booked: 5, open: 7, next: { name: 'Practice Venue', step: 'Waiting on a reply about the price change', date: inDays(3) } },
  };
}

export class PlannerDataError extends Error {}

/** Everything the Today screen needs. Throws PlannerDataError if the Sheet can't be read. */
export async function loadToday(opts: { simulate?: 'empty' | 'error' } = {}): Promise<Today> {
  if (opts.simulate === 'error') throw new PlannerDataError('simulated');
  const t = practiceToday();
  if (opts.simulate === 'empty') t.tasks = [];
  return t;
}
