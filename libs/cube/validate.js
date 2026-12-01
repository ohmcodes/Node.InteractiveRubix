// Turn a painted cube (54 face letters, "X" for unknown) into a sticker-id
// state, explaining in plain words what is wrong when it can't be a real cube.
import { FACES, CENTER_POSITIONS, ORIENTATIONS, solvedState, applyMoves, applyMove, getMove } from './cube.js';
import { CORNERS, EDGES } from './pieces.js';
import { invertMoves } from './notation.js';

const COLOR_WORDS = { U: 'yellow', R: 'orange', F: 'green', D: 'white', L: 'red', B: 'blue', X: 'unpainted' };
const word = (c) => COLOR_WORDS[c] || c;

/**
 * @param {string[]} colors 54 face letters (home face of each sticker color)
 * @returns {{ok:true, state:Uint8Array} | {ok:false, errors:string[]}}
 */
export function stateFromColors(colors) {
  const errors = [];
  if (!Array.isArray(colors) || colors.length !== 54) return { ok: false, errors: ['Need 54 stickers'] };
  const unknown = colors.filter((c) => !FACES.includes(c)).length;
  if (unknown) errors.push(`${unknown} sticker${unknown > 1 ? 's are' : ' is'} not painted yet`);
  for (const f of FACES) {
    const n = colors.filter((c) => c === f).length;
    if (n !== 9 && !unknown) errors.push(`There are ${n} ${word(f)} stickers (need 9)`);
  }
  if (errors.length) return { ok: false, errors };

  // 1. Find the whole-cube rotation from the centers.
  let rot = null;
  for (const r of ORIENTATIONS) {
    const s = applyMoves(solvedState(), r);
    if (CENTER_POSITIONS.every((p) => colors[p] === FACES[Math.floor(s[p] / 9)])) { rot = r; break; }
  }
  if (!rot) return { ok: false, errors: ['The center colors are in an arrangement no real cube has (check the six centers)'] };

  // 2. Undo that rotation so centers are home: move each color with its facelet.
  let c = colors.slice();
  for (const tok of invertMoves(rot)) {
    const { dest } = getMove(tok);
    const out = new Array(54);
    for (let i = 0; i < 54; i++) out[dest[i]] = c[i];
    c = out;
  }

  // 3. Identify every corner and edge.
  const state = solvedState();
  const usedC = new Set(), usedE = new Set();
  const cornerList = Object.entries(CORNERS);
  const edgeList = Object.entries(EDGES);
  let twist = 0, flip = 0;
  const cperm = [], eperm = [];
  for (const [, pos] of cornerList) {
    const got = pos.map((p) => c[p]);
    let found = false;
    for (let j = 0; j < 8 && !found; j++) {
      const home = cornerList[j][1];
      for (let t = 0; t < 3; t++) {
        if ([0, 1, 2].every((k) => FACES[Math.floor(home[(k + t) % 3] / 9)] === got[k])) {
          [0, 1, 2].forEach((k) => { state[pos[k]] = home[(k + t) % 3]; });
          if (usedC.has(j)) errors.push(`The ${got.map(word).join('-')} corner appears twice`);
          usedC.add(j); cperm.push(j); twist += t; found = true; break;
        }
      }
    }
    if (!found) errors.push(`No real corner has the colors ${got.map(word).join('-')} in that order`);
  }
  for (const [, pos] of edgeList) {
    const got = pos.map((p) => c[p]);
    let found = false;
    for (let j = 0; j < 12 && !found; j++) {
      const home = edgeList[j][1];
      for (let t = 0; t < 2; t++) {
        if ([0, 1].every((k) => FACES[Math.floor(home[(k + t) % 2] / 9)] === got[k])) {
          [0, 1].forEach((k) => { state[pos[k]] = home[(k + t) % 2]; });
          if (usedE.has(j)) errors.push(`The ${got.map(word).join('-')} edge appears twice`);
          usedE.add(j); eperm.push(j); flip += t; found = true; break;
        }
      }
    }
    if (!found) errors.push(`No real edge has the colors ${got.map(word).join('-')}`);
  }
  if (errors.length) return { ok: false, errors };
  if (twist % 3) errors.push('One corner is twisted in place. Twist a corner (it was probably reassembled wrong)');
  if (flip % 2) errors.push('One edge is flipped in place. Flip an edge (it was probably reassembled wrong)');
  if (parity(cperm) !== parity(eperm)) errors.push('Two pieces are swapped. This cube can\'t be solved without taking it apart');
  if (errors.length) return { ok: false, errors };

  // 4. Re-apply the rotation so the state matches how the user holds the cube.
  let s = state;
  for (const tok of rot) s = applyMove(s, tok);
  return { ok: true, state: s };
}

function parity(perm) {
  let p = 0;
  for (let i = 0; i < perm.length; i++) for (let j = i + 1; j < perm.length; j++) if (perm[i] > perm[j]) p ^= 1;
  return p;
}
