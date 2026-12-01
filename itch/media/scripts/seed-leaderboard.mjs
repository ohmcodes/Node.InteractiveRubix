// Seeds a THROWAWAY media server's Free play ("speed") leaderboard with SAMPLE
// players, so the Leaderboard screenshot/GIF has a board to rank against.
// The server only accepts a time that is no longer than the real time since the
// ticket was issued (+2 s), so this asks for all tickets, waits ~42 s, then posts.
// Never point this at a real server.
import { BASE_URL } from './capture.mjs';
import { inverse } from './moves.mjs';

const api = (p, body) => fetch(new URL(p, BASE_URL), {
  method: body ? 'POST' : 'GET',
  headers: { 'content-type': 'application/json' },
  body: body ? JSON.stringify(body) : undefined,
}).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${p}: ${r.status} ${j.error || ''}`); return j; });

// Guest-style sample names: clearly not real people.
const PLAYERS = [
  ['Swift Otter 482', 9.84], ['Calm Falcon 117', 12.31], ['Bright Lynx 905', 14.07], ['Quiet Heron 263', 16.52],
  ['Brave Panda 731', 18.9], ['Lucky Gecko 058', 21.46], ['Clever Fox 349', 24.13], ['Sunny Koala 610', 27.75],
  ['Gentle Moose 874', 31.2], ['Rapid Wren 192', 36.68],
];

const board = await api('/api/leaderboard?mode=speed&limit=5');
if (board.total >= PLAYERS.length) { console.log('leaderboard already seeded:', board.total); process.exit(0); }
const tickets = [];
for (const p of PLAYERS) tickets.push(await api('/api/compete/ticket?mode=speed'));
const waitS = Math.ceil(Math.max(...PLAYERS.map((p) => p[1]))) + 4;
console.log(`got ${tickets.length} tickets, waiting ${waitS} s (server rule: time <= real time since ticket)`);
await new Promise((r) => setTimeout(r, waitS * 1000));
for (const [i, [name, s]] of PLAYERS.entries()) {
  const t = tickets[i];
  const r = await api('/api/compete/times', {
    ticket: t.ticket, solution: inverse(t.scramble), ms: Math.round(s * 1000),
    clientId: 'seed-sample-' + String(i).padStart(4, '0') + '-player', displayName: name,
  });
  console.log('posted', name, r.ms, 'ms, rank', r.best?.rank);
}
