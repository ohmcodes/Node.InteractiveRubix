// Guide planner: turns any cube state into a list of method stages, each with
// small steps (title + moves + note) a learner can follow. Stages already done
// produce no steps, so the same planner answers "what's next from here?".
import { applyMoves, orientationFix, isHome } from '../cube/cube.js';
import { simplifyMoves } from '../cube/notation.js';
import {
  allSolved, countSolved, piecePlaced, topOriented, topEdgesOriented, topCornersOriented,
  CROSS, D_CORNERS, MID_EDGES, U_EDGES, U_CORNERS, F2L_PAIRS, F2L, FIRST_LAYER, CENTER_NAMES,
} from '../cube/pieces.js';
import { makeProblem, solveEasiest } from './search.js';
import { algsOf, compileAlg, yVariant } from './algsets.js';

const FACE_MOVES = (faces) => faces.split('').flatMap((f) => [f, f + "'", f + '2']);
const ALL18 = FACE_MOVES('URFDLB');
const AUFS = [[], ['U'], ["U'"], ['U2']];
const AUF_WORD = { U: 'Turn the top layer to the left (U)', "U'": 'Turn the top layer to the right (U\')', U2: 'Turn the top layer 180° (U2)' };

export const METHODS = {
  beginner: { name: 'Beginner (layer by layer)', short: 'Beginner' },
  cfop2: { name: 'CFOP: 2-look last layer', short: 'CFOP 2-look' },
  cfop: { name: 'CFOP: full OLL + PLL', short: 'CFOP' },
  roux: { name: 'Roux (blocks + M slice)', short: 'Roux' },
  zz: { name: 'ZZ (edge orientation first)', short: 'ZZ' },
};

// ---------------------------------------------------------------- helpers
class Plan {
  constructor(state) { this.state = state; this.stages = []; }
  stage(id, name, explain) { this.cur = { id, name, explain, steps: [] }; this.stages.push(this.cur); return this; }
  // repeat: { start, len, times } when moves[start..] is the same len-move
  // sequence done `times` times in a row. The guide shows that sequence once
  // with a ×times badge, so the learner memorizes 4 moves, not 20.
  step(title, moves, note = '', repeat = null) {
    if (!moves.length) return;
    this.cur.steps.push(repeat ? { title, moves, note, repeat } : { title, moves, note });
    this.state = applyMoves(this.state, moves);
  }
}

/** Solve groups of pieces one at a time, always picking the quickest group next. */
function searchGroups(plan, { groups, keep = [], moves, tables, eo = false, maxDepth = 14, title, onlyOne = false }) {
  let kept = keep.slice();
  let left = groups.filter((g) => !allSolved(plan.state, g.pieces) || (eo && g.pieces.length === 0));
  if (onlyOne && left.length < groups.length) return;
  // groups that happen to be solved already count as kept
  groups.filter((g) => !left.includes(g)).forEach((g) => { kept = kept.concat(g.pieces); });
  while (left.length) {
    const problems = left.map((g) => makeProblem(plan.state, {
      pieces: [...kept, ...g.pieces], moves, eo, tables: tables(kept, g),
    }));
    const res = solveEasiest(problems, maxDepth);
    if (!res) throw new Error(`Could not find a short way to solve: ${left.map((g) => g.label).join(', ')}`);
    const g = left[res.index];
    plan.step(title(g), res.moves, g.note || '');
    kept = kept.concat(g.pieces);
    if (onlyOne) return;
    left = left.filter((x) => x !== g).filter((x) => {
      if (allSolved(plan.state, x.pieces)) { kept = kept.concat(x.pieces); return false; }
      return true;
    });
  }
}

/**
 * Recognize the case by trying algorithms (with top-layer turns before each
 * and after the last) until goal(state) holds. Fewest algorithms wins.
 */
function solveByAlgs(state, { algs, goal, preAUF = true, postAUF = true, maxAlgs = 1 }) {
  const pre = preAUF ? AUFS : [[]];
  const post = postAUF ? AUFS : [[]];
  const check = (s, seq) => {
    for (const p of post) {
      const end = applyMoves(s, p);
      if (goal(end)) return p.length ? [...seq, { auf: p }] : seq;
    }
    return null;
  };
  const found = check(state, []);
  if (found) return found;
  let frontier = [{ s: state, seq: [] }];
  for (let depth = 1; depth <= maxAlgs; depth++) {
    const next = [];
    for (const { s, seq } of frontier) {
      for (const p of pre) {
        const s1 = applyMoves(s, p);
        for (const a of algs) {
          const s2 = applyMoves(s1, a.full);
          const nseq = [...seq, { auf: p, alg: a }];
          const r = check(s2, nseq);
          if (r) return r;
          if (depth < maxAlgs) next.push({ s: s2, seq: nseq });
        }
      }
    }
    frontier = next;
  }
  return null;
}

