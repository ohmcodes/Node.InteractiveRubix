// Core 3x3 cube model shared by the browser, the web worker and the server.
// State: Uint8Array(54) where state[position] = stickerId. Positions and sticker
// ids both use Kociemba facelet order U1..U9 R1..R9 F1..F9 D1..D9 L1..L9 B1..B9.
// A sticker's home face is Math.floor(id / 9). Moves are permutations generated
// once from 3D geometry, so faces, wide turns, slices and rotations all share
// one code path (see docs/DEV_GUIDE.md "Cube model").

export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
export const AXES = ['x', 'y', 'z'];
export const CENTER_POSITIONS = [4, 13, 22, 31, 40, 49];

// Grid position (x right, y up, z front) of facelet k (0..8) on a face.
function faceletPos(face, k) {
  const r = Math.floor(k / 3), c = k % 3;
  switch (face) {
    case 'U': return [c - 1, 1, r - 1];
    case 'R': return [1, 1 - r, 1 - c];
    case 'F': return [c - 1, 1 - r, 1];
    case 'D': return [c - 1, -1, 1 - r];
    case 'L': return [-1, 1 - r, c - 1];
    case 'B': return [1 - c, 1 - r, -1];
  }
  throw new Error('bad face ' + face);
}

export const FACE_NORMALS = {
  U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1],
};

/** @type {{index:number, face:string, pos:number[], normal:number[]}[]} */
export const FACELETS = [];
const keyOf = (p, n) => p.join(',') + '|' + n.join(',');
const FACELET_BY_KEY = new Map();
FACES.forEach((face, f) => {
  for (let k = 0; k < 9; k++) {
    const index = f * 9 + k;
    const pos = faceletPos(face, k);
    const normal = FACE_NORMALS[face];
    FACELETS.push({ index, face, pos, normal });
    FACELET_BY_KEY.set(keyOf(pos, normal), index);
  }
});

export function faceletAt(pos, normal) {
  return FACELET_BY_KEY.get(keyOf(pos, normal));
}

// +90 degree right-hand rotation about an axis, applied q times.
export function rotateVec(v, axis, q) {
  let [x, y, z] = v;
  for (let i = 0; i < ((q % 4) + 4) % 4; i++) {
    if (axis === 'x') [x, y, z] = [x, -z, y];
    else if (axis === 'y') [x, y, z] = [z, y, -x];
    else [x, y, z] = [-y, x, z];
  }
  return [x + 0, y + 0, z + 0]; // +0 turns -0 into 0 for stable keys
}

// Base moves: axis, layers (coordinate values on that axis) and q in +90deg units.
const ALL = [-1, 0, 1];
export const BASE_MOVES = {
  R: { axis: 'x', layers: [1], q: 3 },
  L: { axis: 'x', layers: [-1], q: 1 },
  U: { axis: 'y', layers: [1], q: 3 },
  D: { axis: 'y', layers: [-1], q: 1 },
  F: { axis: 'z', layers: [1], q: 3 },
  B: { axis: 'z', layers: [-1], q: 1 },
  M: { axis: 'x', layers: [0], q: 1 },
  E: { axis: 'y', layers: [0], q: 1 },
  S: { axis: 'z', layers: [0], q: 3 },
  x: { axis: 'x', layers: ALL, q: 3 },
  y: { axis: 'y', layers: ALL, q: 3 },
  z: { axis: 'z', layers: ALL, q: 3 },
  Rw: { axis: 'x', layers: [0, 1], q: 3 },
  Lw: { axis: 'x', layers: [-1, 0], q: 1 },
  Uw: { axis: 'y', layers: [0, 1], q: 3 },
  Dw: { axis: 'y', layers: [-1, 0], q: 1 },
  Fw: { axis: 'z', layers: [0, 1], q: 3 },
  Bw: { axis: 'z', layers: [-1, 0], q: 1 },
};
BASE_MOVES.r = BASE_MOVES.Rw; BASE_MOVES.l = BASE_MOVES.Lw; BASE_MOVES.u = BASE_MOVES.Uw;
BASE_MOVES.d = BASE_MOVES.Dw; BASE_MOVES.f = BASE_MOVES.Fw; BASE_MOVES.b = BASE_MOVES.Bw;

