// Face ID / Touch ID sign-in for the planner, using passkeys (the WebAuthn standard).
//
// What is stored: for each phone, the passkey's ID and PUBLIC key, the email it belongs to, and a use counter.
// A public key can only check a signature; it can't make one, so a copy of it lets no one in.
// Where: the hidden "Planner passkeys" tab of the Command Center, locked so only the owner and the planner robot
// can edit it (so nobody else with edit access to the sheet can add their own phone). Delete a row to remove a phone.
// Every Face ID sign-in still checks the email against PLANNER_ALLOWED_EMAILS.
import { ccApi } from './sheets';

const TAB = "'Planner passkeys'";
export type Passkey = { row: number; id: string; email: string; publicKey: Uint8Array; counter: number; device: string };

async function rows(): Promise<unknown[][]> {
  const j = await ccApi(`/values/${encodeURIComponent(`${TAB}!A2:G200`)}?valueRenderOption=UNFORMATTED_VALUE`);
  return j.values || [];
}
const toKey = (r: unknown[], i: number): Passkey | null =>
  r[0] && r[1] && r[2]
    ? { row: i + 2, id: String(r[0]), email: String(r[1]).toLowerCase(), publicKey: new Uint8Array(Buffer.from(String(r[2]), 'base64url')), counter: Number(r[3]) || 0, device: String(r[4] || '') }
    : null;

export async function passkeysFor(email: string): Promise<Passkey[]> {
  return (await rows()).map(toKey).filter((k): k is Passkey => !!k && k.email === email.toLowerCase());
}
export async function findPasskey(id: string): Promise<Passkey | null> {
  return (await rows()).map(toKey).find((k) => k?.id === id) ?? null;
}

const stamp = () => new Date().toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export async function addPasskey(k: { id: string; email: string; publicKey: Uint8Array; counter: number; device: string }) {
  await ccApi(`/values/${encodeURIComponent(`${TAB}!A1:G1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: 'POST',
    body: JSON.stringify({ values: [[k.id, k.email.toLowerCase(), Buffer.from(k.publicKey).toString('base64url'), k.counter, k.device, stamp(), '']] }),
  });
}

export async function touchPasskey(k: Passkey, counter: number) {
  await ccApi(`/values/${encodeURIComponent(`${TAB}!D${k.row}`)}?valueInputOption=RAW`, { method: 'PUT', body: JSON.stringify({ values: [[counter]] }) });
  await ccApi(`/values/${encodeURIComponent(`${TAB}!G${k.row}`)}?valueInputOption=RAW`, { method: 'PUT', body: JSON.stringify({ values: [[stamp()]] }) });
}

/** "iPhone", "iPad", "Mac", "Android phone" or "Computer", for the Device column. */
export function deviceName(ua: string): string {
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) return 'Android phone';
  if (/Macintosh/.test(ua)) return 'Mac';
  return 'Computer';
}