function algStage(plan, opts, label) {
  const seq = solveByAlgs(plan.state, opts);
  if (!seq) throw new Error(`No algorithm in the set solves this ${label} case`);
  for (const item of seq) {
    if (!item.alg) { plan.step('Align the top layer', item.auf, AUF_WORD[item.auf[0]]); continue; }
    const a = item.alg;
    const moves = [...item.auf, ...a.tokens, ...a.fix];
    const note = [item.auf.length ? `First: ${AUF_WORD[item.auf[0]]}.` : '', a.note, a.fix.length ? `Then rotate back with ${a.fix.join(' ')}.` : '']
      .filter(Boolean).join(' ');
    plan.step(a.name, moves, note, a.times > 1 ? { start: item.auf.length, len: a.unit.length, times: a.times } : null);
  }
}

const keepOK = (s, pieces) => allSolved(s, pieces);

function orient(plan) {
  plan.stage('orient', 'Hold the cube', 'Hold the cube with the white center on the bottom and the green center facing you. Every step after this assumes that grip.');
  plan.step('White down, green front', orientationFix(plan.state), 'Rotate the whole cube; no layer turns.');
}

// ---------------------------------------------------------------- stages
function beginnerCross(plan) {
  plan.stage('cross', 'White cross', 'Make a white plus on the bottom. Each white edge must also match the center color on its side. Solve one edge at a time.');
  searchGroups(plan, {
    groups: CROSS.map((e) => ({ label: e, pieces: [e] })),
    moves: ALL18, maxDepth: 8,
    tables: (kept, g) => [[...kept.filter((p) => CROSS.includes(p)), ...g.pieces]],
    title: (g) => `White edge to ${g.label === 'DF' ? 'front' : g.label === 'DR' ? 'right' : g.label === 'DB' ? 'back' : 'left'}`,
  });
}

function cfopCross(plan) {
  plan.stage('cross', 'Cross', 'Solve all four white edges at once, white on the bottom. Plan it during inspection; good crosses take 8 moves or fewer.');
  searchGroups(plan, { groups: [{ label: 'cross', pieces: CROSS }], moves: ALL18, maxDepth: 9, tables: () => [CROSS], title: () => 'Cross' });
}

const repeated = (tokens, n) => Array.from({ length: n }, () => tokens).flat();

function beginnerCorners(plan) {
  plan.stage('corners', 'White corners', 'Find a white corner on top, turn U until it sits above the slot it belongs to (front-right), then repeat R U R\' U\' until it drops in white side down.');
  const trigger = compileAlg({ name: 'x', moves: "R U R' U'" }).tokens;
  const algs = [];
  for (let side = 0; side < 4; side++) {
    for (let n = 1; n <= 5; n++) {
      const t = yVariant(trigger, side);
      algs.push({ name: n > 1 ? `(${t.join(' ')}) ×${n}` : t.join(' '), tokens: repeated(t, n), unit: t, times: n, fix: [], full: repeated(t, n), note: side ? 'Same trigger, done at another slot.' : '' });
    }
  }
  while (countSolved(plan.state, D_CORNERS) < 4) {
    const before = countSolved(plan.state, D_CORNERS);
    const solvedNow = D_CORNERS.filter((c) => allSolved(plan.state, [c]));
    algStage(plan, {
      algs, maxAlgs: 2, postAUF: false,
      goal: (s) => keepOK(s, [...CROSS, ...solvedNow]) && countSolved(s, D_CORNERS) > before,
    }, 'white corner');
  }
}

