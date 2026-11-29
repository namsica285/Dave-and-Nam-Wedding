// Contact form: validate, keep a copy in the Command Center ("Contact messages" tab), and email it to Nam.
// Email goes through Resend when RESEND_API_KEY is set in Vercel. Without a key the page still works:
// every message is saved in the sheet, and in practice mode (no sheet key either) nothing is saved at all.
import { practiceMode, appendRow } from './sheets';

const TO = process.env.CONTACT_TO || 'namsica285@gmail.com';
// Must be an address on a domain verified in Resend. The guest's address is only ever Reply-To, never From.
const FROM = process.env.CONTACT_FROM || 'Dave & Nam Wedding <contact@daveandnam.com>';
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const clean = (v: unknown, max: number, multiline = false) =>
  String(v ?? '').replace(multiline ? /[\u0000-\u0009\u000b\u000c\u000e-\u001f]/g : /[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

export const emailConfigured = () => !!process.env.RESEND_API_KEY;

export async function sendContact(input: { name?: unknown; email?: unknown; message?: unknown }) {
  const name = clean(input.name, 100), email = clean(input.email, 200), message = clean(input.message, 3000, true);
  if (!name) return { ok: false as const, error: 'name' };
  if (!EMAIL.test(email)) return { ok: false as const, error: 'email' };
  if (message.length < 2) return { ok: false as const, error: 'message' };

  let emailed = false, saved = false;
  if (emailConfigured()) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: FROM, to: [TO], reply_to: email, subject: `Wedding site message from ${name}`, text: `From: ${name} <${email}>\n\n${message}\n\n(Sent from the Contact page on daveandnam.com. Reply to this email to answer them.)` }),
      });
      emailed = r.ok;
      if (!r.ok) console.error('contact email', r.status);
    } catch (e) { console.error('contact email', (e as Error).message); }
  }
  if (!practiceMode()) {
    try { await appendRow("'Contact messages'!A:E", [new Date().toISOString(), name, email, message, emailed ? 'sent' : emailConfigured() ? 'FAILED' : 'not set up']); saved = true; }
    catch (e) { console.error('contact sheet', (e as Error).message); }
  }
  if (!emailed && !saved && (emailConfigured() || !practiceMode())) return { ok: false as const, error: 'server' };
  return { ok: true as const, practice: !emailed && !saved };
}

// Best-effort limit per server instance: 5 messages an hour per visitor.
const sent = new Map<string, number[]>();
export function tooMany(ip: string) {
  const now = Date.now(), recent = (sent.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  sent.set(ip, recent);
  return recent.length >= 5;
}
export const noteSent = (ip: string) => sent.set(ip, [...(sent.get(ip) ?? []), Date.now()]);
