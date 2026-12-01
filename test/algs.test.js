import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALG_SETS, compileAlg } from '../libs/solver/algsets.js';
import { solvedState, applyMoves } from '../libs/cube/cube.js';
import { invertMoves } from '../libs/cube/notation.js';
import { allSolved, F2L, CENTER_NAMES, topOriented } from '../libs/cube/pieces.js';

const caseOf = (a) => applyMoves(solvedState(), invertMoves(compileAlg(a).full));
const keep = [...F2L, ...CENTER_NAMES];

for (const set of ['oll2', 'pll2', 'oll', 'pll']) {
  test(`${set}: every alg keeps the first two layers`, () => {
    for (const a of ALG_SETS[set].algs) assert.ok(allSolved(caseOf(a), keep), a.name);
  });
}

test('PLL algs never change top orientation', () => {
  for (const a of [...ALG_SETS.pll.algs, ...ALG_SETS.pll2.algs]) assert.ok(topOriented(caseOf(a)), a.name);
});

// Which top-layer stickers are yellow, the same for every U turn of the case.
function signature(state) {
  const ids = [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 18, 19, 20, 36, 37, 38, 45, 46, 47];
  let best = null;
  for (const pre of [[], ['U'], ['U2'], ["U'"]]) {
    const t = applyMoves(state, pre);
    const key = ids.map((i) => (Math.floor(t[i] / 9) === 0 ? 'y' : '.')).join('');
    if (best === null || key < best) best = key;
  }
  return best;
}

test('all 57 OLL algs solve different cases', () => {
  const seen = new Map();
  for (const a of ALG_SETS.oll.algs) {
    const sig = signature(caseOf(a));
    assert.ok(!seen.has(sig), `${a.name} duplicates ${seen.get(sig)}`);
    seen.set(sig, a.name);
  }
});
