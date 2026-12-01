// API client: community posts, ranked times, leaderboard, accounts.
import { clientId, load } from './storage.js';
import { API_BASE } from './env.js';

/** The itch.io session token, if signed in (see account.js). */
const sessionToken = () => load('session', null)?.token || null;

async function req(method, url, body, { timeout = 0 } = {}) {
  let res;
  const headers = {};
  if (body) headers['content-type'] = 'application/json';
  const token = sessionToken();
  if (token) headers.authorization = `Bearer ${token}`;
  const ctl = timeout ? new AbortController() : null;
  const timer = ctl && setTimeout(() => ctl.abort(), timeout);
  try {
    res = await fetch(API_BASE + url, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctl?.signal });
  } catch {
    throw new Error(API_BASE ? 'Could not reach the community server. Check your connection and try again.' : 'Could not reach the server');
  } finally { clearTimeout(timer); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || `Request failed (${res.status})`); e.status = res.status; throw e; }
  if (res.status === 202) return { ...data, pending: true };
  return data;
}

export const api = {
  listSolves: (params) => req('GET', '/api/solves?' + new URLSearchParams(params)),
  getSolve: (id) => req('GET', `/api/solves/${id}`),
  /** A solve: { scramble, solution } or { scramble, segments: [{title, moves, note}] }. */
  submitSolve: (body) => req('POST', '/api/solves', { ...body, kind: 'solve', clientId: clientId() }),
  /** One algorithm: { title, method (category), solution (the moves), notes }. */
  submitAlg: (body) => req('POST', '/api/solves', { ...body, kind: 'alg', clientId: clientId() }),
  rate: (id, stars) => req('POST', `/api/solves/${id}/rate`, { stars, clientId: clientId() }),
  health: () => req('GET', '/api/health'),

  // Ranked play
  ticket: (mode, variant = '') => req('GET', `/api/compete/ticket?${new URLSearchParams({ mode, variant })}`, null, { timeout: 4000 }),
  postTime: (body) => req('POST', '/api/compete/times', { ...body, clientId: clientId() }),
  leaderboard: (params) => req('GET', '/api/leaderboard?' + new URLSearchParams({ ...params, clientId: clientId() })),

  // Accounts
  authConfig: () => req('GET', '/api/auth/config', null, { timeout: 4000 }),
  itchStart: () => req('POST', '/api/auth/itch/start', {}),
  itchPoll: (state) => req('GET', `/api/auth/itch/poll?state=${encodeURIComponent(state)}`),
  me: () => req('GET', '/api/auth/me'),
  logout: () => req('POST', '/api/auth/logout', {}),
};
