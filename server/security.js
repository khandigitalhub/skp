import crypto from 'node:crypto';
import { config } from './config.js';
import { get, run } from './db.js';

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

/* ---------------------------------------------------------------- passwords */

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .scryptSync(String(password), salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p })
    .toString('hex');
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [scheme, N, r, p, salt, hash] = String(stored || '').split('$');
    if (scheme !== 'scrypt' || !salt || !hash) return false;
    const candidate = crypto
      .scryptSync(String(password), salt, hash.length / 2, { N: Number(N), r: Number(r), p: Number(p) })
      .toString('hex');
    const a = Buffer.from(candidate, 'hex');
    const b = Buffer.from(hash, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Returns a language-agnostic problem code, or null when the password is acceptable. */
export function passwordProblem(password) {
  const value = String(password || '');
  if (value.length < 8) return 'password_too_short';
  if (value.length > 200) return 'password_too_long';
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return 'password_needs_letter_and_digit';
  return null;
}

/* ------------------------------------------------------------------- phones */

export function normalizePhone(raw) {
  let value = String(raw || '').replace(/[\s()\-.]/g, '');
  if (value.startsWith('00')) value = `+${value.slice(2)}`;
  if (/^01[3-9]\d{8}$/.test(value)) return `+88${value}`; // Bangladesh local format
  if (/^8801[3-9]\d{8}$/.test(value)) return `+${value}`;
  if (/^\+[1-9]\d{7,14}$/.test(value)) return value;
  return null;
}

export function maskPhone(phone) {
  const value = String(phone || '');
  if (value.length < 6) return '***';
  return `${value.slice(0, 4)}****${value.slice(-3)}`;
}

/* ----------------------------------------------------------------- sessions */

export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function createSession(userId, req) {
  const id = crypto.randomBytes(32).toString('hex');
  const csrf = crypto.randomBytes(24).toString('hex');
  const expires = new Date(Date.now() + config.sessionDays * 86400000).toISOString();
  run(
    'INSERT INTO sessions(id,user_id,csrf_token,ip,user_agent,expires_at) VALUES(?,?,?,?,?,?)',
    id,
    userId,
    csrf,
    req.ip || '',
    String(req.headers['user-agent'] || '').slice(0, 250),
    expires
  );
  return { id, csrf };
}

export function setSessionCookie(res, sessionId) {
  const maxAge = config.sessionDays * 86400;
  res.setHeader(
    'Set-Cookie',
    `skp_sid=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${config.isProduction ? '; Secure' : ''}`
  );
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', 'skp_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

export function attachSession(req, res, next) {
  req.cookies = parseCookies(req);
  req.user = null;
  req.session = null;
  const sid = req.cookies.skp_sid;
  if (!sid) return next();
  const session = get('SELECT * FROM sessions WHERE id=?', sid);
  if (!session) return next();
  if (new Date(session.expires_at).getTime() < Date.now()) {
    run('DELETE FROM sessions WHERE id=?', sid);
    return next();
  }
  const user = get('SELECT * FROM users WHERE id=?', session.user_id);
  if (!user || user.status !== 'active') {
    run('DELETE FROM sessions WHERE id=?', sid);
    return next();
  }
  req.session = session;
  req.user = user;
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'auth_required' });
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'auth_required' });
  if (!req.user.is_admin) return res.status(403).json({ error: 'admin_only' });
  next();
}

const SUPER_ADMIN = 'super_admin';

export function hasPermission(user, permission) {
  if (!user || !user.is_admin) return false;
  if (!user.admin_role || user.admin_role === SUPER_ADMIN) return true;
  return Boolean(
    get('SELECT 1 AS ok FROM admin_permissions WHERE admin_role=? AND permission_key=?', user.admin_role, permission)
  );
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'auth_required' });
    if (!hasPermission(req.user, permission)) return res.status(403).json({ error: 'permission_denied', permission });
    next();
  };
}

/** Session-bound CSRF check for every state-changing authenticated request. */
export function csrfProtection(req, res, next) {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return next();
  if (!req.session) return next(); // anonymous endpoints use rate limits instead
  // Session-establishing endpoints are exempt: the caller has no session token yet.
  if (['/api/auth/login', '/api/auth/register'].includes(req.path)) return next();
  const token = req.headers['x-csrf-token'] || (req.body && req.body._csrf);
  if (!token || token !== req.session.csrf_token) {
    return res.status(403).json({ error: 'csrf_failed' });
  }
  next();
}

/* --------------------------------------------------------------- rate limit */

export function rateLimit(bucket, { limit = 30, windowSeconds = 60, keyFn } = {}) {
  return (req, res, next) => {
    const key = `${bucket}:${keyFn ? keyFn(req) : req.ip || 'unknown'}`;
    const since = new Date(Date.now() - windowSeconds * 1000).toISOString();
    const row = get('SELECT COUNT(*) AS c FROM rate_limit_events WHERE bucket=? AND created_at>=?', key, since);
    if (row.c >= limit) {
      res.setHeader('Retry-After', String(windowSeconds));
      return res.status(429).json({ error: 'rate_limited', retry_after: windowSeconds });
    }
    run('INSERT INTO rate_limit_events(bucket) VALUES(?)', key);
    if (Math.random() < 0.02) {
      run("DELETE FROM rate_limit_events WHERE created_at < datetime('now','-1 day')");
    }
    next();
  };
}

/* --------------------------------------------------------------- validation */

export class HttpError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function bad(code, extra) {
  throw new HttpError(400, code, extra);
}

export function str(value, { max = 500, min = 0, field = 'value', required = false } = {}) {
  const out = String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();
  if (required && out.length < Math.max(min, 1)) bad('field_required', { field });
  if (out.length < min) bad('field_too_short', { field, min });
  if (out.length > max) bad('field_too_long', { field, max });
  return out;
}

export function oneOf(value, allowed, field = 'value') {
  if (!allowed.includes(value)) bad('invalid_value', { field, allowed });
  return value;
}

export function intOr(value, fallback = 0, { min = -Infinity, max = Infinity } = {}) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function jsonObject(value, fallback = {}) {
  if (!value) return fallback;
  if (typeof value === 'object') return value;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function parseJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function randomCode(length = 8) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i += 1) out += alphabet[crypto.randomInt(alphabet.length)];
  return out;
}

export function hashIp(ip) {
  return crypto.createHash('sha256').update(`skp:${ip || ''}`).digest('hex').slice(0, 32);
}

/** Escape user text used inside generated SVG or HTML snippets stored server-side. */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
