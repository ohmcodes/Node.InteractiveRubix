// Sign in with itch.io (OAuth 2, authorization code + PKCE; itch has no
// client secret). The server does the whole exchange, so the same flow works
// on the self-hosted site and inside the itch.io iframe:
//   1. The page asks POST /api/auth/itch/start for an itch URL and a `state`.
//   2. It opens that URL in a popup. The user approves on itch.io.
//   3. itch redirects the popup to /api/auth/itch/callback on THIS server,
//      which swaps the code for a token, reads the itch profile, signs the
//      user in and keeps a session token under that `state`.
//   4. The page polls GET /api/auth/itch/poll?state=… and receives the
//      session token once. It never needs the popup to talk back
//      (window.opener is often cut off after visiting another site).
// We never store the itch access token: we only need it once, for the profile.
import { randomBytes, createHash } from 'node:crypto';

export const ITCH_AUTHORIZE = 'https://itch.io/user/oauth';
export const ITCH_TOKEN = 'https://api.itch.io/oauth/token';
export const ITCH_PROFILE = 'https://api.itch.io/profile';

const b64u = (buf) => Buffer.from(buf).toString('base64url');

export function itchAuth({ clientId, publicUrl, fetchImpl = globalThis.fetch }) {
  const enabled = !!(clientId && publicUrl);
  const redirectUri = `${String(publicUrl || '').replace(/\/+$/, '')}/api/auth/itch/callback`;

  /** A fresh state + PKCE pair and the URL to open. */
  function start() {
    const state = b64u(randomBytes(18));
    const verifier = b64u(randomBytes(32));
    const challenge = b64u(createHash('sha256').update(verifier).digest());
    const q = new URLSearchParams({ client_id: clientId, scope: 'profile:me', redirect_uri: redirectUri, response_type: 'code', state, code_challenge: challenge, code_challenge_method: 'S256' });
    return { state, verifier, url: `${ITCH_AUTHORIZE}?${q}` };
  }

  /** Swap the code for a token, then read the profile. */
  async function finish(code, verifier) {
    const tr = await fetchImpl(ITCH_TOKEN, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirectUri, client_id: clientId }),
    });
    const tok = await tr.json().catch(() => ({}));
    if (!tr.ok || !tok.access_token) throw new Error(tok.error_description || tok.error || 'itch.io did not accept the sign-in');
    const pr = await fetchImpl(ITCH_PROFILE, { headers: { authorization: `Bearer ${tok.access_token}` } });
    const prof = await pr.json().catch(() => ({}));
    const u = prof.user;
    if (!pr.ok || !u || !u.id) throw new Error('Could not read your itch.io profile');
    return { id: Number(u.id), username: String(u.username || ''), displayName: String(u.display_name || u.username || 'itch.io player'), avatar: /^https:\/\//.test(String(u.cover_url || '')) ? String(u.cover_url) : '', url: String(u.url || '') };
  }

  return { enabled, redirectUri, start, finish };
}

/** Our own session tokens: random, and only a hash is stored. */
export const newSessionToken = () => b64u(randomBytes(32));
export const hashToken = (t) => createHash('sha256').update(String(t)).digest('hex');
