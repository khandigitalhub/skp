import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

/**
 * Durable storage for the SQLite database.
 *
 * AppJet's Free plan has no persistent disk, so a container restart would
 * otherwise throw away users, orders, admin accounts and admin content. When
 * Supabase is connected (Settings → Supabase, or SUPABASE_URL +
 * SUPABASE_SERVICE_ROLE_KEY env vars) the database file is mirrored to a
 * managed Postgres table: it is restored on boot and re-uploaded whenever data
 * changes. Without those variables the app keeps running on local SQLite and
 * says so explicitly instead of pretending the data is durable.
 *
 * The snapshot table is created once with the SQL in docs/SUPABASE_SETUP_BN.md:
 *   skp_snapshots(id, created_at, bytes, payload)
 * RLS is enabled with no policies, so only the server-side service role key can
 * read or write it.
 */

const TABLE = process.env.SUPABASE_SNAPSHOT_TABLE || 'skp_snapshots';
const STATE = {
  mode: 'local',
  ready: false,
  last_saved_at: null,
  last_error: null,
  restored: false,
  dirty: false,
  saving: false,
  timer: null,
};

export function persistenceStatus() {
  return {
    mode: STATE.mode,
    durable: STATE.mode === 'supabase',
    restored_on_boot: STATE.restored,
    last_saved_at: STATE.last_saved_at,
    last_error: STATE.last_error,
    note:
      STATE.mode === 'supabase'
        ? 'Data is mirrored to Supabase and survives restarts.'
        : 'No managed database connected: data lives on the container filesystem and is lost on redeploy. Connect Supabase to make it durable.',
  };
}

function supabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    '';
  if (!url || !key) return null;
  if (!/^https?:\/\//.test(url)) return null;
  return { url, key };
}

function headers(cfg, extra = {}) {
  return {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
    Accept: 'application/json',
    ...extra,
  };
}

/** Fetch the newest snapshot row (payload is base64 of the SQLite file). */
async function fetchLatest(cfg) {
  const url = `${cfg.url}/rest/v1/${TABLE}?select=id,created_at,bytes,payload&order=created_at.desc&limit=1`;
  const res = await fetch(url, { headers: headers(cfg) });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`snapshot read failed (${res.status}) ${body.slice(0, 200)}`);
  }
  const rows = await res.json();
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

/**
 * Called before the database is opened. Restores the newest remote snapshot
 * when the local file is missing or clearly unusable, then reports whether the
 * managed database is available.
 */
export async function restoreSnapshot(dbFile) {
  const cfg = supabaseConfig();
  if (!cfg) {
    STATE.mode = 'local';
    STATE.ready = true;
    return { restored: false, mode: 'local' };
  }
  STATE.mode = 'supabase';
  try {
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });
    const localExists = fs.existsSync(dbFile) && fs.statSync(dbFile).size > 0;
    const row = await fetchLatest(cfg);
    if (!row || !row.payload) {
      STATE.ready = true;
      STATE.restored = false;
      return { restored: false, mode: 'supabase', reason: 'no_snapshot' };
    }
    // A fresh container has no local database; an existing local file means a
    // running instance already restored/created it, so it wins.
    if (localExists) {
      STATE.ready = true;
      STATE.restored = false;
      return { restored: false, mode: 'supabase', reason: 'local_present' };
    }
    const buffer = Buffer.from(row.payload, 'base64');
    if (buffer.length < 1024) throw new Error('snapshot payload too small to be a database');
    fs.writeFileSync(dbFile, buffer);
    STATE.restored = true;
    STATE.ready = true;
    console.log(`[skp] restored database snapshot from Supabase (${buffer.length} bytes, saved ${row.created_at})`);
    return { restored: true, mode: 'supabase', bytes: buffer.length, saved_at: row.created_at };
  } catch (error) {
    STATE.last_error = error.message;
    STATE.ready = true;
    console.error('[skp] Supabase restore failed — continuing with the local database:', error.message);
    return { restored: false, mode: 'supabase', error: error.message };
  }
}

export function markDirty() {
  if (STATE.mode !== 'supabase') return;
  STATE.dirty = true;
}

/** Upload the current database file to Supabase (base64 row). */
export async function flushSnapshot({ force = false } = {}) {
  const cfg = supabaseConfig();
  if (!cfg) return { saved: false, reason: 'not_configured' };
  if (STATE.saving) return { saved: false, reason: 'busy' };
  if (!STATE.dirty && !force) return { saved: false, reason: 'clean' };
  if (!fs.existsSync(config.dbFile)) return { saved: false, reason: 'missing_db' };
  STATE.saving = true;
  try {
    // Truncating the WAL keeps the copied file self-contained.
    try {
      const { db } = await import('../db.js');
      db.pragma('wal_checkpoint(TRUNCATE)');
    } catch {
      /* the database may not be open yet; the file is still readable */
    }
    const buffer = fs.readFileSync(config.dbFile);
    const res = await fetch(`${cfg.url}/rest/v1/${TABLE}`, {
      method: 'POST',
      headers: headers(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({ bytes: buffer.length, payload: buffer.toString('base64') }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`snapshot write failed (${res.status}) ${body.slice(0, 200)}`);
    }
    STATE.dirty = false;
    STATE.last_saved_at = new Date().toISOString();
    STATE.last_error = null;
    await prune(cfg);
    return { saved: true, bytes: buffer.length };
  } catch (error) {
    STATE.last_error = error.message;
    console.error('[skp] Supabase snapshot save failed:', error.message);
    return { saved: false, error: error.message };
  } finally {
    STATE.saving = false;
  }
}

/** Keep the snapshot table small: only the newest few rows are useful. */
async function prune(cfg) {
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/${TABLE}?select=id&order=created_at.desc&offset=5`,
      { headers: headers(cfg) }
    );
    if (!res.ok) return;
    const rows = await res.json();
    const ids = (Array.isArray(rows) ? rows : []).map((row) => row.id).filter(Boolean);
    if (!ids.length) return;
    await fetch(`${cfg.url}/rest/v1/${TABLE}?id=in.(${ids.join(',')})`, {
      method: 'DELETE',
      headers: headers(cfg),
    });
  } catch {
    /* pruning is housekeeping only */
  }
}

/** Start the debounced writer. Safe to call once during boot. */
export function startPersistence({ intervalMs = 20000 } = {}) {
  if (STATE.timer) return STATE;
  if (STATE.mode !== 'supabase') return STATE;
  STATE.timer = setInterval(() => {
    flushSnapshot().catch(() => {});
  }, intervalMs);
  STATE.timer.unref?.();
  return STATE;
}

/** Await a final save (called on SIGTERM/SIGINT). */
export async function stopPersistence() {
  if (STATE.timer) clearInterval(STATE.timer);
  STATE.timer = null;
  await flushSnapshot({ force: true });
}
