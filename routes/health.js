// Health check for Docker and uptime monitors.
import { Router } from 'express';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export function healthRouter({ db }) {
  const r = Router();
  r.get('/', (req, res) => {
    let dbOk = true;
    try { db.prepare('SELECT 1').get(); } catch { dbOk = false; }
    res.status(dbOk ? 200 : 503).json({ ok: dbOk, version, uptime: Math.round(process.uptime()) });
  });
  return r;
}
