import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { restoreSnapshot, markDirty } from './services/persistence.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(here, '..', 'migrations');

/* Restore the managed snapshot before opening the file, otherwise a fresh
   container would start from an empty database and silently lose every user,
   order and admin edit from the previous deployment. */
export const persistenceBoot = await restoreSnapshot(config.dbFile);

export const db = new Database(config.dbFile);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export const all = (sql, ...params) => db.prepare(sql).all(...params);
export const get = (sql, ...params) => db.prepare(sql).get(...params);
export const run = (sql, ...params) => {
  const result = db.prepare(sql).run(...params);
  markDirty();
  return result;
};

/** Run a function inside a single SQLite transaction (atomic money/stock updates). */
export function tx(fn) {
  return db.transaction(fn)();
}

export function migrate({ silent = false } = {}) {
  markDirty();
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  );`);
  const applied = new Set(all('SELECT name FROM schema_migrations').map((r) => r.name));
  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  const done = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const apply = db.transaction(() => {
      db.exec(sql);
      run('INSERT INTO schema_migrations(name) VALUES (?)', file);
    });
    apply();
    done.push(file);
  }
  if (!silent) {
    console.log(done.length ? `Applied migrations: ${done.join(', ')}` : 'Database schema up to date.');
  }
  return done;
}

export function tableExists(name) {
  return Boolean(get("SELECT name FROM sqlite_master WHERE type='table' AND name=?", name));
}

export function newId() {
  return db.prepare("SELECT lower(hex(randomblob(16))) AS id").get().id;
}
