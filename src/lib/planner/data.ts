// Data for the private planner (daveandnam.com/planner/).
// With the planner robot set up, everything comes from the Command Center (see commandCenter.ts).
// Without it (a preview with no settings, or local runs), the screens show made-up practice data and save nothing.
import { readAll, readVendors, readGuestCounts, readGlance, readHotels, type Task, type BudgetLine, type Glance, type Vendor, type GuestGroup, type Hotel } from './commandCenter';
import { robotConfigured } from './sheets';

export type { Task, BudgetLine, Glance, Vendor, GuestGroup, Hotel };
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

export type HotelData = { practice: boolean; updatedAt: string; hotels: Hotel[] };

// Practice hotels: a short copy of the real research (public hotel facts, no guest data) so the screen can be tried out.
function practiceHotels(): Hotel[] {
  const BR: Record<number, string> = {
    1: 'Venue 15, Airport 8.25, Rating 10.5, Afford 4.5, Explore 8.25 = 46.5; Planner 23/25 (practice) = 69.5',
    2: 'Venue 13.5, Airport 8.25, Rating 6.75, Afford 11.25, Explore 4.5 = 44.25; Planner 17/25 (practice) = 61.25',
    3: 'Venue 6, Airport 11.25, Rating 9, Afford 8.25, Explore 15 = 49.5; Planner 14/25 (practice) = 63.5',
    6: 'Venue 9.75, Airport 8.25, Rating 13.5, Afford 4.5, Explore 8.25 = 44.25; Planner 16/25 (practice) = 60.25',
  };
  const h = (rank: number, name: string, bestFor: string, score: number, toVenue: string, toAirport: string, toDowntown: string, price: string, rating: string, rooms: string, included: string, watchOuts: string, photo: string): Hotel =>
    ({ rank, name, bestFor, score, toVenue, toAirport, toDowntown, price, rating, rooms, included, watchOuts, website: '', breakdown: BR[rank] ?? '', scoreMax: 100, catMax: 15, notes: 'Practice copy. The real notes come from the Accommodation tab.', photo });
  return [
    h(1, 'El Conquistador Tucson, A Hilton Resort', 'Easiest wedding night: next door to the venue, big enough for a full block, lots for kids', 69.5, '0.2 mi, 1 to 2 min (next door)', '24.5 mi, 41 min. No hotel shuttle', '12 mi, 32 min', '$207 to $407 (2026-27 dates). Venue says about $250 in Feb. Plus $33 resort fee and $15 valet', 'TripAdvisor 4.2/5 (3,561). Expedia 8.4/10 (1,000)', '428', '7 pools and a waterslide, spa, tennis, 2 restaurants, 9-hole golf next door', 'Priciest of the group. Resort fee and valet. Some rooms dated. Far from the city', 'https://assets.hiltonstatic.com/hilton-asset-cache/image/upload/c_fill,w_1200,h_675,q_80,f_auto,g_auto/Imagery/Lifestyle%20Photography/Hilton%20Full%20Service/T/TUSHTHH/TUSHT_El_Conquistador_Lifestyle_Resort_Arrival_7240.jpg'),
    h(2, 'Fairfield Inn & Suites Tucson North/Oro Valley', 'Lowest price next to the venue, with free breakfast and parking', 61.25, '0.5 mi, 2 min (next door)', '21.9 mi, about 40 min. No shuttle; Arizona Stagecoach about $60 one way', 'About 12.5 mi, 33 min (our estimate)', '$101 to $256 (TripAdvisor). Venue says about $200 in Feb', 'TripAdvisor 3.9/5 (229)', '89', 'Free hot breakfast, free parking, pool, whirlpool', 'Only 89 rooms, so a block won\'t fit everyone. Nothing to walk to', 'https://cache.marriott.com/content/dam/marriott-renditions/TUSOR/tusor-entrance-4734-hor-pano.jpg'),
    h(3, 'AC Hotel Tucson Downtown', 'A real Tucson trip: food, bars and shows within walking distance', 63.5, '12.1 mi, 32 min. Plan a wedding shuttle', '9.8 mi, 18 min. No hotel shuttle', 'In downtown. Rialto Theatre 0.2 mi', 'Not verified. Parking $26 self or $32 valet per day', 'Expedia 8.8/10 (785)', '136', '2 bars and lounges, walkable dining and live music', '32 min to the venue, so wedding-night transport is needed', 'https://cache.marriott.com/content/dam/marriott-renditions/TUSAD/tusad-exterior-0001-hor-pano.jpg'),
    h(6, 'Westward Look Wyndham Grand Resort & Spa', 'Just outside the top 5. Quiet comfort for parents and older relatives', 60.25, '4.6 mi, 11 min', 'About 25 mi, 40 min (our estimate). No airport shuttle', '9.7 mi, 26 min', 'Not verified for 2028 (a 2021 couple paid about $255)', 'Expedia 9.0/10 (1,488)', '241', '3 pools and a lap pool, spa, pickleball, trails, horseback riding', 'Resort fee, and the amount differs by site', 'https://www.wyndhamhotels.com/adobe/dynamicmedia/deliver/dm-aid--2900cec8-e55a-4db6-b8b0-6ce0d9d22127/46291-lobby-view-1.jpg'),
  ];
}

export async function loadHotels(opts: { simulate?: 'empty' | 'error' } = {}): Promise<HotelData> {
  if (opts.simulate === 'error') throw new PlannerDataError('simulated');
  let hotels: Hotel[];
  const practice = !robotConfigured();
  if (practice) hotels = practiceHotels();
  else {
    try { hotels = await readHotels(); } catch (e) { throw new PlannerDataError((e as Error).message); }
  }
  return { practice, updatedAt: new Date().toISOString(), hotels: opts.simulate === 'empty' ? [] : hotels };
}
