// Player: playback must end solved, and a hand turn during playback must not
// let the guide finish on a wrong cube while claiming it is done.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../libs/ui/player.js';
import { solvedState, applyMove, applyMoves, isSolved } from '../libs/cube/cube.js';
import { parseMoves, invertMove } from '../libs/cube/notation.js';

// Minimal stand-in for CubeController: moves apply at once, no view.
function fakeCtrl() {
  const ctrl = {
    state: solvedState(), running: false, queue: [], listeners: new Set(),
    hook: null, // called after each player move, to simulate a hand turn
    on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
    setState(s) { this.state = Uint8Array.from(s); },
    async move(tok, source) {
      await Promise.resolve();
      this.state = applyMove(this.state, tok);
      if (source === 'player' && this.hook) this.hook();
    },
    whenIdle: () => Promise.resolve(),
  };
  return ctrl;
}

const scramble = parseMoves("R U R' F2 D L' B U2");
const solution = scramble.slice().reverse().map(invertMove);
const start = applyMoves(solvedState(), scramble);

test('plays a solve to the end, solved', async () => {
  const ctrl = fakeCtrl();
  const p = new Player(ctrl); p.gap = 0;
  p.load({ start, steps: [{ title: 'all', moves: solution }] });
  await p.play();
  assert.ok(p.done);
  assert.ok(isSolved(ctrl.state));
  assert.equal(p.offPlan, false);
});

test('a hand turn during playback stops it and shows off plan', async () => {
  const ctrl = fakeCtrl();
  const p = new Player(ctrl); p.gap = 0;
  p.load({ start, steps: [{ title: 'all', moves: solution }] });
  let n = 0;
  ctrl.hook = () => { if (++n === 3) ctrl.state = applyMove(ctrl.state, 'F'); };
  await p.play();
  assert.equal(p.playing, false);
  assert.ok(!p.done, 'must not run on to "done" from a wrong cube');
  assert.equal(p.offPlan, true);

  // Play again: the cube is put back on the guide and the solve finishes.
  ctrl.hook = null;
  await p.play();
  assert.ok(p.done);
  assert.ok(isSolved(ctrl.state));
});

test('next() after a hand turn resyncs before moving', async () => {
  const ctrl = fakeCtrl();
  const p = new Player(ctrl); p.gap = 0;
  p.load({ start, steps: [{ title: 'all', moves: solution }] });
  ctrl.state = applyMove(ctrl.state, 'U');
  assert.equal(p.offPlan, true);
  await p.next();
  assert.equal(p.index, 1);
  assert.equal(p.offPlan, false);
});
