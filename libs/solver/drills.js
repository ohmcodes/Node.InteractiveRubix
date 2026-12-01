// Algorithm drills: a random case from a set, and the test for "case solved".
// Shared by the Algorithms screen and the server (which checks ranked drill
// times), so both agree on what counts as solved. No DOM code here.
import { ALG_SETS, compileAlg } from './algsets.js';
import { solvedState, applyMoves, isSolved } from '../cube/cube.js';
import { invertMoves } from '../cube/notation.js';
import { topOriented, allSolved, F2L } from '../cube/pieces.js';

/** Sets that can be drilled for the leaderboard. */
export const DRILL_SETS = Object.keys(ALG_SETS);

const AUF = [[], ['U'], ["U'"], ['U2']];

/** The goal of a set, before any final turn of the top layer. */
export function setGoal(setId) {
  return setId.startsWith('oll') ? (s) => topOriented(s) && allSolved(s, F2L) : (s) => isSolved(s);
}

/** Done if the goal is met now or after any turn of the top layer (AUF). */
export function drillDone(setId, state) {
  const goal = setGoal(setId);
  return AUF.some((u) => goal(u.length ? applyMoves(state, u) : state));
}

/**
 * A random case from a set.
 * @returns {{setup:string[], name:string}} setup = moves from solved to the case
 */
export function drillCase(setId, rand = Math.random) {
  const set = ALG_SETS[setId];
  if (!set) throw new Error('Unknown algorithm set');
  const a = compileAlg(set.algs[Math.floor(rand() * set.algs.length)]);
  const auf = AUF[Math.floor(rand() * 4)];
  return { setup: [...invertMoves(a.full), ...auf], name: a.name };
}

/** The case state for a setup (used by tests and the client). */
export const caseState = (setup) => applyMoves(solvedState(), setup);
