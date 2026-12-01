// Move helpers shared by the media scripts.

/** Inverse of a move string: "R U2 F'" -> "F U2 R'". */
export const inverse = (s) => String(s).trim().split(/\s+/).filter(Boolean).reverse()
  .map((t) => (t.endsWith("'") ? t.slice(0, -1) : t.endsWith('2') ? t : t + "'")).join(' ');

/**
 * Hotkeys for one move token, as the app reads them:
 * "R" -> r, "R'" -> Shift+R, "R2" -> "2" then r. Works for faces, M E S and x y z.
 */
export function keysFor(tok) {
  const m = /^([UDLRFBMESxyz])(2|')?$/.exec(tok);
  if (!m) throw new Error('No hotkey for move ' + tok);
  const k = m[1].toLowerCase();
  if (m[2] === "'") return ['Shift+' + k.toUpperCase()];
  if (m[2] === '2') return ['2', k];
  return [k];
}
