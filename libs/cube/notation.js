// Parsing, printing, inverting and simplifying move sequences, plus plain-words
// descriptions of each move for the guide panel.
import { getMove, BASE_MOVES } from './cube.js';

const TOKEN = /^([URFDLBMESxyz]w?|[urfdlb])(2'?|'2?|’|)$/;

/**
 * Parse notation such as "R U R' U'", "(R U R' U')3", "[R, U]" or "Rw2".
 * Returns normalized tokens (suffix '', '2' or "'").
 * @param {string} text
 * @returns {string[]}
 */
export function parseMoves(text) {
  if (!text) return [];
  let src = String(text).replace(/[’`´]/g, "'").replace(/[×*]/g, 'x');
  if (src.length > 4000) throw new Error('Too many moves');
  // Expand "(group)N" or "(group)xN" repetitions, innermost first. Nesting and
  // total size are capped so a tiny input can't blow up into millions of moves.
  let depth = 0, maxDepth = 0;
  for (const ch of src) { if (ch === '(') maxDepth = Math.max(maxDepth, ++depth); else if (ch === ')') depth--; }
  if (maxDepth > 2) throw new Error('Brackets can only be nested two deep');
  for (let guard = 0; guard < 3 && /\(([^()]*)\)\s*x?(\d+)/.test(src); guard++) {
    src = src.replace(/\(([^()]*)\)\s*x?(\d+)/g, (_, body, n) => ` ${body} `.repeat(Math.min(+n, 12)));
    if (src.length > 20000) throw new Error('Too many moves');
  }
  src = src.replace(/[()[\],]/g, ' ');
  // Split glued tokens like "RUR'U'" into separate moves.
  const parts = src.match(/([URFDLBMESxyz]w?|[urfdlb])(2'?|'2?|)/g) || [];
  const leftovers = src.replace(/([URFDLBMESxyz]w?|[urfdlb])(2'?|'2?|)/g, '').trim();
  if (leftovers.length) throw new Error(`Could not read "${leftovers.slice(0, 20)}" in the moves`);
  return parts.map(normalizeToken);
}

export function normalizeToken(tok) {
  const m = TOKEN.exec(tok);
  if (!m) throw new Error(`Unknown move "${tok}"`);
  const suffix = m[2].includes('2') ? '2' : m[2] ? "'" : '';
  return m[1] + suffix;
}

/** Validate tokens without throwing; returns error string or null. */
export function checkMoves(text) {
  try { parseMoves(text); return null; } catch (e) { return e.message; }
}

export const formatMoves = (moves) => moves.join(' ');

export function invertMove(tok) {
  const { base, turns } = getMove(tok);
  return base + (turns === 2 ? '2' : turns === 1 ? "'" : '');
}

export function invertMoves(moves) {
  return moves.slice().reverse().map(invertMove);
}

/** Merge consecutive turns of the same layer(s) and drop cancellations. */
export function simplifyMoves(moves) {
  const out = [];
  for (const tok of moves) {
    const { base, turns } = getMove(tok);
    const prev = out.length ? getMove(out[out.length - 1]) : null;
    if (prev && sameLayer(prev.base, base)) {
      const total = (prev.turns + turns) % 4;
      out.pop();
      if (total) out.push(prev.base + (total === 2 ? '2' : total === 3 ? "'" : ''));
    } else out.push(tok);
  }
  return out;
}

const sameLayer = (a, b) => a === b || canon(a) === canon(b);
const canon = (b) => ({ r: 'Rw', l: 'Lw', u: 'Uw', d: 'Dw', f: 'Fw', b: 'Bw' }[b] || b);

/** Moves that turn the outer layers or slices (rotations x/y/z excluded). */
export function countMoves(moves) {
  return moves.filter((m) => !/^[xyz]/.test(m)).length;
}

const WORDS = {
  R: ['Right face', 'up', 'down'],
  L: ['Left face', 'down', 'up'],
  U: ['Top layer', 'to the left', 'to the right'],
  D: ['Bottom layer', 'to the right', 'to the left'],
  F: ['Front face', 'clockwise', 'counter-clockwise'],
  B: ['Back face', 'clockwise (seen from the back)', 'counter-clockwise (seen from the back)'],
  M: ['Middle slice', 'down (like L)', 'up (like L\')'],
  E: ['Equator slice', 'to the right (like D)', 'to the left (like D\')'],
  S: ['Standing slice', 'clockwise (like F)', 'counter-clockwise (like F\')'],
  x: ['Whole cube', 'tilt forward-up (like R)', 'tilt back-down (like R\')'],
  y: ['Whole cube', 'turn left (like U)', 'turn right (like U\')'],
  z: ['Whole cube', 'clockwise (like F)', 'counter-clockwise (like F\')'],
};
const WIDE = { Rw: 'R', Lw: 'L', Uw: 'U', Dw: 'D', Fw: 'F', Bw: 'B', r: 'R', l: 'L', u: 'U', d: 'D', f: 'F', b: 'B' };

const ARROWS = {
  R: ['↑', '↓'], L: ['↓', '↑'], U: ['←', '→'], D: ['→', '←'], F: ['↻', '↺'], B: ['↺', '↻'],
  M: ['↓', '↑'], E: ['→', '←'], S: ['↻', '↺'], x: ['⤒', '⤓'], y: ['←', '→'], z: ['↻', '↺'],
};

/**
 * Plain-words description of a move, e.g. R' -> "Right face down".
 * @returns {{title:string, detail:string, arrow:string}}
 */
export function describeMove(tok) {
  const { base, turns } = getMove(tok);
  const key = WIDE[base] || base;
  const [what, cw, ccw] = WORDS[key];
  const wide = WIDE[base] ? ' (two layers)' : '';
  const arrow = ARROWS[key][turns === 3 ? 1 : 0];
  if (turns === 2) {
    return { title: `${what}${wide} 180°`, detail: `Turn the ${what.toLowerCase()}${wide} twice (either direction)`, arrow: arrow + arrow };
  }
  const dir = turns === 3 ? ccw : cw;
  return { title: `${what}${wide} ${dir}`, detail: `Turn the ${what.toLowerCase()}${wide} ${dir}`, arrow };
}

export const MOVE_BASES = Object.keys(BASE_MOVES);