function beginnerMiddle(plan) {
  plan.stage('middle', 'Middle layer', 'Find a top edge with no yellow. Turn U so its side color matches a center, then send it left or right with the matching algorithm.');
  const right = compileAlg({ moves: "U R U' R' U' F' U F" }).tokens;
  const left = compileAlg({ moves: "U' L' U L U F U' F'" }).tokens;
  const algs = [];
  for (let side = 0; side < 4; side++) {
    algs.push({ name: 'Edge to the right', tokens: yVariant(right, side), fix: [], full: yVariant(right, side), note: '' });
    algs.push({ name: 'Edge to the left', tokens: yVariant(left, side), fix: [], full: yVariant(left, side), note: '' });
  }
  while (countSolved(plan.state, MID_EDGES) < 4) {
    const before = countSolved(plan.state, MID_EDGES);
    const solvedNow = MID_EDGES.filter((c) => allSolved(plan.state, [c]));
    algStage(plan, {
      algs, maxAlgs: 2, postAUF: false,
      goal: (s) => keepOK(s, [...FIRST_LAYER, ...solvedNow]) && countSolved(s, MID_EDGES) > before,
    }, 'middle edge');
  }
}

function beginnerLastLayer(plan) {
  const base = algsOf('beginner');
  const keep = [...F2L, ...CENTER_NAMES];
  plan.stage('yellow-cross', 'Yellow cross', 'Make a yellow plus on top. Dot → L shape → line → cross with the same algorithm. Hold an L at back-left, a line horizontally.');
  algStage(plan, { algs: [base[3]], maxAlgs: 3, postAUF: false, goal: (s) => topEdgesOriented(s) && keepOK(s, keep) }, 'yellow cross');

  plan.stage('yellow-edges', 'Match the top edges', 'Turn U until two edges match their centers. Hold one matched edge at the back and the other on the right, then do the Sune.');
  algStage(plan, { algs: [base[4]], maxAlgs: 2, goal: (s) => keepOK(s, [...keep, ...U_EDGES]) }, 'top edges');

  plan.stage('corner-places', 'Put corners in place', 'Find a corner that is in its correct spot (any twist). Hold it at front-right-top and cycle the other three.');
  const nik = base[5];
  const nikAlgs = [0, 1, 2, 3].map((k) => ({ ...nik, tokens: yVariant(nik.tokens, k), full: yVariant(nik.tokens, k) }));
  algStage(plan, {
    algs: nikAlgs, maxAlgs: 2, preAUF: false, postAUF: false,
    goal: (s) => keepOK(s, [...keep, ...U_EDGES]) && U_CORNERS.every((c) => piecePlaced(s, c)),
  }, 'corner placement');

  plan.stage('corner-twist', 'Twist the corners', 'Hold a twisted corner at front-right-top. Repeat R\' D\' R D until yellow faces up, then turn only U to bring the next twisted corner there. The bottom fixes itself at the end.');
  const tw = base[6].tokens;
  const twist = [2, 4].map((n) => ({ name: `(R' D' R D) ×${n}`, tokens: repeated(tw, n), unit: tw, times: n, fix: [], full: repeated(tw, n), note: n === 2 ? 'Yellow was on the right side.' : 'Yellow was on the front side.' }));
  algStage(plan, { algs: twist, maxAlgs: 4, goal: isHome }, 'corner twist');
}

function f2lPairs(plan, { keep, moves, label = 'pair' }) {
  plan.stage('f2l', 'F2L pairs', 'Pair each white corner with its middle-layer edge, then insert the pair. The planner picks the easiest pair first.');
  searchGroups(plan, {
    groups: Object.entries(F2L_PAIRS).map(([slot, pieces]) => ({ label: slot, pieces })),
    keep, moves, maxDepth: 14,
    tables: (kept, g) => {
      const pairs = Object.values(F2L_PAIRS).filter((p) => kept.includes(p[0]));
      return [keep, g.pieces, ...pairs];
    },
    title: (g) => `${label}: ${{ FR: 'front-right', FL: 'front-left', BL: 'back-left', BR: 'back-right' }[g.label]} slot`,
  });
}

function ollStage(plan, full) {
  const keep = [...F2L, ...CENTER_NAMES];
  plan.stage('oll', full ? 'OLL' : 'OLL (2-look)', 'Make the whole top face yellow without breaking the first two layers.');
  const oll2 = algsOf('oll2');
  if (full) {
    const seq = solveByAlgs(plan.state, { algs: algsOf('oll'), postAUF: false, goal: (s) => topOriented(s) && keepOK(s, keep) });
    if (seq) { applySeq(plan, seq); return; }
  }
  algStage(plan, { algs: oll2.slice(0, 3), postAUF: false, goal: (s) => topEdgesOriented(s) && keepOK(s, keep) }, 'edge orientation');
  algStage(plan, { algs: oll2.slice(3), postAUF: false, goal: (s) => topOriented(s) && keepOK(s, keep) }, 'corner orientation');
}

