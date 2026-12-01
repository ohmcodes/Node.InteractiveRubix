// Ranked play: get a ranked scramble (ticket), post a time, read the leaderboard.
import { Router } from 'express';
import { MODES } from '../functions/compete.js';
import { cleanClientId, cleanName, ValidationError } from '../functions/validate.js';

/** The poster: the signed-in itch user, or the guest for this browser id. */
export function poster(repo, req) {
  if (req.user) return req.user;
  return repo.upsertUser(cleanClientId(req.body?.clientId), cleanName(req.body?.displayName));
}

export function competeRouter({ repo, tickets, limiter }) {
  const r = Router();

  r.get('/ticket', (req, res) => {
    res.json(tickets.issue(String(req.query.mode || ''), String(req.query.variant || '')));
  });

  r.post('/times', limiter, (req, res) => {
    const t = tickets.check(req.body || {});
    const out = repo.tx(() => {
      if (!repo.useTicket(t.ticketHash)) throw new ValidationError('This scramble was already ranked. Get a new one');
      const user = poster(repo, req);
      repo.addTime({ userId: user.id, ...t });
      const board = repo.leaderboard({ mode: t.mode, variant: t.variant, userId: user.id, limit: 1 });
      return { ms: t.ms, moveCount: t.moveCount, mode: t.mode, variant: t.variant, best: board.me, total: board.total };
    });
    res.status(201).json(out);
  });

  return r;
}

export function leaderboardRouter({ repo }) {
  const r = Router();
  r.get('/', (req, res) => {
    const mode = MODES.includes(req.query.mode) ? req.query.mode : 'speed';
    const variant = typeof req.query.variant === 'string' ? req.query.variant.slice(0, 20) : '';
    const period = ['all', 'week', 'day'].includes(req.query.period) ? req.query.period : 'all';
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    // "me": the signed-in user, or the guest for the browser id in ?clientId=
    let userId = req.user?.id ?? null;
    if (!userId && typeof req.query.clientId === 'string') {
      try { userId = repo.findUserId(cleanClientId(req.query.clientId)); } catch { /* no id: no "me" row */ }
    }
    res.json(repo.leaderboard({ mode, variant: mode === 'speed' ? '' : variant, period, limit, userId }));
  });
  return r;
}
