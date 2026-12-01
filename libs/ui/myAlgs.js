// "My algorithms": move sequences the user named themselves, kept in this browser.
import { load, save } from './storage.js';
import { parseMoves, formatMoves } from '../cube/notation.js';
import { solvedState, applyMoves, isSolved } from '../cube/cube.js';

const KEY = 'myAlgs';
const MAX = 200;

export function listMyAlgs() {
  const v = load(KEY, []);
  return Array.isArray(v) ? v.filter((a) => a && typeof a.name === 'string' && typeof a.moves === 'string') : [];
}

/**
 * Check a name and moves; returns the cleaned entry or throws a friendly Error.
 * @param {{name:string, moves:string, note?:string, category?:string}} a
 */
export function checkMyAlg(a) {
  const name = String(a.name || '').trim().slice(0, 60);
  if (!name) throw new Error('Give your algorithm a name');
  const tokens = parseMoves(a.moves || ''); // throws a readable error for bad moves
  if (!tokens.length) throw new Error('Type the moves');
  if (tokens.length > 80) throw new Error('Up to 80 moves');
  if (isSolved(applyMoves(solvedState(), tokens))) throw new Error('Those moves don\'t change the cube');
  return { name, moves: formatMoves(tokens), note: String(a.note || '').trim().slice(0, 200), category: a.category || 'other' };
}

/** Add, or replace the one with the same id. Returns the saved entry. */
export function saveMyAlg(entry, id = null) {
  const clean = checkMyAlg(entry);
  const all = listMyAlgs();
  const i = id ? all.findIndex((a) => a.id === id) : -1;
  const saved = { ...clean, id: id || `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now() };
  if (i >= 0) all[i] = saved;
  else {
    if (all.length >= MAX) throw new Error(`Up to ${MAX} algorithms`);
    all.unshift(saved);
  }
  save(KEY, all);
  return saved;
}

export function deleteMyAlg(id) { save(KEY, listMyAlgs().filter((a) => a.id !== id)); }