function pllStage(plan, full) {
  plan.stage('pll', full ? 'PLL' : 'PLL (2-look)', 'Move the top pieces to their places. The top stays yellow.');
  if (full) {
    const seq = solveByAlgs(plan.state, { algs: algsOf('pll'), goal: isHome });
    if (seq) { applySeq(plan, seq); return; }
  }
  const pll2 = algsOf('pll2');
  algStage(plan, { algs: pll2.slice(0, 2), goal: (s) => allSolved(s, [...F2L, ...CENTER_NAMES, ...U_CORNERS]) && topOriented(s) }, 'corner permutation');
  algStage(plan, { algs: pll2.slice(2), goal: isHome }, 'edge permutation');
}

function applySeq(plan, seq) {
  for (const item of seq) {
    if (!item.alg) { plan.step('Align the top layer', item.auf, AUF_WORD[item.auf[0]]); continue; }
    const a = item.alg;
    plan.step(a.name, [...item.auf, ...a.tokens, ...a.fix],
      [item.auf.length ? `First: ${AUF_WORD[item.auf[0]]}.` : '', a.note, a.fix.length ? `Then rotate back with ${a.fix.join(' ')}.` : ''].filter(Boolean).join(' '));
  }
}

// Roux ---------------------------------------------------------------------
const ROUX_FB = ['DL', 'FL', 'BL', 'DLF', 'DBL'];
const ROUX_SB = ['DR', 'FR', 'BR', 'DFR', 'DRB'];
const SB_MOVES = ['U', "U'", 'U2', 'R', "R'", 'R2', 'r', "r'", 'r2', 'M', "M'", 'M2'];
const MU = ['M', "M'", 'M2', 'U', "U'", 'U2'];

function rouxBlock(plan, { squares, all, keep, moves }) {
  // A 1x2x2 square first (front or back, whichever is quicker), then the last pair.
  searchGroups(plan, { groups: squares, keep, moves, maxDepth: 12, onlyOne: true, tables: (k, g) => [g.pieces], title: (g) => `Build the ${g.label}` });
  const square = all.filter((p) => allSolved(plan.state, [p]));
  const rest = all.filter((p) => !square.includes(p));
  if (rest.length) {
    searchGroups(plan, { groups: [{ label: 'pair', pieces: rest }], keep: [...keep, ...square], moves, maxDepth: 13,
      tables: () => [square, rest], title: () => 'Add the last pair' });
  }
}

function rouxBlocks(plan) {
  plan.stage('fb', 'First block (left)', 'Build a 1×2×3 block on the left: the white-red edge, two red edges and two corners. Any moves are fine here.');
  rouxBlock(plan, {
    squares: [{ label: 'front square', pieces: ['DL', 'FL', 'DLF'] }, { label: 'back square', pieces: ['DL', 'BL', 'DBL'] }],
    all: ROUX_FB, keep: [], moves: ALL18,
  });
  plan.stage('sb', 'Second block (right)', 'Build the matching block on the right using only R, r, U and M so the first block stays intact.');
  rouxBlock(plan, {
    squares: [{ label: 'front square', pieces: ['DR', 'FR', 'DFR'] }, { label: 'back square', pieces: ['DR', 'BR', 'DRB'] }],
    all: ROUX_SB, keep: ROUX_FB, moves: SB_MOVES,
  });
}

function rouxCMLL(plan) {
  const blocks = [...ROUX_FB, ...ROUX_SB];
  plan.stage('cmll', 'CMLL (top corners)', 'Solve the four top corners without breaking the blocks. Here in two looks: orient them (yellow up), then swap them into place.');
  const oll2 = algsOf('oll2').slice(3);
  algStage(plan, { algs: oll2, postAUF: false, goal: (s) => topCornersOriented(s) && keepOK(s, blocks) }, 'corner orientation');
  const pll2 = algsOf('pll2').slice(0, 2);
  algStage(plan, { algs: pll2, goal: (s) => keepOK(s, [...blocks, ...U_CORNERS]) }, 'corner permutation');
}

