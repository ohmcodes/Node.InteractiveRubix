// Algorithm sets. Each alg is written as cubers learn it; compileAlg() adds a
// "fix" rotation when an alg leaves the whole cube rotated (e.g. uses d or y),
// so the solver can keep working with white down / green front.
import { parseMoves } from '../cube/notation.js';
import { solvedState, applyMoves, orientationFix } from '../cube/cube.js';

const raw = (set, list) => list.map(([name, moves, note]) => ({ set, name, moves, note: note || '' }));

export const ALG_SETS = {
  beginner: {
    title: 'Beginner method',
    description: 'The handful of moves you need to solve the cube layer by layer.',
    algs: raw('beginner', [
      ['Corner insert', "R U R' U'", 'Repeat until the white corner drops in, facing down.'],
      ['Edge to the right', "U R U' R' U' F' U F", 'Middle layer: send the front-top edge to the right slot.'],
      ['Edge to the left', "U' L' U L U F U' F'", 'Middle layer: send the front-top edge to the left slot.'],
      ['Yellow cross', "F R U R' U' F'", 'Dot → L → line → cross. Hold the line horizontally.'],
      ['Swap top edges (Sune)', "R U R' U R U2 R'", 'Cycles the top edges; keeps the bottom two layers.'],
      ['Cycle top corners', "U R U' L' U R' U' L", 'Keeps the front-right-top corner, cycles the other three.'],
      ['Twist corner', "R' D' R D", 'Repeat 2 or 4 times per corner; turn only U between corners.'],
    ]),
  },
  f2l: {
    title: 'F2L basics',
    description: 'The three basic pair inserts every other F2L case is built from.',
    algs: raw('f2l', [
      ['Right insert', "U R U' R'", 'Pair is above the slot on the right.'],
      ['Front insert', "U' F' U F", 'Pair is above the slot on the front.'],
      ['Split & join', "R U R' U' R U R'", 'Corner white on the right side.'],
      ['Corner up, edge in slot', "R U' R' U R U' R'", ''],
    ]),
  },
  oll2: {
    title: '2-look OLL',
    description: 'Orient the last layer in two looks: edges first, then corners.',
    algs: raw('oll2', [
      ['Line', "F R U R' U' F'", 'Hold the yellow line horizontally.'],
      ['L shape', "f R U R' U' f'", 'Hold the L at back-left.'],
      ['Dot', "F R U R' U' F' f R U R' U' f'", ''],
      ['Sune', "R U R' U R U2 R'", 'One yellow corner up: put it front-left.'],
      ['Antisune', "R U2 R' U' R U' R'", ''],
      ['H', "F R U R' U' R U R' U' R U R' U' F'", ''],
      ['Pi', "R U2 R2 U' R2 U' R2 U2 R", ''],
      ['Headlights (U)', "R2 D R' U2 R D' R' U2 R'", ''],
      ['Chameleon (T)', "r U R' U' r' F R F'", ''],
      ['Bowtie (L)', "F' r U R' U' r' F R", ''],
    ]),
  },
  pll2: {
    title: '2-look PLL',
    description: 'Permute the last layer in two looks: corners first, then edges.',
    algs: raw('pll2', [
      ['T perm (adjacent corners)', "R U R' U' R' F R2 U' R' U' R U R' F'", 'Headlights on the left.'],
      ['Y perm (diagonal corners)', "F R U' R' U' R U R' F' R U R' U' R' F R F'", ''],
      ['Ua perm', "R U' R U R U R U' R' U' R2", 'Solved side at the back.'],
      ['Ub perm', "R2 U R U R' U' R' U' R' U R'", 'Solved side at the back.'],
      ['H perm', "M2 U M2 U2 M2 U M2", ''],
      ['Z perm', "M' U M2 U M2 U M' U2 M2", ''],
    ]),
  },
  oll: {
    title: 'Full OLL',
    description: 'All 57 one-look last-layer orientations.',
    algs: raw('oll', [
      ['OLL 1', "R U2 R2 F R F' U2 R' F R F'"],
      ['OLL 2', "r U r' U2 r U2 R' U2 R U' r'"],
      ['OLL 3', "r' R2 U R' U r U2 r' U M'"],
      ['OLL 4', "M U' r U2 r' U' R U' R' M'"],
      ['OLL 5', "l' U2 L U L' U l"],
      ['OLL 6', "r U2 R' U' R U' r'"],
      ['OLL 7', "r U R' U R U2 r'"],
      ['OLL 8', "l' U' L U' L' U2 l"],
      ['OLL 9', "R U R' U' R' F R2 U R' U' F'"],
      ['OLL 10', "R U R' U R' F R F' R U2 R'"],
      ['OLL 11', "r U R' U R' F R F' R U2 r'"],
      ['OLL 12', "M' R' U' R U' R' U2 R U' R r'"],
      ['OLL 13', "F U R U' R2 F' R U R U' R'"],
      ['OLL 14', "R' F R U R' F' R F U' F'"],
      ['OLL 15', "l' U' l L' U' L U l' U l"],
      ['OLL 16', "r U r' R U R' U' r U' r'"],
      ['OLL 17', "F R' F' R2 r' U R U' R' U' M'"],
      ['OLL 18', "r U R' U R U2 r2 U' R U' R' U2 r"],
      ['OLL 19', "r' R U R U R' U' M' R' F R F'"],
      ['OLL 20', "r U R' U' M2 U R U' R' U' M'"],
      ['OLL 21', "R U2 R' U' R U R' U' R U' R'"],
      ['OLL 22', "R U2 R2 U' R2 U' R2 U2 R"],
      ['OLL 23', "R2 D' R U2 R' D R U2 R"],
      ['OLL 24', "r U R' U' r' F R F'"],
      ['OLL 25', "F' r U R' U' r' F R"],
      ['OLL 26', "R U2 R' U' R U' R'"],
      ['OLL 27', "R U R' U R U2 R'"],
      ['OLL 28', "r U R' U' r' R U R U' R'"],
      ['OLL 29', "R U R' U' R U' R' F' U' F R U R'"],
      ['OLL 30', "F R' F R2 U' R' U' R U R' F2"],
      ['OLL 31', "R' U' F U R U' R' F' R"],
      ['OLL 32', "L U F' U' L' U L F L'"],
      ['OLL 33', "R U R' U' R' F R F'"],
      ['OLL 34', "R U R2 U' R' F R U R U' F'"],
      ['OLL 35', "R U2 R2 F R F' R U2 R'"],
      ['OLL 36', "L' U' L U' L' U L U L F' L' F"],
      ['OLL 37', "F R' F' R U R U' R'"],
      ['OLL 38', "R U R' U R U' R' U' R' F R F'"],
      ['OLL 39', "L F' L' U' L U F U' L'"],
      ['OLL 40', "R' F R U R' U' F' U R"],
      ['OLL 41', "R U R' U R U2 R' F R U R' U' F'"],
      ['OLL 42', "R' U' R U' R' U2 R F R U R' U' F'"],
      ['OLL 43', "F' U' L' U L F"],
      ['OLL 44', "F U R U' R' F'"],
      ['OLL 45', "F R U R' U' F'"],
      ['OLL 46', "R' U' R' F R F' U R"],
      ['OLL 47', "R' U' R' F R F' R' F R F' U R"],
      ['OLL 48', "F R U R' U' R U R' U' F'"],
      ['OLL 49', "r U' r2 U r2 U r2 U' r"],
      ['OLL 50', "r' U r2 U' r2 U' r2 U r'"],
      ['OLL 51', "F U R U' R' U R U' R' F'"],
      ['OLL 52', "R U R' U R U' B U' B' R'"],
      ['OLL 53', "l' U2 L U L' U' L U L' U l"],
      ['OLL 54', "r U2 R' U' R U R' U' R U' r'"],
      ['OLL 55', "R' F R U R U' R2 F' R2 U' R' U R U R'"],
      ['OLL 56', "r' U' r U' R' U R U' R' U R r' U r"],
      ['OLL 57', "R U R' U' M' U R U' r'"],
    ]),
  },
  pll: {
    title: 'Full PLL',
    description: 'All 21 one-look last-layer permutations.',
    algs: raw('pll', [
      ['Aa', "x R' U R' D2 R U' R' D2 R2 x'"],
      ['Ab', "x R2 D2 R U R' D2 R U' R x'"],
      ['E', "x' R U' R' D R U R' D' R U R' D R U' R' D' x"],
      ['F', "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"],
      ['Ga', "R2 U R' U R' U' R U' R2 U' D R' U R D'"],
      ['Gb', "R' U' R U D' R2 U R' U R U' R U' R2 D"],
      ['Gc', "R2 U' R U' R U R' U R2 U D' R U' R' D"],
      ['Gd', "R U R' U' D R2 U' R U' R' U R' U R2 D'"],
      ['H', "M2 U M2 U2 M2 U M2"],
      ['Ja', "R' U L' U2 R U' R' U2 R L"],
      ['Jb', "R U R' F' R U R' U' R' F R2 U' R'"],
      ['Na', "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"],
      ['Nb', "R' U R U' R' F' U' F R U R' F R' F' R U' R"],
      ['Ra', "R U' R' U' R U R D R' U' R D' R' U2 R'"],
      ['Rb', "R2 F R U R U' R' F' R U2 R' U2 R"],
      ['T', "R U R' U' R' F R2 U' R' U' R U R' F'"],
      ['Ua', "R U' R U R U R U' R' U' R2"],
      ['Ub', "R2 U R U R' U' R' U' R' U R'"],
      ['V', "R' U R' d' R' F' R2 U' R' U R' F R F"],
      ['Y', "F R U' R' U' R U R' F' R U R' U' R' F R F'"],
      ['Z', "M' U M2 U M2 U M' U2 M2"],
    ]),
  },
};

const COMPILED = new Map();
/** Parse an alg and work out the rotation (if any) that restores the centers. */
export function compileAlg(alg) {
  const key = alg.moves;
  if (COMPILED.has(key)) return { ...alg, ...COMPILED.get(key) };
  const tokens = parseMoves(alg.moves);
  const fix = orientationFix(applyMoves(solvedState(), tokens));
  const c = { tokens, fix, full: [...tokens, ...fix] };
  COMPILED.set(key, c);
  return { ...alg, ...c };
}

export const algsOf = (setId) => ALG_SETS[setId].algs.map(compileAlg);

// Rotate an alg around the vertical axis (same alg, done from another side).
const Y_MAP = { F: 'L', L: 'B', B: 'R', R: 'F', U: 'U', D: 'D' };
export function yVariant(tokens, times) {
  let t = tokens;
  for (let i = 0; i < times; i++) t = t.map((m) => (Y_MAP[m[0]] || m[0]) + m.slice(1));
  return t;
}
