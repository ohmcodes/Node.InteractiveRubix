// CORS for the API, so the itch.io build (served from *.itch.zone) can talk
// to the self-hosted server. Only listed origins get the headers; every other
// site stays same-origin only, as before.

/** Turn "https://*.itch.zone" into a test. "*" = one or more subdomain labels. */
export function originMatcher(patterns = []) {
  const res = patterns.map((p) => new RegExp('^' + p
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '[a-z0-9-]+(?:\\.[a-z0-9-]+)*') + '$', 'i'));
  return (origin) => !!origin && res.some((r) => r.test(origin));
}

export function cors(patterns = []) {
  const allowed = originMatcher(patterns);
  return (req, res, next) => {
    res.vary('Origin');
    const origin = req.get('origin');
    if (allowed(origin)) {
      res.set({
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '600',
      });
      if (req.method === 'OPTIONS') return res.status(204).end();
    }
    next();
  };
}
