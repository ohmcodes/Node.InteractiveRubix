import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solvedState, applyMoves, isHome, isSolved, orientationFix } from '../libs/cube/cube.js';
import { parseMoves, invertMoves, simplifyMoves } from '../libs/cube/notation.js';

const S = solvedState();

test('sexy move x6 is identity', () => {
  assert.ok(isHome(applyMoves(S, parseMoves("(R U R' U')6"))));
});

test('scramble + inverse returns home', () => {
  const m = parseMoves("R U2 F' L D B2 M E' S r x y' Uw2 l'");
  assert.ok(isHome(applyMoves(applyMoves(S, m), invertMoves(m))));
});

test('every face move has order 4', () => {
  for (const b of ['U', 'D', 'L', 'R', 'F', 'B', 'M', 'E', 'S', 'x', 'y', 'z', 'r']) {
    assert.ok(isHome(applyMoves(S, [b, b, b, b])), b);
    assert.ok(!isHome(applyMoves(S, [b])), b);
  }
});

test('slice and wide identities', () => {
  // r = R M'   and   x = R M' L'
  assert.deepEqual(applyMoves(S, ['r']), applyMoves(S, ['R', "M'"]));
  assert.deepEqual(applyMoves(S, ['x']), applyMoves(S, ['R', "M'", "L'"]));
});

test('rotations keep the cube solved and orientationFix undoes them', () => {
  const s = applyMoves(S, ['x', "y'"]);
  assert.ok(isSolved(s) && !isHome(s));
  assert.ok(isHome(applyMoves(s, orientationFix(s))));
});

test('simplify merges and cancels', () => {
  assert.deepEqual(simplifyMoves(['R', 'R', 'U', "U'", 'F']), ['R2', 'F']);
});

import { stateFromColors } from '../libs/cube/validate.js';
import { stateColors, faceletString, statesEqual } from '../libs/cube/cube.js';
import { randomScramble, seeded } from '../libs/cube/scramble.js';
import { createRequire } from 'node:module';

test('colors round-trip back to the same state', () => {
  const rand = seeded(7);
  for (let i = 0; i < 50; i++) {
    const moves = [...randomScramble(25, rand), ...(i % 3 ? ['x', 'y'] : [])];
    const s = applyMoves(S, moves);
    const r = stateFromColors(stateColors(s));
    assert.ok(r.ok, JSON.stringify(r.errors));
    assert.ok(statesEqual(r.state, s));
  }
});

test('validation catches a twisted corner, a flipped edge and a swap', () => {
  const c = stateColors(S);
  const twisted = c.slice(); [twisted[8], twisted[9], twisted[20]] = [c[9], c[20], c[8]];
  assert.match(stateFromColors(twisted).errors.join(), /twisted/);
  const flipped = c.slice(); [flipped[7], flipped[19]] = [c[19], c[7]];
  assert.match(stateFromColors(flipped).errors.join(), /flipped/);
  const swapped = c.slice(); [swapped[7], swapped[19], swapped[5], swapped[10]] = [c[5], c[10], c[7], c[19]];
  assert.match(stateFromColors(swapped).errors.join(), /swapped/);
});

test('cubejs agrees with our move conventions', () => {
  const Cube = createRequire(import.meta.url)('cubejs');
  const rand = seeded(3);
  for (let i = 0; i < 20; i++) {
    const moves = randomScramble(20, rand);
    const ours = faceletString(applyMoves(S, moves));
    const theirs = new Cube().move(moves.join(' ')).asString();
    assert.equal(ours, theirs);
  }
});

test('nested repeat groups cannot explode', () => {
  const t = Date.now();
  assert.throws(() => parseMoves('(((((((R)12)12)12)12)12)12)12'), /nested/);
  assert.throws(() => parseMoves('((' + 'R U '.repeat(400) + ')12)12'), /Too many/);
  assert.deepEqual(parseMoves("((R U)2 F)2"), ['R', 'U', 'R', 'U', 'F', 'R', 'U', 'R', 'U', 'F']);
  assert.ok(Date.now() - t < 500);
});