function rouxLSE(plan) {
  plan.stage('lse', 'Last six edges', 'Only M and U turns from here. First place the yellow-orange and yellow-red edges (UL/UR), then finish the middle slice.');
  searchGroups(plan, { groups: [{ label: 'ULUR', pieces: ['UL', 'UR', 'URF'] }], moves: MU, maxDepth: 16, tables: (k, g) => [g.pieces], title: () => 'Place UL and UR' });
  searchGroups(plan, {
    groups: [{ label: 'M', pieces: ['UF', 'UB', 'DF', 'DB', 'U', 'F'] }], keep: ['UL', 'UR', 'URF'], moves: MU, maxDepth: 24,
    tables: () => [['UL', 'UR', 'URF'], ['UF', 'UB', 'DF', 'DB', 'U']], title: () => 'Finish the middle slice',
  });
}

// ZZ -----------------------------------------------------------------------
const ZZ_MOVES = FACE_MOVES('ULR');
function zzEOLine(plan) {
  plan.stage('eo', 'Edge orientation', 'Fix every "bad" edge using F or B quarter turns. After this, the rest of the solve needs only U, L, R (and D) turns.');
  searchGroups(plan, { groups: [{ label: 'EO', pieces: [] }], moves: ALL18, eo: true, maxDepth: 10, tables: () => [], title: () => 'Orient all edges' });
  plan.stage('line', 'Line', 'Place the white-green and white-blue edges on the bottom, front and back, without breaking edge orientation.');
  searchGroups(plan, { groups: [{ label: 'line', pieces: ['DF', 'DB'] }], moves: [...FACE_MOVES('UDLR'), 'F2', 'B2'], eo: true, maxDepth: 10, tables: (k, g) => [g.pieces], title: () => 'Make the line' });
}
function zzF2L(plan) {
  plan.stage('zz-edges', 'Side edges', 'Put the white-red and white-orange edges down on the left and right, using only U, L and R.');
  searchGroups(plan, { groups: [{ label: 'DLDR', pieces: ['DL', 'DR'] }], keep: ['DF', 'DB'], moves: ZZ_MOVES, maxDepth: 12, tables: () => [['DF', 'DB', 'DL', 'DR']], title: () => 'Place both side edges' });
  f2lPairs(plan, { keep: CROSS, moves: ZZ_MOVES, label: 'Pair' });
}
function zzLL(plan) {
  const keep = [...F2L, ...CENTER_NAMES];
  plan.stage('oll', 'OCLL', 'Edges are already oriented, so only the corners need to turn yellow up.');
  algStage(plan, { algs: algsOf('oll2').slice(3), postAUF: false, goal: (s) => topOriented(s) && keepOK(s, keep) }, 'corner orientation');
  pllStage(plan, true);
}

// ---------------------------------------------------------------- entry
/**
 * Plan a guided solve.
 * @param {Uint8Array} state
 * @param {keyof METHODS} method
 */
export function planSolve(state, method = 'beginner') {
  const plan = new Plan(state);
  orient(plan);
  switch (method) {
    case 'beginner':
      beginnerCross(plan); beginnerCorners(plan); beginnerMiddle(plan); beginnerLastLayer(plan); break;
    case 'cfop2': case 'cfop':
      cfopCross(plan); f2lPairs(plan, { keep: CROSS, moves: FACE_MOVES('URFLB'), label: 'Pair' });
      ollStage(plan, method === 'cfop'); pllStage(plan, method === 'cfop'); break;
    case 'roux':
      rouxBlocks(plan); rouxCMLL(plan); rouxLSE(plan); break;
    case 'zz':
      zzEOLine(plan); zzF2L(plan); zzLL(plan); break;
    default: throw new Error('Unknown method ' + method);
  }
  if (!isHome(plan.state)) throw new Error('Planner finished without solving the cube');
  const stages = plan.stages.filter((s) => s.steps.length);
  stages.forEach((s) => s.steps.forEach((st) => {
    const n = st.moves.length;
    st.moves = simplifyMoves(st.moves);
    if (st.moves.length !== n) delete st.repeat; // moves merged: no longer a clean loop
  }));
  return { method, stages, moveCount: stages.reduce((n, s) => n + s.steps.reduce((m, st) => m + st.moves.length, 0), 0) };
}

export { solveByAlgs };
