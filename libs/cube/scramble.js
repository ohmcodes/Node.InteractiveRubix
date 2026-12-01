// Random-move scrambles (WCA style: no two turns of the same face or axis pair in a row).
const FACES = ['U', 'D', 'R', 'L', 'F', 'B'];
const AXIS = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
const SUFFIX = ['', "'", '2'];

/** @param {number} [length] @param {() => number} [rand] */
export function randomScramble(length = 22, rand = Math.random) {
  const out = [];
  let last = null, prevAxisFaces = [];
  while (out.length < length) {
    const f = FACES[Math.floor(rand() * 6)];
    if (f === last) continue;
    if (last && AXIS[f] === AXIS[last] && prevAxisFaces.includes(f)) continue;
    prevAxisFaces = last && AXIS[f] === AXIS[last] ? [...prevAxisFaces, f] : [f];
    last = f;
    out.push(f + SUFFIX[Math.floor(rand() * 3)]);
  }
  return out;
}

/** Small deterministic PRNG for tests. */
export function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
