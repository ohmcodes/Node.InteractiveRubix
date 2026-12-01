// Ranked times, the leaderboard and sign-in with itch.io (itch is faked).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../routes/index.js';
import { openDb } from '../functions/db.js';
import { ticketer, TICKET_TTL_MS } from '../functions/compete.js';
import { parseMoves, invertMoves, formatMoves } from '../libs/cube/notation.js';
import { drillDone, caseState, DRILL_SETS } from '../libs/solver/drills.js';
import { seeded } from '../libs/cube/scramble.js';

const undo = (s) => formatMoves(invertMoves(parseMoves(s)));

test('tickets: a fair solve passes, tampering and impossible times fail', () => {
  let now = 1_000_000;
  const t = ticketer('secret', { now: () => now });
  const k = t.issue('speed');
  now += 20_000;
  const ok = t.check({ ticket: k.ticket, solution: undo(k.scramble), ms: 15_000 });
  assert.equal(ok.mode, 'speed');
  assert.equal(ok.ms, 15_000);
  // Edited ticket
  assert.throws(() => t.check({ ticket: k.ticket.replace(/^./, 'x'), solution: undo(k.scramble), ms: 15_000 }), /not valid/);
  // Signed with another secret
  assert.throws(() => ticketer('other', { now: () => now }).check({ ticket: k.ticket, solution: undo(k.scramble), ms: 15_000 }), /not valid/);
  // Moves that don't solve it
  assert.throws(() => t.check({ ticket: k.ticket, solution: 'R U', ms: 15_000 }), /do not solve/);
  // Faster than 25 turns per second
  assert.throws(() => t.check({ ticket: k.ticket, solution: undo(k.scramble), ms: 300 }), /humanly/);
  // Longer than the time since the ticket was given
  assert.throws(() => t.check({ ticket: k.ticket, solution: undo(k.scramble), ms: 60_000 }), /longer than/);
  // Too old
  now += TICKET_TTL_MS;
  assert.throws(() => t.check({ ticket: k.ticket, solution: undo(k.scramble), ms: 15_000 }), /too old/);
});

test('tickets: guided needs a method; drills accept any top-layer finish', () => {
  let now = 5_000_000;
  const t = ticketer('s', { now: () => now, rand: seeded(7) });
  const g = t.issue('guided');
  now += 30_000;
  assert.throws(() => t.check({ ticket: g.ticket, solution: undo(g.scramble), ms: 20_000 }), /method/);
  assert.equal(t.check({ ticket: g.ticket, solution: undo(g.scramble), ms: 20_000, method: 'roux' }).variant, 'roux');

  const d = t.issue('alg', 'pll');
  assert.equal(d.variant, 'pll');
  assert.ok(d.caseName);
  now += 10_000;
  // Undoing the setup solves the case; an extra U at the end still counts (AUF).
  assert.equal(t.check({ ticket: d.ticket, solution: undo(d.scramble) + ' U', ms: 5_000 }).mode, 'alg');
  assert.throws(() => t.issue('alg', 'nope'), /set/);
});

test('every drill set: undoing the setup counts as done', () => {
  const rand = seeded(3);
  for (const set of DRILL_SETS) {
    for (let i = 0; i < 5; i++) {
      const { setup } = (ticketer('x', { rand }).issue('alg', set));
      const moves = parseMoves(setup);
      assert.ok(drillDone(set, caseState([...moves, ...invertMoves(moves)])), `${set}: ${setup}`);
    }
  }
});

