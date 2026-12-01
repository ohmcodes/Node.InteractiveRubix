// Community solves: list, read, submit, rate, delete (admin).
import { Router } from 'express';
import { timingSafeEqual, createHash } from 'node:crypto';
import { poster } from './compete.js';
import { validateSolve, validateAlg, validateStars, cleanClientId, cleanName, ValidationError } from '../functions/validate.js';

// Constant-time compare (hash first so lengths always match).
function tokenMatches(expected, given) {
  if (!expected || !given) return false;
  const h = (v) => createHash('sha256').update(String(v)).digest();
  return timingSafeEqual(h(expected), h(given));
}

export function solvesRouter({ repo, adminToken, limiter }) {
  const r = Router();

  r.get('/', (req, res) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
    const sort = ['top', 'new', 'short'].includes(req.query.sort) ? req.query.sort : 'top';
    const method = typeof req.query.method === 'string' ? req.query.method.slice(0, 20) : '';
    const kind = ['solve', 'alg'].includes(req.query.kind) ? req.query.kind : '';
    const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 50) : '';
    res.json(repo.listSolves({ sort, kind, method, search, limit, offset }));
  });

  r.get('/:id', (req, res) => {
    const s = repo.getSolve(Number(req.params.id));
    if (!s) return res.status(404).json({ error: 'Solve not found' });
    res.json(s);
  });

  r.post('/', limiter, (req, res) => {
    const body = req.body || {};
    // Validate everything before writing anything.
    // Signed in with itch.io: post as that account. Otherwise as the guest
    // for this browser id. Check everything before writing anything.
    if (!req.user) { cleanClientId(body.clientId); cleanName(body.displayName); }
    const solve = body.kind === 'alg' ? validateAlg(body) : validateSolve(body);
    res.status(201).json(repo.tx(() => {
      const user = poster(repo, req);
      return repo.createSolve({ ...solve, userId: user.id });
    }));
  });

  r.post('/:id/rate', limiter, (req, res) => {
    const id = Number(req.params.id);
    if (!repo.getSolve(id)) return res.status(404).json({ error: 'Solve not found' });
    const user = req.user || repo.upsertUser(cleanClientId(req.body?.clientId), '');
    res.json(repo.rate(id, user.id, validateStars(req.body?.stars)));
  });

  r.delete('/:id', (req, res) => {
    if (!tokenMatches(adminToken, req.get('x-admin-token'))) return res.status(403).json({ error: 'Admin token required' });
    if (!repo.deleteSolve(Number(req.params.id))) return res.status(404).json({ error: 'Solve not found' });
    res.status(204).end();
  });

  return r;
}

export { ValidationError };
