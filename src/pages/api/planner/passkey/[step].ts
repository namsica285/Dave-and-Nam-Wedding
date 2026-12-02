// Face ID sign-in (passkeys). Four steps, all same-site JSON POSTs:
//   register-options, register  - signed in with Google: add this phone's Face ID
//   login-options,    login     - signed out: sign in with Face ID instead of Google
// The one-time challenge travels in a signed cookie that lasts 5 minutes and is used once.
import type { APIRoute } from 'astro';
import {
  generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { gate, json, notFound } from '../../../../lib/planner/access';
import { setSigned, takeSigned, startSession, emailAllowed } from '../../../../lib/planner/auth';
import { robotConfigured } from '../../../../lib/planner/sheets';
import { passkeysFor, findPasskey, addPasskey, touchPasskey, deviceName } from '../../../../lib/planner/passkeys';

export const prerender = false;
const CHALLENGE = 'pl_wa';

export const POST: APIRoute = async ({ params, request, url, cookies }) => {
  const g = gate(cookies);
  if (g.kind === 'closed') return notFound();
  if (request.headers.get('origin') !== url.origin) return json(403, { ok: false, error: 'origin' });
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json(415, { ok: false, error: 'type' });
  if (!robotConfigured()) return json(503, { ok: false, error: 'not-set-up' });
  const rpID = url.hostname;
  const origin = url.origin;
  let body: any = {};
  try { body = await request.json(); } catch { /* options steps send {} */ }

  try {
    switch (params.step) {
      case 'register-options': {
        if (g.kind !== 'user') return json(401, { ok: false, error: 'signed-out' });
        const existing = await passkeysFor(g.email);
        const options = await generateRegistrationOptions({
          rpName: 'D&N Planner', rpID, userName: g.email, userDisplayName: g.email.split('@')[0],
          attestationType: 'none',
          excludeCredentials: existing.map((k) => ({ id: k.id })),
          authenticatorSelection: { residentKey: 'required', userVerification: 'required', authenticatorAttachment: 'platform' },
        });
        setSigned(url, cookies, CHALLENGE, { c: options.challenge, e: g.email }, 300);
        return json(200, { ok: true, options });
      }
      case 'register': {
        if (g.kind !== 'user') return json(401, { ok: false, error: 'signed-out' });
        const saved = takeSigned<{ c: string; e: string }>(cookies, CHALLENGE);
        if (!saved || saved.e !== g.email) return json(400, { ok: false, error: 'expired' });
        const v = await verifyRegistrationResponse({ response: body, expectedChallenge: saved.c, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
        if (!v.verified) return json(400, { ok: false, error: 'not-verified' });
        const c = v.registrationInfo.credential;
        await addPasskey({ id: c.id, email: g.email, publicKey: c.publicKey, counter: c.counter, device: deviceName(request.headers.get('user-agent') || '') });
        return json(200, { ok: true });
      }
      case 'login-options': {
        const options = await generateAuthenticationOptions({ rpID, userVerification: 'required', allowCredentials: [] });
        setSigned(url, cookies, CHALLENGE, { c: options.challenge }, 300);
        return json(200, { ok: true, options });
      }
      case 'login': {
        const saved = takeSigned<{ c: string }>(cookies, CHALLENGE);
        if (!saved) return json(400, { ok: false, error: 'expired' });
        const key = typeof body?.id === 'string' ? await findPasskey(body.id) : null;
        if (!key) return json(404, { ok: false, error: 'unknown-key' });
        if (!emailAllowed(key.email)) return json(403, { ok: false, error: 'not-allowed' });
        const v = await verifyAuthenticationResponse({
          response: body, expectedChallenge: saved.c, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
          credential: { id: key.id, publicKey: key.publicKey, counter: key.counter },
        });
        if (!v.verified) return json(400, { ok: false, error: 'not-verified' });
        await touchPasskey(key, v.authenticationInfo.newCounter);
        startSession(url, cookies, key.email);
        return json(200, { ok: true });
      }
      default:
        return notFound();
    }
  } catch (e) {
    console.error('planner passkey', params.step, (e as Error).message);
    return json(400, { ok: false, error: 'failed' });
  }
};