// ---- API with a fake itch.io
let server, base;
const fakeItch = async (url, opts = {}) => {
  const json = (status, body) => ({ ok: status < 400, status, json: async () => body });
  if (url === 'https://api.itch.io/oauth/token') {
    const p = new URLSearchParams(opts.body);
    if (p.get('code') !== 'good-code' || !p.get('code_verifier') || p.get('grant_type') !== 'authorization_code') return json(400, { error: 'invalid_grant' });
    return json(200, { access_token: 'itch-token', token_type: 'bearer', scope: 'profile:me' });
  }
  if (url === 'https://api.itch.io/profile') {
    if (opts.headers?.authorization !== 'Bearer itch-token') return json(401, { errors: ['invalid key'] });
    return json(200, { user: { id: 4242, username: 'cubefan', display_name: 'Cube Fan', cover_url: 'https://img.itch.zone/a.png', url: 'https://cubefan.itch.io' } });
  }
  return json(404, {});
};

before(async () => {
  const app = createApp({ db: openDb(':memory:'), serveStatic: false, fetchImpl: fakeItch,
    config: { rateLimitPerMinute: 1000, itchClientId: 'client123', publicUrl: 'https://irubix.example.com/' } });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const get = (u, headers = {}) => fetch(base + u, { headers });
const post = (u, body, headers = {}) => fetch(base + u, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('ranked solve: ticket, post, leaderboard, no reuse', async () => {
  const k = await (await get('/api/compete/ticket?mode=speed')).json();
  const body = { ticket: k.ticket, solution: undo(k.scramble), ms: 1500, clientId: 'client-guest-0001', displayName: 'Swift Otter 12' };
  const r = await post('/api/compete/times', body);
  assert.equal(r.status, 201, JSON.stringify(await r.clone().json()));
  const res = await r.json();
  assert.equal(res.best.rank, 1);
  assert.equal((await post('/api/compete/times', body)).status, 400); // same ticket again

  const board = await (await get('/api/leaderboard?mode=speed&clientId=client-guest-0001')).json();
  assert.equal(board.items[0].name, 'Swift Otter 12');
  assert.equal(board.items[0].account, 'guest');
  assert.equal(board.me.rank, 1);
});

test('sign in with itch.io, then post as that account', async () => {
  assert.deepEqual(await (await get('/api/auth/config')).json(), { itch: true });
  const s = await (await post('/api/auth/itch/start', {})).json();
  const u = new URL(s.url);
  assert.equal(u.origin + u.pathname, 'https://itch.io/user/oauth');
  assert.equal(u.searchParams.get('client_id'), 'client123');
  assert.equal(u.searchParams.get('redirect_uri'), 'https://irubix.example.com/api/auth/itch/callback');
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(u.searchParams.get('scope'), 'profile:me');

  assert.equal((await get(`/api/auth/itch/poll?state=${s.state}`)).status, 202); // not yet
  const cb = await get(`/api/auth/itch/callback?code=good-code&state=${s.state}`);
  assert.equal(cb.status, 200);
  assert.match(await cb.text(), /Signed in as Cube Fan/);
  const done = await (await get(`/api/auth/itch/poll?state=${s.state}`)).json();
  assert.ok(done.token);
  assert.equal(done.user.account, 'itch');
  assert.equal((await get(`/api/auth/itch/poll?state=${s.state}`)).status, 404); // handed out once

  const auth = { authorization: `Bearer ${done.token}` };
  assert.equal((await (await get('/api/auth/me', auth)).json()).displayName, 'Cube Fan');
  const k = await (await get('/api/compete/ticket?mode=speed')).json();
  const r = await (await post('/api/compete/times', { ticket: k.ticket, solution: undo(k.scramble), ms: 1200 }, auth)).json();
  assert.equal(r.best.name, 'Cube Fan');
  assert.equal(r.best.account, 'itch');

  await post('/api/auth/logout', {}, auth);
  assert.equal((await get('/api/auth/me', auth)).status, 401);
});

test('a bad itch code is reported to the game', async () => {
  const s = await (await post('/api/auth/itch/start', {})).json();
  assert.equal((await get(`/api/auth/itch/callback?code=bad&state=${s.state}`)).status, 502);
  const r = await get(`/api/auth/itch/poll?state=${s.state}`);
  assert.equal(r.status, 400);
  assert.match((await r.json()).error, /invalid_grant|accept/);
});
