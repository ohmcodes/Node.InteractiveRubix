// Builds the Express app without listening, so server.js, the Vite dev
// server and the tests can all use the same app.
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { config as defaults } from '../functions/config.js';
import { openDb, repo as makeRepo } from '../functions/db.js';
import { rateLimit } from '../functions/rateLimit.js';
import { solvesRouter } from './solves.js';
import { healthRouter } from './health.js';
import { cors } from '../functions/cors.js';
import { authRouter, identify } from './auth.js';
import { competeRouter, leaderboardRouter } from './compete.js';
import { itchAuth } from '../functions/auth.js';
import { ticketer } from '../functions/compete.js';

export function createApp({ config = defaults, db, serveStatic = true, fetchImpl = globalThis.fetch } = {}) {
  const app = express();
  if (config.trustProxy) app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'SAMEORIGIN',
    });
    if (serveStatic) {
      res.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob: https://img.itch.zone; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self'");
    }
    next();
  });
  // CORS first, so errors from the body parser (bad JSON, too large) still
  // reach the itch build with CORS headers and show the real message.
  app.use('/api', cors(config.corsOrigins || []));
  app.use(express.json({ limit: '20kb' }));

  const database = db || openDb(config.dbPath);
  const repo = makeRepo(database);
  const limiter = rateLimit({ perMinute: config.rateLimitPerMinute });

  const tickets = ticketer(repo.secret('tickets'));
  const itch = itchAuth({ clientId: config.itchClientId, publicUrl: config.publicUrl, fetchImpl });

  app.use('/api', identify(repo));
  app.use('/api/health', healthRouter({ db: database }));
  app.use('/api/auth', authRouter({ repo, itch, limiter }));
  app.use('/api/compete', competeRouter({ repo, tickets, limiter }));
  app.use('/api/leaderboard', leaderboardRouter({ repo }));
  app.use('/api/solves', solvesRouter({ repo, adminToken: config.adminToken, limiter }));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  if (serveStatic) {
    const dir = path.resolve('public');
    // Hashed files under /assets never change, so cache them for a year.
    // index.html must always be re-checked, or browsers keep an old build
    // (pointing at old hashed files) for as long as it's cached.
    app.use(express.static(dir, {
      index: 'index.html',
      setHeaders(res, file) {
        res.setHeader('Cache-Control', /[\\/]assets[\\/]/.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    }));
    app.get(/^(?!\/api\/).*/, (req, res, next) => {
      const index = path.join(dir, 'index.html');
      res.setHeader('Cache-Control', 'no-cache');
      fs.existsSync(index) ? res.sendFile(index) : next();
    });
  }

  // Errors: validation errors become 400 with a friendly message.
  app.use((err, req, res, next) => {
    void next;
    const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server' : err.message });
  });

  app.locals.db = database;
  return app;
}
