// Browser side of Face ID sign-in. Converts between the server's JSON options and the browser's passkey API by hand,
// so it works on older iPhones that lack the newer JSON helpers.
const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

async function post(step: string, body: unknown = {}) {
  const r = await fetch(`/api/planner/passkey/${step}/`, { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  if (!r?.ok || !j.ok) throw new Error(j.error || 'network');
  return j;
}

export async function faceIdAvailable(): Promise<boolean> {
  try { return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); }
  catch { return false; }
}

/** Adds Face ID for the signed-in person on this phone. Throws Error('cancelled') if they dismiss the prompt. */
export async function turnOnFaceId(): Promise<void> {
  const { options: o } = await post('register-options');
  let cred: PublicKeyCredential;
  window.dispatchEvent(new Event('pl:hold')); // the Face ID sheet isn't "leaving the app" for the Home Screen lock
  try {
    cred = (await navigator.credentials.create({
      publicKey: {
        ...o, challenge: unb64(o.challenge), user: { ...o.user, id: unb64(o.user.id) },
        excludeCredentials: (o.excludeCredentials || []).map((c: any) => ({ ...c, id: unb64(c.id) })),
      },
    })) as PublicKeyCredential;
  } catch (e) { throw new Error((e as Error).name === 'InvalidStateError' ? 'already-on' : 'cancelled'); }
  finally { window.dispatchEvent(new Event('pl:release')); }
  const r = cred.response as AuthenticatorAttestationResponse;
  await post('register', {
    id: cred.id, rawId: b64(cred.rawId), type: cred.type, clientExtensionResults: cred.getClientExtensionResults(),
    authenticatorAttachment: (cred as any).authenticatorAttachment,
    response: { clientDataJSON: b64(r.clientDataJSON), attestationObject: b64(r.attestationObject), transports: r.getTransports?.() ?? [] },
  });
}

/** Signs in with Face ID. Throws Error('cancelled') if dismissed, Error('unknown-key') if this phone has no planner Face ID. */
export async function signInWithFaceId(): Promise<void> {
  const { options: o } = await post('login-options');
  let cred: PublicKeyCredential;
  try {
    cred = (await navigator.credentials.get({ publicKey: { ...o, challenge: unb64(o.challenge), allowCredentials: [] } })) as PublicKeyCredential;
  } catch { throw new Error('cancelled'); }
  const r = cred.response as AuthenticatorAssertionResponse;
  await post('login', {
    id: cred.id, rawId: b64(cred.rawId), type: cred.type, clientExtensionResults: cred.getClientExtensionResults(),
    authenticatorAttachment: (cred as any).authenticatorAttachment,
    response: { clientDataJSON: b64(r.clientDataJSON), authenticatorData: b64(r.authenticatorData), signature: b64(r.signature), userHandle: r.userHandle ? b64(r.userHandle) : undefined },
  });
}
