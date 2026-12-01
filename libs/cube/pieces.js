// Piece tables in Kociemba facelet indices. Corner triples run clockwise
// starting from the U/D sticker; edge pairs start with the U/D sticker
// (or the F/B sticker for middle-layer edges). The first sticker of each
// piece is its reference sticker: where it sits tells both location and twist.

export const CORNERS = {
  URF: [8, 9, 20], UFL: [6, 18, 38], ULB: [0, 36, 47], UBR: [2, 45, 11],
  DFR: [29, 26, 15], DLF: [27, 44, 24], DBL: [33, 53, 42], DRB: [35, 17, 51],
};
export const EDGES = {
  UR: [5, 10], UF: [7, 19], UL: [3, 37], UB: [1, 46],
  DR: [32, 16], DF: [28, 25], DL: [30, 43], DB: [34, 52],
  FR: [23, 12], FL: [21, 41], BL: [50, 39], BR: [48, 14],
};
export const CENTERS = { U: [4], R: [13], F: [22], D: [31], L: [40], B: [49] };

export const PIECES = { ...CORNERS, ...EDGES, ...CENTERS };
export const CORNER_NAMES = Object.keys(CORNERS);
export const EDGE_NAMES = Object.keys(EDGES);

/** Facelets of a named piece. */
export const stickersOf = (name) => {
  const p = PIECES[name];
  if (!p) throw new Error('Unknown piece ' + name);
  return p;
};

/** Reference sticker id of a named piece. */
export const refOf = (name) => stickersOf(name)[0];

/** True if every sticker of the piece is at home. */
export function pieceSolved(state, name) {
  for (const f of stickersOf(name)) if (state[f] !== f) return false;
  return true;
}

export const allSolved = (state, names) => names.every((n) => pieceSolved(state, n));
export const countSolved = (state, names) => names.filter((n) => pieceSolved(state, n)).length;

/** True if the piece is in its home slot (twist/flip ignored). */
export function piecePlaced(state, name) {
  const st = stickersOf(name);
  return st.includes(state[st[0]]);
}

// Useful groups (white = D on bottom, yellow = U on top).
export const CROSS = ['DF', 'DR', 'DB', 'DL'];
export const D_CORNERS = ['DFR', 'DLF', 'DBL', 'DRB'];
export const MID_EDGES = ['FR', 'FL', 'BL', 'BR'];
export const U_EDGES = ['UF', 'UR', 'UB', 'UL'];
export const U_CORNERS = ['URF', 'UFL', 'ULB', 'UBR'];
export const F2L_PAIRS = { FR: ['DFR', 'FR'], FL: ['DLF', 'FL'], BL: ['DBL', 'BL'], BR: ['DRB', 'BR'] };
export const FIRST_LAYER = [...CROSS, ...D_CORNERS];
export const F2L = [...FIRST_LAYER, ...MID_EDGES];
export const CENTER_NAMES = ['U', 'R', 'F', 'D', 'L', 'B'];

/** All U-face stickers show the U color (yellow on top). */
export function topOriented(state) {
  for (let i = 0; i < 9; i++) if (Math.floor(state[i] / 9) !== 0) return false;
  return true;
}
/** The four U edges show U color on top. */
export const topEdgesOriented = (state) => [1, 3, 5, 7].every((i) => Math.floor(state[i] / 9) === 0);
/** The four U corners show U color on top. */
export const topCornersOriented = (state) => [0, 2, 6, 8].every((i) => Math.floor(state[i] / 9) === 0);
