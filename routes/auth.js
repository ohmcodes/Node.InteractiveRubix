// Accounts: sign in with itch.io, who am I, sign out.
// Guests need no account: they send their browser id and a name with each post.
import { Router } from 'express';

/** Sets req.user from "Authorization: Bearer <session token>", if any. */
export function identify(repo) {
  return (req, res, next) => {
    const m = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '');
    req.sessionToken = m ? m[1] : null;
    req.user = m ? repo.userBySession(m[1]) : null;
    next();
  };
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The small page the itch.io popup lands on. It closes itself; the game
// learns about the sign-in by polling, not from this page.
function donePage(title, text) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f1115;color:#e7e9ee;font:16px system-ui,sans-serif;text-align:center}main{max-width:420px;padding:24px}h1{font-size:20px}p{color:#9aa1ad}</style></head>
<body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(text)}</p></main><script>setTimeout(function(){window.close()},1200)</script></body></html>`;
}

export function authRouter({ repo, itch, limiter }) {
  const r = Router();

  r.get('/config', (req, res) => res.json({ itch: itch.enabled }));

  r.get('/me', (req, res) => {
    if (!req.user) return res.status(401).json({ error: 'Not signed in' });
    res.json(req.user);
  });

  r.post('/logout', (req, res) => {
    if (req.sessionToken) repo.deleteSession(req.sessionToken);
    res.status(204).end();
  });

  r.post('/itch/start', limiter, (req, res) => {
    if (!itch.enabled) return res.status(404).json({ error: 'itch.io sign-in is not set up on this server' });
    const s = itch.start();
    repo.saveOauthState(s.state, s.verifier);
    res.json({ url: s.url, state: s.state });
  });

  r.get('/itch/callback', async (req, res) => {
    const st = repo.getOauthState(req.query.state);
    res.type('html');
    if (!st) return res.status(400).send(donePage('Sign-in expired', 'Close this window and press "Sign in with itch.io" again.'));
    if (req.query.error || !req.query.code) {
      repo.finishOauthState(st.state, { error: 'Sign-in was cancelled' });
      return res.send(donePage('Sign-in cancelled', 'You can close this window.'));
    }
    try {
      const prof = await itch.finish(String(req.query.code), st.verifier);
      const user = repo.upsertItchUser({ id: prof.id, displayName: prof.displayName.slice(0, 32), avatar: prof.avatar });
      repo.finishOauthState(st.state, { token: repo.createSession(user.id) });
      res.send(donePage(`Signed in as ${user.displayName}`, 'You can close this window and go back to the game.'));
    } catch (e) {
      repo.finishOauthState(st.state, { error: e.message });
      res.status(502).send(donePage('Sign-in failed', e.message));
    }
  });

  // The game asks until the popup has finished. The token is handed out once.
  r.get('/itch/poll', (req, res) => {
    const st = repo.getOauthState(req.query.state);
    if (!st) return res.status(404).json({ error: 'Sign-in expired. Try again' });
    if (st.error) { repo.deleteOauthState(st.state); return res.status(400).json({ error: st.error }); }
    if (!st.session_token) return res.status(202).json({ pending: true });
    repo.deleteOauthState(st.state);
    res.json({ token: st.session_token, user: repo.userBySession(st.session_token) });
  });

  return r;
}
