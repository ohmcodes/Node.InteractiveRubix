// IDA* search over the positions of a few tracked stickers.
// Each piece is tracked by one reference sticker, so a search state is a tiny
// Int8Array instead of the full 54-sticker cube. Pruning tables (exact BFS
// distances for small groups of pieces) give admissible lower bounds; we take
// the max of several. See docs/DEV_GUIDE.md "Solver" for the reasoning.
import { getMove } from '../cube/cube.js';
import { EDGES, refOf } from '../cube/pieces.js';

/** Compile move names for searching, with the ordering used to skip redundant sequences. */
export function compileMoves(names) {
  return names.map((name) => {
    const m = getMove(name);
    return { name, dest: m.dest, axis: m.axis, layerKey: m.axis + m.layers.join(','), order: m.layers[0] + 10 * m.layers.length };
  });
}

// Skip a move that turns the same layer as the previous one, and enforce one
// order for commuting turns on the same axis (e.g. allow "R L" but not "L R").
const redundant = (prev, m) => prev && prev.axis === m.axis && (prev.layerKey === m.layerKey || prev.order > m.order);

const TABLES = new Map();
const MAX_TABLE = 2_000_000;

/**
 * Exact distance table for a group of stickers under a move set.
 * @param {number[]} stickers reference sticker ids
 * @param {string[]} moveNames
 */
export function pruneTable(stickers, moveNames) {
  const key = stickers.join(',') + '|' + moveNames.join(' ');
  let t = TABLES.get(key);
  if (t) return t;
  const moves = compileMoves(moveNames);
  const k = stickers.length;
  const posIndex = [], posList = [];
  for (const s of stickers) {
    const seen = new Int16Array(54).fill(-1), list = [s];
    seen[s] = 0;
    for (let i = 0; i < list.length; i++) {
      for (const m of moves) {
        const d = m.dest[list[i]];
        if (seen[d] < 0) { seen[d] = list.length; list.push(d); }
      }
    }
    posIndex.push(seen); posList.push(list);
  }
  const radix = posList.map((l) => l.length);
  const mult = []; let size = 1;
  for (let i = 0; i < k; i++) { mult.push(size); size *= radix[i]; }
  if (size > MAX_TABLE) throw new Error('pruning table too large: ' + size);
  const table = new Uint8Array(size).fill(255);
  const queue = new Int32Array(size);
  table[0] = 0; queue[0] = 0; // solved: every sticker at index 0 (its home)
  let head = 0, tail = 1;
  const pos = new Int16Array(k);
  while (head < tail) {
    const idx = queue[head++];
    const dist = table[idx];
    let rem = idx;
    for (let i = 0; i < k; i++) { pos[i] = posList[i][rem % radix[i]]; rem = Math.floor(rem / radix[i]); }
    for (const m of moves) {
      let n = 0;
      for (let i = 0; i < k; i++) n += posIndex[i][m.dest[pos[i]]] * mult[i];
      if (table[n] === 255) { table[n] = dist + 1; queue[tail++] = n; }
    }
  }
  t = { stickers, posIndex, mult, table, size };
  TABLES.set(key, t);
  return t;
}

/** Heuristic function for a table, given which tracked slots hold its stickers. */
export function tableHeuristic(t, slots) {
  const { posIndex, mult, table } = t;
  const k = slots.length;
  return (pos) => {
    let n = 0;
    for (let i = 0; i < k; i++) {
      const v = posIndex[i][pos[slots[i]]];
      if (v < 0) return 40; // piece can't reach home with these moves
      n += v * mult[i];
    }
    return table[n];
  };
}

// ----- Edge orientation (ZZ): good edges can be solved without F/B quarter turns.
const EDGE_OF = new Int8Array(54).fill(-1);
const IS_PRIMARY = new Uint8Array(54);
Object.values(EDGES).forEach((st, e) => { EDGE_OF[st[0]] = e; EDGE_OF[st[1]] = e; IS_PRIMARY[st[0]] = 1; });
const EDGE_REFS = Object.values(EDGES).map((st) => st[0]);
export const EO_REFS = EDGE_REFS;

