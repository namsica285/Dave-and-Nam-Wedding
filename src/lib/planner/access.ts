// Who may open the planner.
// Until "Sign in with Google" for Nam's and Dave's emails exists (Step 2), the planner is CLOSED on the live
// site: daveandnam.com/planner/ answers "not found". It only opens on preview links and on a computer running
// the site locally, and even there it shows practice data only.
export type Access = 'practice' | 'closed';

export function plannerAccess(): Access {
  if (process.env.VERCEL_ENV === 'production') return 'closed';
  return 'practice';
}

/** Headers for every planner page: never cached, never indexed. */
export const PRIVATE_HEADERS: Record<string, string> = {
  'cache-control': 'private, no-store',
  'x-robots-tag': 'noindex, nofollow',
};
