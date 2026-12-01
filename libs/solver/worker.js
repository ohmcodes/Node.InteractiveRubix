// Web worker: runs the planner and the Kociemba solver off the main thread.
import Cube from 'cubejs';
import { planSolve } from './guide.js';
import { applyMoves, orientationFix, faceletString } from '../cube/cube.js';
import { parseMoves } from '../cube/notation.js';

let kociembaReady = false;

function fewest(state) {
  if (!kociembaReady) { Cube.initSolver(); kociembaReady = true; }
  const rot = orientationFix(state);
  const s = applyMoves(state, rot);
  const moves = parseMoves(Cube.fromString(faceletString(s)).solve());
  const stages = [];
  if (rot.length) stages.push({ id: 'orient', name: 'Hold the cube', explain: 'White center down, green center facing you.', steps: [{ title: 'White down, green front', moves: rot, note: 'Rotate the whole cube.' }] });
  const steps = [];
  for (let i = 0; i < moves.length; i += 5) steps.push({ title: `Moves ${i + 1}–${Math.min(i + 5, moves.length)}`, moves: moves.slice(i, i + 5), note: '' });
  if (steps.length) stages.push({ id: 'fewest', name: 'Fewest moves (computer)', explain: 'A near-optimal computer solution (Kociemba two-phase). Great for checking, hard to learn from: no human method looks like this.', steps });
  return { method: 'fewest', stages, moveCount: moves.length };
}

self.onmessage = ({ data }) => {
  const { id, type, state, method } = data;
  try {
    const st = Uint8Array.from(state);
    let result;
    if (type === 'plan') result = method === 'fewest' ? fewest(st) : planSolve(st, method);
    else if (type === 'warm') { if (!kociembaReady) { Cube.initSolver(); kociembaReady = true; } result = true; }
    self.postMessage({ id, ok: true, result });
  } catch (e) {
    self.postMessage({ id, ok: false, error: e.message });
  }
};