export const SUFFIX_TURNS = { '': 1, '2': 2, "'": 3 };

const MOVE_CACHE = new Map();

/**
 * Compiled move: dest[i] = where the sticker at position i goes.
 * @returns {{name:string, base:string, turns:number, axis:string, layers:number[], q:number, dest:Uint8Array}}
 */
export function getMove(name) {
  let m = MOVE_CACHE.get(name);
  if (m) return m;
  const match = /^([A-Za-z]w?)(2|'|)$/.exec(name);
  if (!match || !BASE_MOVES[match[1]]) throw new Error(`Unknown move "${name}"`);
  const base = match[1];
  const turns = SUFFIX_TURNS[match[2]];
  const def = BASE_MOVES[base];
  const q = (def.q * turns) % 4;
  const dest = new Uint8Array(54);
  for (const f of FACELETS) {
    if (def.layers.includes(f.pos[AXES.indexOf(def.axis)])) {
      dest[f.index] = faceletAt(rotateVec(f.pos, def.axis, q), rotateVec(f.normal, def.axis, q));
    } else dest[f.index] = f.index;
  }
  m = { name, base, turns, axis: def.axis, layers: def.layers, q, dest };
  MOVE_CACHE.set(name, m);
  return m;
}

export function solvedState() {
  const s = new Uint8Array(54);
  for (let i = 0; i < 54; i++) s[i] = i;
  return s;
}

/** Apply one move, returning a new state. */
export function applyMove(state, name) {
  const { dest } = getMove(name);
  const out = new Uint8Array(54);
  for (let i = 0; i < 54; i++) out[dest[i]] = state[i];
  return out;
}

/** Apply a list of move tokens (already parsed). */
export function applyMoves(state, moves) {
  let s = state;
  for (const m of moves) s = applyMove(s, m);
  return s;
}

export const homeFace = (stickerId) => Math.floor(stickerId / 9);

/** Face letters (by home face of the sticker) for each position. */
export function stateColors(state) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[i] = FACES[homeFace(state[i])];
  return out;
}

/** Solved in any orientation: every face shows one color. */
export function isSolved(state) {
  for (let f = 0; f < 6; f++) {
    const c = homeFace(state[f * 9]);
    for (let k = 1; k < 9; k++) if (homeFace(state[f * 9 + k]) !== c) return false;
  }
  return true;
}

/** Exactly the solved state (centers home too). */
export function isHome(state) {
  for (let i = 0; i < 54; i++) if (state[i] !== i) return false;
  return true;
}

export function statesEqual(a, b) {
  for (let i = 0; i < 54; i++) if (a[i] !== b[i]) return false;
  return true;
}

// The 24 whole-cube orientations as rotation sequences.
export const ORIENTATIONS = [];
for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) {
  for (const b of ['', 'y', 'y2', "y'"]) {
    ORIENTATIONS.push([a, b].filter(Boolean));
  }
}

/** Rotation tokens that bring the centers home (white down, green front). */
export function orientationFix(state) {
  for (const rot of ORIENTATIONS) {
    const s = applyMoves(state, rot);
    if (CENTER_POSITIONS.every((p) => s[p] === p)) return rot;
  }
  throw new Error('Centers are in an impossible arrangement');
}

/** Facelet string for cubejs (face letters relative to current centers). */
export function faceletString(state) {
  const map = {};
  CENTER_POSITIONS.forEach((p, f) => { map[homeFace(state[p])] = FACES[f]; });
  let s = '';
  for (let i = 0; i < 54; i++) s += map[homeFace(state[i])];
  return s;
}
