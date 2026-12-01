// Upgrading a database made by an older version must keep its posts.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDb, repo, MIGRATIONS } from '../functions/db.js';

test('a version 1 database upgrades and keeps its solves', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rubix-db-'));
  const file = path.join(dir, 'old.db');
  try {
    // Build a database exactly as version 0.2 left it (only migration 1).
    const old = new DatabaseSync(file);
    old.exec('CREATE TABLE schema_version (version INTEGER NOT NULL); INSERT INTO schema_version VALUES (1);');
    old.exec(MIGRATIONS[0]);
    old.exec("INSERT INTO users (client_id, display_name) VALUES ('client-old-0001', 'Old')");
    old.exec("INSERT INTO solves (user_id, method, scramble, solution, move_count) VALUES (1, 'cfop', 'R U', 'U'' R''', 2)");
    old.close();

    const db = openDb(file);
    assert.equal(db.prepare('SELECT version FROM schema_version').get().version, MIGRATIONS.length);
    const { items } = repo(db).listSolves({ sort: 'new' });
    assert.equal(items.length, 1);
    assert.equal(items[0].kind, 'solve');
    assert.equal(items[0].title, '');
    assert.equal(items[0].segments, null);
    assert.equal(items[0].solution, "U' R'");
    db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
