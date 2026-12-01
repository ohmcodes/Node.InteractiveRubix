// Ranked times for the leaderboard.
//
// Why tickets: a time is only worth ranking if the scramble was fair and not
// reused. The server hands out the scramble inside a signed ticket (HMAC) that
// records when it was issued. On submit we check, without storing anything
// per ticket until then:
//   - the signature (so the scramble and mode can't be edited),
//   - the ticket is fresh and used only once,
//   - the moves really solve the scramble (or the drill case),
//   - the time is humanly possible (at least MIN_MS, and at most 25 turns per
//     second) and not longer than the real time since the ticket was issued.
// The time itself is measured by the browser, so this can't stop every cheat,
// but it stops easy ones (edited scrambles, replayed solves, impossible times).
import { createHmac, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { randomScramble } from '../libs/cube/scramble.js';
import { parseMoves, formatMoves, countMoves } from '../libs/cube/notation.js';
import { solvedState, applyMoves, isSolved } from '../libs/cube/cube.js';
import { drillCase, drillDone, DRILL_SETS } from '../libs/solver/drills.js';
import { METHOD_IDS, ValidationError } from './validate.js';

export const MODES = ['speed', 'guided', 'alg'];
export const GUIDED_METHODS = METHOD_IDS.filter((m) => m !== 'other');
export const TICKET_TTL_MS = 2 * 60 * 60 * 1000; // two hours
const MIN_MS = 400;
const MIN_MS_PER_MOVE = 40; // 25 turns per second

const b64u = (buf) => Buffer.from(buf).toString('base64url');

export function ticketer(secret, { now = () => Date.now(), rand = Math.random } = {}) {
  const sign = (body) => b64u(createHmac('sha256', secret).update(body).digest());

  /** A new ranked scramble. variant: method (guided) or set id (alg). */
  function issue(mode, variant = '') {
    if (!MODES.includes(mode)) throw new ValidationError('Unknown mode');
    let scramble, caseName = '';
    if (mode === 'alg') {
      if (!DRILL_SETS.includes(variant)) throw new ValidationError('Pick an algorithm set');
      const c = drillCase(variant, rand);
      scramble = c.setup; caseName = c.name;
    } else {
      scramble = randomScramble(22, rand);
      variant = '';
    }
    const payload = { m: mode, v: variant, s: formatMoves(scramble), t: now(), n: b64u(randomBytes(9)) };
    const body = b64u(JSON.stringify(payload));
    return { ticket: `${body}.${sign(body)}`, mode, variant, scramble: payload.s, caseName };
  }

  /** Check the signature and age; returns the payload. */
  function verify(ticket) {
    const [body, sig] = String(ticket || '').split('.');
    if (!body || !sig) throw new ValidationError('Missing ranked ticket');
    const want = Buffer.from(sign(body)), got = Buffer.from(sig);
    if (want.length !== got.length || !timingSafeEqual(want, got)) throw new ValidationError('That ranked ticket is not valid');
    let p;
    try { p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { throw new ValidationError('That ranked ticket is not valid'); }
    if (now() - p.t > TICKET_TTL_MS) throw new ValidationError('That scramble is too old to rank. Get a new one');
    return p;
  }

  /**
   * Check a timed solve. Returns the row to store.
   * @param {{ticket:string, solution:string, ms:number, method?:string}} body
   */
  function check(body) {
    const p = verify(body.ticket);
    const ms = Math.round(Number(body.ms));
    if (!Number.isFinite(ms) || ms <= 0) throw new ValidationError('Bad time');
    if (String(body.solution ?? '').length > 4000) throw new ValidationError('Solution is too long');
    let solution;
    try { solution = parseMoves(String(body.solution ?? '')); } catch (e) { throw new ValidationError('Solution: ' + e.message); }
    if (!solution.length || solution.length > 1000) throw new ValidationError('Solution must have 1 to 1000 moves');
    const end = applyMoves(applyMoves(solvedState(), parseMoves(p.s)), solution);
    const done = p.m === 'alg' ? drillDone(p.v, end) : isSolved(end);
    if (!done) throw new ValidationError('Those moves do not solve the scramble');
    const moveCount = countMoves(solution);
    if (ms < Math.max(MIN_MS, moveCount * MIN_MS_PER_MOVE)) throw new ValidationError('That time is faster than humanly possible');
    if (ms > now() - p.t + 2000) throw new ValidationError('That time is longer than the time since the scramble was given');
    let variant = p.v;
    if (p.m === 'guided') {
      variant = GUIDED_METHODS.includes(body.method) ? body.method : '';
      if (!variant) throw new ValidationError('Pick the method you followed');
    }
    return {
      mode: p.m, variant, scramble: p.s, solution: formatMoves(solution), ms, moveCount,
      ticketHash: createHash('sha256').update(String(body.ticket)).digest('hex'),
    };
  }

  return { issue, verify, check };
}
