import { get, all } from '../db.js';
import { HttpError } from '../security.js';

/** JSON response envelope shared by every endpoint: { ok, ...data } or { error, ...extra }. */
export function ok(res, data = {}, status = 200) {
  return res.status(status).json({ ok: true, ...data });
}

export function fail(status, code, extra = {}) {
  throw new HttpError(status, code, extra);
}

export function pageParams(req, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(req.query.limit, 10) || defaultLimit));
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  return { limit, page, offset: (page - 1) * limit };
}

export function paged(res, rows, total, { page, limit }) {
  return ok(res, { items: rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
}

/* ------------------------------------------------------------------- money */
/** All money is stored as integer minor units (poisha). */
export function toMinor(value) {
  const n = Number(String(value ?? '').replace(/[^0-9.\-]/g, ''));
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function fromMinor(minor) {
  return Math.round(Number(minor) || 0) / 100;
}

export function money(minor) {
  return fromMinor(minor);
}

export function formatMoney(minor, currency = 'BDT') {
  const amount = fromMinor(minor).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${currency === 'BDT' ? '৳' : currency} ${amount}`;
}

/* ---------------------------------------------------------------- settings */
export function setting(key, fallback = {}) {
  const row = get('SELECT setting_value FROM site_settings WHERE setting_key=?', key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.setting_value);
  } catch {
    return fallback;
  }
}

export function publicSettings() {
  const out = {};
  for (const row of all('SELECT setting_key, setting_value FROM site_settings WHERE is_public=1')) {
    try {
      out[row.setting_key] = JSON.parse(row.setting_value);
    } catch {
      out[row.setting_key] = null;
    }
  }
  /* The console edits the `site` section while the public pages read the flat
     `brand`/`contact`/`social`/`seo` keys, so keep them in sync: a save in the
     Admin Panel is visible on the website without any code change. */
  if (out.site && typeof out.site === 'object') {
    for (const field of ['brand', 'contact', 'social', 'seo']) {
      const entry = out.site[field];
      if (entry && typeof entry === 'object') out[field] = { ...(out[field] || {}), ...entry };
    }
  }
  return out;
}

export function moduleEnabled(moduleKey) {
  const row = get('SELECT enabled FROM feature_flags WHERE module_key=?', moduleKey);
  if (!row) return false;
  return Boolean(row.enabled);
}

/** Blocks a whole module's public API when the Admin switched it off. */
export function requireModule(moduleKey) {
  return (req, res, next) => {
    if (!moduleEnabled(moduleKey)) return res.status(404).json({ error: 'module_disabled', module: moduleKey });
    next();
  };
}

/* ----------------------------------------------------------------- helpers */
export function parseJsonField(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    user_code: user.user_code,
    phone: user.phone,
    full_name: user.full_name,
    email: user.email,
    country: user.country,
    language: user.language,
    avatar_url: user.avatar_url,
    is_admin: Boolean(user.is_admin),
    admin_role: user.admin_role,
    status: user.status,
    created_at: user.created_at,
  };
}

export function userRoles(userId) {
  return all(
    `SELECT r.role_key, r.name_en, r.name_bn, ur.status, ur.created_at
       FROM user_roles ur JOIN roles r ON r.role_key = ur.role_key
      WHERE ur.user_id=? ORDER BY r.role_key`,
    userId
  );
}

export function hasRole(userId, roleKey) {
  const row = get(
    "SELECT 1 AS ok FROM user_roles WHERE user_id=? AND role_key=? AND status='approved'",
    userId,
    roleKey
  );
  return Boolean(row);
}

export function orderNumber(prefix = 'SKP') {
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = Math.floor(Math.random() * 900000 + 100000);
  return `${prefix}-${stamp}-${rand}`;
}

export function slugify(value, fallback = 'item') {
  const slug = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return slug || fallback;
}

export function asyncJson(handler) {
  return (req, res, next) => {
    try {
      const out = handler(req, res, next);
      if (out && typeof out.catch === 'function') out.catch(next);
    } catch (error) {
      next(error);
    }
  };
}
