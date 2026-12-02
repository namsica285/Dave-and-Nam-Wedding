// Contact form: validate, keep a copy in the Command Center ("Contact messages" tab), and email it to Nam.
// Email goes through Resend when RESEND_API_KEY is set in Vercel. Without a key the page still works:
// every message is saved in the sheet, and in practice mode (no sheet key either) nothing is saved at all.
import { createHmac, randomUUID } from 'node:crypto';
import { put } from '@vercel/blob';
import { practiceMode, appendRow } from './sheets';

const TO = process.env.CONTACT_TO || 'namsica285@gmail.com';
// Must be an address on a domain verified in Resend. The guest's address is only ever Reply-To, never From.
const FROM = process.env.CONTACT_FROM || 'Dave & Nam Wedding <contact@daveandnam.com>';
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const clean = (v: unknown, max: number, multiline = false) =>
  String(v ?? '').replace(multiline ? /[\u0000-\u0009\u000b\u000c\u000e-\u001f]/g : /[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

export const emailConfigured = () => !!process.env.RESEND_API_KEY;

// Screenshots: up to 3 images, kept in a PRIVATE Vercel Blob store. Nobody can open them from the open web;
// the link written to the sheet is signed with a secret only the server knows (see /api/contact-file).
const SITE = 'https://daveandnam.com';
export const MAX_FILES = 3, MAX_BYTES = 1_050_000;
export const blobConfigured = () => !!process.env.BLOB_READ_WRITE_TOKEN;
// Links are signed with their own secret (CONTACT_LINK_SECRET), so the storage password can be changed without
// breaking saved links. Falls back to the old key only until that secret is set in Vercel.
export const sign = (pathname: string) => createHmac('sha256', process.env.CONTACT_LINK_SECRET || process.env.BLOB_READ_WRITE_TOKEN || 'x').update(pathname).digest('hex').slice(0, 40);
const KINDS: [string, string, number[]][] = [['jpg', 'image/jpeg', [0xff, 0xd8, 0xff]], ['png', 'image/png', [0x89, 0x50, 0x4e, 0x47]], ['gif', 'image/gif', [0x47, 0x49, 0x46, 0x38]], ['webp', 'image/webp', [0x52, 0x49, 0x46, 0x46]]];
function sniff(buf: Buffer) { return KINDS.find(([, , sig]) => sig.every((b, i) => buf[i] === b)); }

async function saveFiles(files: unknown): Promise<{ links: string[]; error?: string }> {
  const list = Array.isArray(files) ? files : [];
  if (!list.length) return { links: [] };
  if (list.length > MAX_FILES) return { links: [], error: 'files' };
  const links: string[] = [];
  const month = new Date().toISOString().slice(0, 7);
  for (const f of list) {
    const b64 = String(f ?? '').replace(/^data:[^,]*,/, '');
    const buf = Buffer.from(b64, 'base64');
    const kind = sniff(buf);
    if (!kind || buf.length > MAX_BYTES || buf.length < 8) return { links: [], error: 'files' };
    if (!blobConfigured()) continue; // practice mode: nothing is stored
    const pathname = `contact/${month}/${randomUUID()}.${kind[0]}`;
    await put(pathname, buf, { access: 'private', contentType: kind[1], addRandomSuffix: false });
    links.push(`${SITE}/api/contact-file/?p=${encodeURIComponent(pathname)}&s=${sign(pathname)}`);
  }
  return { links };
}

export async function sendContact(input: { name?: unknown; email?: unknown; message?: unknown; files?: unknown }) {
  const name = clean(input.name, 100), email = clean(input.email, 200), message = clean(input.message, 3000, true);
  if (!name) return { ok: false as const, error: 'name' };
  if (!EMAIL.test(email)) return { ok: false as const, error: 'email' };
  if (message.length < 2) return { ok: false as const, error: 'message' };

  let links: string[] = [];
  try { const r = await saveFiles(input.files); if (r.error) return { ok: false as const, error: r.error }; links = r.links; }
  catch (e) { console.error('contact files', (e as Error).message); return { ok: false as const, error: 'server' }; }

  let emailed = false, saved = false;
  if (emailConfigured()) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: FROM, to: [TO], reply_to: email, subject: `Wedding site message from ${name}`, text: `From: ${name} <${email}>\n\n${message}\n\n${links.length ? 'Attachments:\n' + links.join('\n') + '\n\n' : ''}(Sent from the Contact page on daveandnam.com. Reply to this email to answer them.)` }),
      });
      emailed = r.ok;
      if (!r.ok) console.error('contact email', r.status);
    } catch (e) { console.error('contact email', (e as Error).message); }
  }
  if (!practiceMode()) {
    try { await appendRow("'Contact messages'!A:F", [new Date().toISOString(), name, email, message, emailed ? 'sent' : emailConfigured() ? 'FAILED' : 'not set up', links.join('\n')]); saved = true; }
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
