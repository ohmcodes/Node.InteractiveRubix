// SQLite via the built-in node:sqlite module (no native build step).
// The users table exists from day one so real accounts can be added later
// by filling password_hash and adding auth routes, without migrating data.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { newSessionToken, hashToken } from './auth.js';
import path from 'node:path';

export const MIGRATIONS = [
  `CREATE TABLE users (
     id INTEGER PRIMARY KEY,
     client_id TEXT NOT NULL UNIQUE,
     display_name TEXT NOT NULL,
     password_hash TEXT,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE solves (
     id INTEGER PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id),
     method TEXT NOT NULL,
     scramble TEXT NOT NULL,
     solution TEXT NOT NULL,
     move_count INTEGER NOT NULL,
     notes TEXT NOT NULL DEFAULT '',
     rating_sum INTEGER NOT NULL DEFAULT 0,
     rating_count INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX solves_method ON solves(method);
   CREATE TABLE ratings (
     solve_id INTEGER NOT NULL REFERENCES solves(id) ON DELETE CASCADE,
     user_id INTEGER NOT NULL REFERENCES users(id),
     stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     PRIMARY KEY (solve_id, user_id)
   );`,
  // 2: one table for both kinds of post. kind 'solve' = scramble + solution
  // (optionally split into named segments, kept as JSON in steps); kind 'alg'
  // = one algorithm, where scramble holds the setup (the alg run backwards).
  `ALTER TABLE solves ADD COLUMN kind TEXT NOT NULL DEFAULT 'solve';
   ALTER TABLE solves ADD COLUMN title TEXT NOT NULL DEFAULT '';
   ALTER TABLE solves ADD COLUMN steps TEXT NOT NULL DEFAULT '';
   CREATE INDEX solves_kind ON solves(kind);`,
  // 3: itch.io accounts, sessions, ranked times (leaderboard).
  // itch users get client_id "itch:<id>", which a browser id can never match
  // (browser ids can't contain ":"), so guests can't pose as itch users.
  `ALTER TABLE users ADD COLUMN itch_id INTEGER;
   ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT '';
   CREATE UNIQUE INDEX users_itch ON users(itch_id) WHERE itch_id IS NOT NULL;
   CREATE TABLE sessions (
     token_hash TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE oauth_states (
     state TEXT PRIMARY KEY,
     verifier TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     session_token TEXT,
     error TEXT
   );
   CREATE TABLE times (
     id INTEGER PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id),
     mode TEXT NOT NULL,
     variant TEXT NOT NULL DEFAULT '',
     scramble TEXT NOT NULL,
     solution TEXT NOT NULL,
     ms INTEGER NOT NULL,
     move_count INTEGER NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX times_board ON times(mode, variant, ms);
   CREATE INDEX times_user ON times(user_id);
   CREATE TABLE used_tickets (hash TEXT PRIMARY KEY, at INTEGER NOT NULL);
   CREATE TABLE app_secrets (name TEXT PRIMARY KEY, value TEXT NOT NULL);`,
];

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)');
  const row = db.prepare('SELECT version FROM schema_version').get();
  let version = row ? row.version : 0;
  if (!row) db.prepare('INSERT INTO schema_version (version) VALUES (0)').run();
  while (version < MIGRATIONS.length) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[version]);
      version++;
      db.prepare('UPDATE schema_version SET version = ?').run(version);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  return db;
}

