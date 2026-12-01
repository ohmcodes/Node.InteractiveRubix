import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../routes/index.js';
import { openDb } from '../functions/db.js';

let server, base;
const post = (url, body, headers = {}) => fetch(base + url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

before(async () => {
  const app = createApp({ db: openDb(':memory:'), serveStatic: false, config: { adminToken: 'secret', rateLimitPerMinute: 1000 } });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const good = { clientId: 'client-aaaa-1111', displayName: 'Alex', method: 'cfop', scramble: "R U R' U'", solution: "U R U' R'", notes: 'easy' };

test('health', async () => {
  const r = await fetch(base + '/api/health');
  assert.equal(r.status, 200);
  assert.equal((await r.json()).ok, true);
});

test('submit, list, rate, re-rate', async () => {
  const r = await post('/api/solves', good);
  assert.equal(r.status, 201);
  const s = await r.json();
  assert.equal(s.moveCount, 4);
  assert.equal(s.displayName, 'Alex');

  const list = await (await fetch(base + '/api/solves?sort=new')).json();
  assert.equal(list.total, 1);

  let rated = await (await post(`/api/solves/${s.id}/rate`, { clientId: 'client-bbbb-2222', stars: 5 })).json();
  assert.equal(rated.ratingCount, 1);
  rated = await (await post(`/api/solves/${s.id}/rate`, { clientId: 'client-bbbb-2222', stars: 3 })).json();
  assert.equal(rated.ratingCount, 1);
  assert.equal(rated.ratingAvg, 3);
});

test('rejects a solution that does not solve the scramble', async () => {
  const r = await post('/api/solves', { ...good, solution: 'R U' });
  assert.equal(r.status, 400);
  assert.match((await r.json()).error, /does not solve/);
});

test('rejects bad stars, bad moves and missing name', async () => {
  assert.equal((await post('/api/solves/1/rate', { clientId: 'client-bbbb-2222', stars: 9 })).status, 400);
  assert.equal((await post('/api/solves', { ...good, scramble: 'Q W E' })).status, 400);
  assert.equal((await post('/api/solves', { ...good, displayName: '  ' })).status, 400);
});

test('delete needs the admin token', async () => {
  assert.equal((await fetch(base + '/api/solves/1', { method: 'DELETE' })).status, 403);
  assert.equal((await fetch(base + '/api/solves/1', { method: 'DELETE', headers: { 'x-admin-token': 'secret' } })).status, 204);
});

test('a solve built from segments', async () => {
  const body = { ...good, solution: undefined, segments: [{ title: 'First pair', moves: "U R", note: 'setup' }, { title: 'Finish', moves: "U' R'" }] };
  const r = await post('/api/solves', body);
  assert.equal(r.status, 201);
  const s = await r.json();
  assert.equal(s.kind, 'solve');
  assert.equal(s.solution, "U R U' R'");
  assert.deepEqual(s.segments.map((x) => x.title), ['First pair', 'Finish']);
  assert.equal(s.segments[0].note, 'setup');
  // Segments that don't add up to a solve are rejected.
  const bad = await post('/api/solves', { ...body, segments: [{ title: 'Only half', moves: 'U R' }] });
  assert.equal(bad.status, 400);
  // Empty segments are rejected.
  assert.equal((await post('/api/solves', { ...body, segments: [{ title: 'x', moves: '' }] })).status, 400);
});

test('share one algorithm', async () => {
  const r = await post('/api/solves', { clientId: 'client-cccc-3333', displayName: 'Sam', kind: 'alg', title: 'My Sune', method: 'oll', solution: "R U R' U R U2 R'" });
  assert.equal(r.status, 201);
  const a = await r.json();
  assert.equal(a.kind, 'alg');
  assert.equal(a.title, 'My Sune');
  assert.equal(a.scramble, "R U2 R' U' R U' R'"); // setup = the alg backwards
  assert.equal(a.moveCount, 7);
  const algs = await (await fetch(base + '/api/solves?kind=alg')).json();
  assert.ok(algs.items.every((x) => x.kind === 'alg'));
  assert.ok(algs.items.some((x) => x.id === a.id));
  const solves = await (await fetch(base + '/api/solves?kind=solve')).json();
  assert.ok(solves.items.every((x) => x.kind === 'solve'));
  // Needs a name, and must actually change the cube.
  assert.equal((await post('/api/solves', { ...good, kind: 'alg', title: '', solution: 'R U' })).status, 400);
  assert.equal((await post('/api/solves', { ...good, kind: 'alg', title: 'Nothing', solution: "R R'" })).status, 400);
});

test('CORS only for listed origins', async () => {
  const app = createApp({ db: openDb(':memory:'), serveStatic: false, config: { rateLimitPerMinute: 1000, corsOrigins: ['https://*.itch.zone'] } });
  const srv = app.listen(0);
  await new Promise((r) => srv.once('listening', r));
  const b = `http://127.0.0.1:${srv.address().port}`;
  try {
    const pre = await fetch(b + '/api/solves', { method: 'OPTIONS', headers: { origin: 'https://html-classic.itch.zone', 'access-control-request-method': 'POST' } });
    assert.equal(pre.status, 204);
    assert.equal(pre.headers.get('access-control-allow-origin'), 'https://html-classic.itch.zone');
    const get = await fetch(b + '/api/health', { headers: { origin: 'https://v6p9d9t4.ssl.hwcdn.net' } });
    assert.equal(get.headers.get('access-control-allow-origin'), null);
    const evil = await fetch(b + '/api/health', { headers: { origin: 'https://itch.zone.evil.com' } });
    assert.equal(evil.headers.get('access-control-allow-origin'), null);
  } finally { srv.close(); }
});