const EO_TABLES = new Map();
function eoTable(moveNames) {
  const key = moveNames.join(' ');
  if (EO_TABLES.has(key)) return EO_TABLES.get(key);
  const moves = compileMoves(moveNames).map((m) => {
    const to = new Int8Array(12), flip = new Int8Array(12);
    for (let e = 0; e < 12; e++) {
      const d = m.dest[EDGE_REFS[e]];
      to[e] = EDGE_OF[d]; flip[e] = IS_PRIMARY[d] ? 0 : 1;
    }
    return { to, flip };
  });
  const table = new Uint8Array(4096).fill(255);
  const queue = [0]; table[0] = 0;
  for (let h = 0; h < queue.length; h++) {
    const mask = queue[h];
    for (const m of moves) {
      let n = 0;
      for (let e = 0; e < 12; e++) if (((mask >> e) & 1) ^ m.flip[e]) n |= 1 << m.to[e];
      if (table[n] === 255) { table[n] = table[mask] + 1; queue.push(n); }
    }
  }
  EO_TABLES.set(key, table);
  return table;
}

/** Bad-edge mask from tracked positions of the 12 edge reference stickers. */
export function eoMask(pos, slots) {
  let mask = 0;
  for (const s of slots) { const p = pos[s]; if (!IS_PRIMARY[p]) mask |= 1 << EDGE_OF[p]; }
  return mask;
}
export function eoHeuristic(moveNames, slots) {
  const table = eoTable(moveNames);
  return (pos) => table[eoMask(pos, slots)];
}

/**
 * Build a search problem.
 * @param {Uint8Array} state full cube state
 * @param {object} spec
 * @param {string[]} spec.pieces pieces that must end solved (kept + new)
 * @param {string[]} spec.moves move names allowed
 * @param {string[][]} [spec.tables] groups of pieces to build pruning tables for
 * @param {boolean} [spec.eo] also require all edges oriented (adds EO heuristic)
 */
export function makeProblem(state, spec) {
  const posOf = new Int16Array(54);
  for (let i = 0; i < 54; i++) posOf[state[i]] = i;
  const track = spec.pieces.map(refOf);
  let eoSlots = null;
  if (spec.eo) {
    eoSlots = EO_REFS.map((r) => { let i = track.indexOf(r); if (i < 0) { track.push(r); i = track.length - 1; } return i; });
  }
  const goalCount = spec.pieces.length;
  const start = Int16Array.from(track, (r) => posOf[r]);
  const hs = (spec.tables || [spec.pieces]).map((group) => {
    const st = group.map(refOf);
    return tableHeuristic(pruneTable(st, spec.moves), st.map((r) => track.indexOf(r)));
  });
  if (eoSlots) hs.push(eoHeuristic(spec.moves, eoSlots));
  const h = (pos) => { let best = 0; for (const f of hs) { const v = f(pos); if (v > best) best = v; } return best; };
  const goal = (pos) => {
    for (let i = 0; i < goalCount; i++) if (pos[i] !== track[i]) return false;
    return eoSlots ? eoMask(pos, eoSlots) === 0 : true;
  };
  return { start, moves: compileMoves(spec.moves), h, goal };
}

/**
 * Depth-first search with bound; returns move names or null.
 * @param {{start:Int16Array, moves:any[], h:Function, goal:Function}} p
 */
export function boundedSearch(p, bound, budget) {
  const n = p.start.length;
  const stack = Array.from({ length: bound + 1 }, () => new Int16Array(n));
  stack[0].set(p.start);
  const path = [];
  const dfs = (depth, prev) => {
    const pos = stack[depth];
    const h = p.h(pos);
    if (depth + h > bound) return false;
    if (h === 0 && p.goal(pos)) return true;
    if (depth === bound) return false;
    if (--budget.nodes < 0) throw new Error('search budget exceeded');
    const next = stack[depth + 1];
    for (const m of p.moves) {
      if (redundant(prev, m)) continue;
      for (let i = 0; i < n; i++) next[i] = m.dest[pos[i]];
      path.push(m.name);
      if (dfs(depth + 1, m)) return true;
      path.pop();
    }
    return false;
  };
  return dfs(0, null) ? path.slice() : null;
}

/**
 * Iterative deepening over several candidate problems at once: returns the
 * shortest solution among them ({index, moves}).
 */
export function solveEasiest(problems, maxDepth = 14, nodes = 30_000_000) {
  const budget = { nodes };
  for (let d = 0; d <= maxDepth; d++) {
    for (let i = 0; i < problems.length; i++) {
      const res = boundedSearch(problems[i], d, budget);
      if (res) return { index: i, moves: res };
    }
  }
  return null;
}