/** Data access used by the routes. */
export function repo(db) {
  const q = {
    userByClient: db.prepare('SELECT * FROM users WHERE client_id = ?'),
    insertUser: db.prepare('INSERT INTO users (client_id, display_name) VALUES (?, ?)'),
    renameUser: db.prepare('UPDATE users SET display_name = ? WHERE id = ?'),
    insertSolve: db.prepare('INSERT INTO solves (user_id, kind, title, method, scramble, solution, steps, move_count, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    getSolve: db.prepare('SELECT s.*, u.display_name FROM solves s JOIN users u ON u.id = s.user_id WHERE s.id = ?'),
    deleteSolve: db.prepare('DELETE FROM solves WHERE id = ?'),
    getRating: db.prepare('SELECT stars FROM ratings WHERE solve_id = ? AND user_id = ?'),
    insertRating: db.prepare('INSERT INTO ratings (solve_id, user_id, stars) VALUES (?, ?, ?)'),
    updateRating: db.prepare('UPDATE ratings SET stars = ? WHERE solve_id = ? AND user_id = ?'),
    bumpRating: db.prepare('UPDATE solves SET rating_sum = rating_sum + ?, rating_count = rating_count + ? WHERE id = ?'),
    userById: db.prepare('SELECT * FROM users WHERE id = ?'),
    userByItch: db.prepare('SELECT * FROM users WHERE itch_id = ?'),
    insertItchUser: db.prepare("INSERT INTO users (client_id, display_name, itch_id, avatar_url) VALUES ('itch:' || ?, ?, ?, ?)"),
    updateItchUser: db.prepare('UPDATE users SET display_name = ?, avatar_url = ? WHERE id = ?'),
    insertSession: db.prepare('INSERT INTO sessions (token_hash, user_id) VALUES (?, ?)'),
    sessionUser: db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?'),
    deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
    insertState: db.prepare('INSERT INTO oauth_states (state, verifier, created_at) VALUES (?, ?, ?)'),
    getState: db.prepare('SELECT * FROM oauth_states WHERE state = ?'),
    finishState: db.prepare('UPDATE oauth_states SET session_token = ?, error = ? WHERE state = ?'),
    deleteState: db.prepare('DELETE FROM oauth_states WHERE state = ?'),
    pruneStates: db.prepare('DELETE FROM oauth_states WHERE created_at < ?'),
    useTicket: db.prepare('INSERT OR IGNORE INTO used_tickets (hash, at) VALUES (?, ?)'),
    pruneTickets: db.prepare('DELETE FROM used_tickets WHERE at < ?'),
    insertTime: db.prepare('INSERT INTO times (user_id, mode, variant, scramble, solution, ms, move_count) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    getSecret: db.prepare('SELECT value FROM app_secrets WHERE name = ?'),
    setSecret: db.prepare('INSERT OR IGNORE INTO app_secrets (name, value) VALUES (?, ?)'),
  };
  const tx = (fn) => {
    db.exec('BEGIN');
    try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  };

  return {
    tx,
    /** Find or create the name-only user for a browser id; keeps the name current. */
    upsertUser(clientId, displayName) {
      const u = q.userByClient.get(clientId);
      if (u) {
        if (displayName && u.display_name !== displayName) q.renameUser.run(displayName, u.id);
        return { id: u.id, displayName: displayName || u.display_name };
      }
      const r = q.insertUser.run(clientId, displayName || 'Anonymous');
      return { id: Number(r.lastInsertRowid), displayName: displayName || 'Anonymous' };
    },
    createSolve({ userId, kind = 'solve', title = '', method, scramble, solution, segments = null, moveCount, notes }) {
      const r = q.insertSolve.run(userId, kind, title, method, scramble, solution, segments ? JSON.stringify(segments) : '', moveCount, notes);
      return this.getSolve(Number(r.lastInsertRowid));
    },
    getSolve(id) { const r = q.getSolve.get(id); return r ? toSolve(r) : null; },
    deleteSolve(id) { return q.deleteSolve.run(id).changes > 0; },
    listSolves({ sort = 'top', kind = '', method = '', search = '', limit = 50, offset = 0 }) {
      const where = [], params = [];
      if (kind) { where.push('s.kind = ?'); params.push(kind); }
      if (method) { where.push('s.method = ?'); params.push(method); }
      if (search) {
        const like = `%${search.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
        where.push("(u.display_name LIKE ? ESCAPE '\\' OR s.notes LIKE ? ESCAPE '\\' OR s.title LIKE ? ESCAPE '\\')");
        params.push(like, like, like);
      }
      const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
      // "top" uses a Bayesian average so a single 5-star vote can't beat many 4.8s.
      const order = {
        top: '(s.rating_sum + 9.0) / (s.rating_count + 3) DESC, s.rating_count DESC, s.id DESC',
        new: 's.id DESC',
        short: 's.move_count ASC, s.id DESC',
      }[sort] || 's.id DESC';
      const from = 'FROM solves s JOIN users u ON u.id = s.user_id';
      const total = db.prepare(`SELECT COUNT(*) AS n ${from} ${w}`).get(...params).n;
      const rows = db.prepare(`SELECT s.*, u.display_name ${from} ${w} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...params, limit, offset);
      return { items: rows.map(toSolve), total };
    },
    findUserId(clientId) { return q.userByClient.get(clientId)?.id ?? null; },
    userById(id) { const u = q.userById.get(id); return u ? toUser(u) : null; },

    /** A secret kept in the database (made once), e.g. for signing tickets. */
    secret(name) {
      q.setSecret.run(name, randomBytes(32).toString('hex'));
      return q.getSecret.get(name).value;
    },

    // ---- itch.io accounts and sessions
    upsertItchUser({ id, displayName, avatar }) {
      const u = q.userByItch.get(id);
      if (u) { q.updateItchUser.run(displayName, avatar, u.id); return this.userById(u.id); }
      const r = q.insertItchUser.run(String(id), displayName, id, avatar);
      return this.userById(Number(r.lastInsertRowid));
    },
    createSession(userId) { const t = newSessionToken(); q.insertSession.run(hashToken(t), userId); return t; },
    userBySession(token) { if (!token) return null; const u = q.sessionUser.get(hashToken(token)); return u ? toUser(u) : null; },
    deleteSession(token) { q.deleteSession.run(hashToken(token)); },
    saveOauthState(state, verifier, now = Date.now()) { q.pruneStates.run(now - 15 * 60 * 1000); q.insertState.run(state, verifier, now); },
    getOauthState(state) { return q.getState.get(String(state || '')) || null; },
    finishOauthState(state, { token = null, error = null }) { q.finishState.run(token, error, state); },
    deleteOauthState(state) { q.deleteState.run(state); },

    // ---- ranked times
    /** Mark a ticket used; false if it was used before. */
    useTicket(hash, now = Date.now()) {
      q.pruneTickets.run(now - 3 * 60 * 60 * 1000);
      return q.useTicket.run(hash, now).changes > 0;
    },
    addTime({ userId, mode, variant, scramble, solution, ms, moveCount }) {
      const r = q.insertTime.run(userId, mode, variant, scramble, solution, ms, moveCount);
      return Number(r.lastInsertRowid);
    },
    /**
     * Best time per player, fastest first. period: 'all' | 'week' | 'day'.
     * variant '' = every variant of the mode.
     */
    leaderboard({ mode, variant = '', period = 'all', limit = 50, userId = null }) {
      const since = { day: "datetime('now', '-1 day')", week: "datetime('now', '-7 days')" }[period] || "'0000'";
      const best = `WITH best AS (
        SELECT t.*, ROW_NUMBER() OVER (PARTITION BY t.user_id ORDER BY t.ms, t.id) AS rn
        FROM times t WHERE t.mode = ? AND (? = '' OR t.variant = ?) AND t.created_at >= ${since}
      ), ranked AS (
        SELECT b.*, RANK() OVER (ORDER BY b.ms) AS rank FROM best b WHERE b.rn = 1
      )`;
      const cols = 'r.rank, r.user_id, r.ms, r.move_count, r.variant, r.created_at, u.display_name, u.itch_id, u.avatar_url';
      const rows = db.prepare(`${best} SELECT ${cols} FROM ranked r JOIN users u ON u.id = r.user_id ORDER BY r.ms, r.id LIMIT ?`).all(mode, variant, variant, limit);
      const total = db.prepare(`${best} SELECT COUNT(*) AS n FROM ranked`).get(mode, variant, variant).n;
      const meRow = userId ? db.prepare(`${best} SELECT ${cols} FROM ranked r JOIN users u ON u.id = r.user_id WHERE r.user_id = ?`).get(mode, variant, variant, userId) : null;
      return { items: rows.map(toEntry), total, me: meRow ? toEntry(meRow) : null };
    },

    /** One rating per user per solve; rating again replaces the old stars. */
    rate(solveId, userId, stars) {
      return tx(() => {
        const old = q.getRating.get(solveId, userId);
        if (old) { q.updateRating.run(stars, solveId, userId); q.bumpRating.run(stars - old.stars, 0, solveId); }
        else { q.insertRating.run(solveId, userId, stars); q.bumpRating.run(stars, 1, solveId); }
        return this.getSolve(solveId);
      });
    },
  };
}

function toUser(u) {
  return { id: u.id, displayName: u.display_name, itchId: u.itch_id ?? null, avatar: u.avatar_url || '', account: u.itch_id ? 'itch' : 'guest' };
}

function toEntry(r) {
  return {
    rank: r.rank, userId: r.user_id, name: r.display_name, account: r.itch_id ? 'itch' : 'guest', avatar: r.avatar_url || '',
    ms: r.ms, moveCount: r.move_count, variant: r.variant, at: r.created_at.replace(' ', 'T') + 'Z',
  };
}

function toSolve(r) {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    displayName: r.display_name,
    method: r.method,
    scramble: r.scramble,
    solution: r.solution,
    segments: r.steps ? JSON.parse(r.steps) : null,
    moveCount: r.move_count,
    notes: r.notes,
    ratingCount: r.rating_count,
    ratingAvg: r.rating_count ? r.rating_sum / r.rating_count : 0,
    createdAt: r.created_at.replace(' ', 'T') + 'Z',
  };
}
