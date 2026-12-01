// Validates community submissions. The solution must really solve the scramble.
import { parseMoves, formatMoves, countMoves, invertMoves } from '../libs/cube/notation.js';
import { solvedState, applyMoves, isSolved } from '../libs/cube/cube.js';

export const METHOD_IDS = ['beginner', 'cfop2', 'cfop', 'roux', 'zz', 'other'];
// Categories for a single shared algorithm.
export const ALG_CATEGORIES = ['f2l', 'oll', 'pll', 'cmll', 'coll', 'zbll', 'lse', 'trigger', 'other'];
export const MAX_SEGMENTS = 30;

export class ValidationError extends Error {
  constructor(msg) { super(msg); this.status = 400; }
}

// Strip control characters and trim; collapse whitespace for single-line fields.
function clean(s, max, singleLine = true) {
  // eslint-disable-next-line no-control-regex
  let v = String(s ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  if (singleLine) v = v.replace(/\s+/g, ' ');
  return v.trim().slice(0, max);
}

export function cleanName(name) {
  const v = clean(name, 32);
  if (!v) throw new ValidationError('Please enter a name');
  return v;
}

export function cleanClientId(id) {
  const v = String(id ?? '');
  if (!/^[A-Za-z0-9-]{8,64}$/.test(v)) throw new ValidationError('Missing or bad client id');
  return v;
}

/** Named segments (Cross, F2L 1, ...) that together make the solution. */
function validateSegments(list) {
  if (!Array.isArray(list) || list.length < 1 || list.length > MAX_SEGMENTS) throw new ValidationError(`A solve needs 1 to ${MAX_SEGMENTS} segments`);
  return list.map((seg, i) => {
    const title = clean(seg?.title, 40) || `Segment ${i + 1}`;
    if (String(seg?.moves ?? '').length > 600) throw new ValidationError(`Segment "${title}" is too long`);
    let moves;
    try { moves = parseMoves(clean(seg?.moves, 600)); } catch (e) { throw new ValidationError(`Segment "${title}": ${e.message}`); }
    if (!moves.length) throw new ValidationError(`Segment "${title}" has no moves`);
    return { title, moves, note: clean(seg?.note, 200) };
  });
}

export function validateSolve(body) {
  const method = METHOD_IDS.includes(body.method) ? body.method : 'other';
  if (String(body.scramble ?? '').length > 600) throw new ValidationError('Scramble is too long');
  if (String(body.solution ?? '').length > 2000) throw new ValidationError('Solution is too long');
  let scramble, solution, segments = null;
  try { scramble = parseMoves(clean(body.scramble, 600)); } catch (e) { throw new ValidationError('Scramble: ' + e.message); }
  if (body.segments != null) {
    // Built segment by segment: the solution is all segments in order.
    segments = validateSegments(body.segments);
    solution = segments.flatMap((s) => s.moves);
  } else {
    try { solution = parseMoves(clean(body.solution, 2000)); } catch (e) { throw new ValidationError('Solution: ' + e.message); }
  }
  if (scramble.length < 1 || scramble.length > 100) throw new ValidationError('Scramble must have 1 to 100 moves');
  if (solution.length < 1 || solution.length > 400) throw new ValidationError('Solution must have 1 to 400 moves');
  const start = applyMoves(solvedState(), scramble);
  if (isSolved(start)) throw new ValidationError('That scramble leaves the cube solved');
  if (!isSolved(applyMoves(start, solution))) throw new ValidationError('That solution does not solve the scramble. Check the moves');
  return {
    kind: 'solve',
    title: clean(body.title, 60),
    method,
    scramble: formatMoves(scramble),
    solution: formatMoves(solution),
    segments: segments && segments.map((s) => ({ title: s.title, moves: formatMoves(s.moves), note: s.note })),
    moveCount: countMoves(solution),
    notes: clean(body.notes, 500, false),
  };
}

/** One algorithm. Its setup (the case) is the algorithm run backwards. */
export function validateAlg(body) {
  const title = clean(body.title, 60);
  if (!title) throw new ValidationError('Give your algorithm a name');
  const method = ALG_CATEGORIES.includes(body.method) ? body.method : 'other';
  if (String(body.solution ?? '').length > 400) throw new ValidationError('Algorithm is too long');
  let alg;
  try { alg = parseMoves(clean(body.solution, 400)); } catch (e) { throw new ValidationError('Algorithm: ' + e.message); }
  if (alg.length < 1 || alg.length > 80) throw new ValidationError('An algorithm must have 1 to 80 moves');
  const setup = invertMoves(alg);
  if (isSolved(applyMoves(solvedState(), setup))) throw new ValidationError('That algorithm does not change the cube');
  return {
    kind: 'alg',
    title,
    method,
    scramble: formatMoves(setup),
    solution: formatMoves(alg),
    segments: null,
    moveCount: countMoves(alg),
    notes: clean(body.notes, 500, false),
  };
}

export function validateStars(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 5) throw new ValidationError('Stars must be 1 to 5');
  return n;
}
