// Seeds a THROWAWAY media server (default http://localhost:3100) with a few demo
// community posts and ratings, so the Community screenshot isn't empty.
// Never point this at a real server: run the media server with its own DB_PATH.
import { BASE_URL } from './capture.mjs';

const api = (p, body) => fetch(new URL(p, BASE_URL), {
  method: body ? 'POST' : 'GET',
  headers: { 'content-type': 'application/json' },
  body: body ? JSON.stringify(body) : undefined,
}).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${p}: ${r.status} ${j.error || ''}`); return j; });

// Scramble = inverse of the solution, so every solve really solves.
import { inverse } from './moves.mjs';

const POSTS = [
  { kind: 'solve', displayName: 'Mia', title: 'Clean cross + easy F2L', method: 'cfop', solution: "F R U R' U' F' D R2 U R U' R' U2 L' U L", notes: 'Look ahead during the second pair.' },
  { kind: 'alg', displayName: 'Jonas', title: 'Sune', method: 'oll', solution: "R U R' U R U2 R'" },
  { kind: 'solve', displayName: 'Priya', title: 'Roux block practice', method: 'roux', solution: "M' U R U' r' F R F' M2 U2", notes: 'First block in 6.' },
  { kind: 'alg', displayName: 'Sam', title: 'T-perm', method: 'pll', solution: "R U R' U' R' F R2 U' R' U' R U R' F'" },
  { kind: 'solve', displayName: 'Leo', title: 'Beginner layer by layer', method: 'beginner', solution: "U R U' R' D' F' D L2 U' F", notes: 'My first full solve!' },
  { kind: 'alg', displayName: 'Ana', title: 'Ua-perm', method: 'pll', solution: "R U' R U R U R U' R' U' R2" },
];

const health = await api('/api/health').catch((e) => { throw new Error('Media server not reachable at ' + BASE_URL + ' (' + e.message + ')'); });
console.log('server ok', health.version);
const existing = await api('/api/solves?limit=50');
if (existing.total >= POSTS.length) { console.log('already seeded:', existing.total, 'posts'); process.exit(0); }
let n = 0;
for (const p of POSTS) {
  const body = { ...p, clientId: 'media-seed-' + p.displayName };
  if (p.kind === 'solve') body.scramble = inverse(p.solution);
  const made = await api('/api/solves', body);
  // A few ratings from different demo clients.
  const stars = [5, 4, 5, 4, 5].slice(0, 2 + (n++ % 4));
  for (const [i, s] of stars.entries()) await api(`/api/solves/${made.id}/rate`, { clientId: `media-rater-${i}`, stars: s }).catch((e) => console.warn(e.message));
  console.log('posted', made.id, p.title);
}
