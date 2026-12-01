import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planSolve, METHODS } from '../libs/solver/guide.js';
import { solvedState, applyMoves, isHome } from '../libs/cube/cube.js';
import { randomScramble, seeded } from '../libs/cube/scramble.js';

const flat = (plan) => plan.stages.flatMap((s) => s.steps.flatMap((st) => st.moves));

for (const method of Object.keys(METHODS)) {
  test(`${method}: guided solves finish solved from random scrambles`, () => {
    const rand = seeded(method.length * 97);
    for (let i = 0; i < 25; i++) {
      const rot = i % 4 === 0 ? ['x2', 'y'] : i % 4 === 1 ? ['z'] : [];
      const s = applyMoves(solvedState(), [...randomScramble(25, rand), ...rot]);
      const plan = planSolve(s, method);
      assert.ok(isHome(applyMoves(s, flat(plan))), `scramble ${i}`);
    }
  });
}

test('a solved cube needs no steps', () => {
  assert.equal(planSolve(solvedState(), 'cfop').stages.length, 0);
});

test('guidance continues from a half-solved cube', () => {
  const s = applyMoves(solvedState(), "R U R' U' F' U' F".split(' ')); // F2L broken a little
  const plan = planSolve(s, 'beginner');
  assert.ok(isHome(applyMoves(s, flat(plan))));
});
