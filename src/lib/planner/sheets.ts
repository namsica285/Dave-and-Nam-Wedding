// The planner's OWN robot account (a Google "service account"), separate from the website's RSVP robot.
// It is shared on the Command Center only. It must never be shared on the DN Wedding Guest Data sheet;
// the connection check below proves that on every load of the Today screen.
//
// Settings (Vercel, Production and Preview):
//   PLANNER_SERVICE_ACCOUNT_JSON  the robot's key file contents; secret
//   COMMAND_CENTER_SHEET_ID       optional; defaults to the Command Center below
import { createSign } from 'node:crypto';

export const COMMAND_CENTER_ID = process.env.COMMAND_CENTER_SHEET_ID || '1qj194QQtXA8ZMIRQdeVqFmrqWU-j2gzZnpnuFQyiuzM';
// Only used to confirm the robot CAN'T open it. Never read.
const GUEST_DATA_ID = '1Ryd8_P2bLCbM6ZpC_5bNGvEzbaYS_1TeZMEcR15Gyxg';

type Creds = { client_email: string; private_key: string };
function creds(): Creds | null {
  const raw = process.env.PLANNER_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const j = JSON.parse(raw);
    return j.client_email && j.private_key ? { client_email: j.client_email, private_key: String(j.private_key).replace(/\\n/g, '\n') } : null;
  } catch { return null; }
}
export const robotConfigured = () => !!creds();

const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');
let token: { v: string; exp: number } | null = null;
async function accessToken(): Promise<string> {
  const c = creds();
  if (!c) throw new Error('no credentials');
  if (token && token.exp > Date.now() + 60_000) return token.v;
  const now = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const body = b64(JSON.stringify({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = createSign('RSA-SHA256').update(`${head}.${body}`).sign(c.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${body}.${sig}` }),
  });
  if (!r.ok) throw new Error(`token ${r.status}`);
  const j = await r.json();
  token = { v: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return token.v;
}

/** Asks Google only for the file's title: a yes/no "can this robot open it?" without reading any cells. */
async function canOpen(id: string): Promise<'yes' | 'no' | 'error'> {
  try {
    const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=properties.title`, { headers: { authorization: `Bearer ${await accessToken()}` } });
    if (r.ok) return 'yes';
    if (r.status === 403 || r.status === 404) return 'no';
    return 'error';
  } catch { return 'error'; }
}

export type Connection =
  | { configured: false }
  | { configured: true; robot: string; commandCenter: 'yes' | 'no' | 'error'; guestData: 'yes' | 'no' | 'error' };

export async function checkConnection(): Promise<Connection> {
  const c = creds();
  if (!c) return { configured: false };
  const [commandCenter, guestData] = await Promise.all([canOpen(COMMAND_CENTER_ID), canOpen(GUEST_DATA_ID)]);
  return { configured: true, robot: c.client_email, commandCenter, guestData };
}

/** Calls the Sheets API on the Command Center as the planner robot. Never used for any other spreadsheet. */
export async function ccApi(path: string, init: RequestInit = {}): Promise<any> {
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${COMMAND_CENTER_ID}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json', ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(`sheets ${r.status}`);
  return r.json();
}
