import express from 'express';
import { all, get, run } from '../db.js';
import {
  hashPassword,
  verifyPassword,
  passwordProblem,
  normalizePhone,
  createSession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  rateLimit,
  str,
  oneOf,
  HttpError,
} from '../security.js';
import { ok, publicUser, userRoles, toMinor } from '../lib/http.js';
import { balances, ensureWallet } from '../services/wallet.js';
import { unreadCount } from '../services/notify.js';
import { loadTranslations } from '../i18n.js';

export const authRouter = express.Router();

const LANGUAGES = ['bn', 'en'];

function uniqueUserCode() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = `SKP${String(Math.floor(100000 + Math.random() * 900000))}`;
    if (!get('SELECT 1 AS x FROM users WHERE user_code=?', code)) return code;
  }
  return `SKP${Date.now().toString().slice(-8)}`;
}

function sessionPayload(user, req) {
  const { id, csrf } = createSession(user.id, req);
  return { sessionId: id, csrf };
}

function onboardingStatus(userId) {
  const roles = userRoles(userId);
  const applications = all(
    `SELECT role_key, status, created_at FROM role_applications WHERE user_id=? ORDER BY id DESC`,
    userId
  );
  const address = get('SELECT id FROM user_addresses WHERE user_id=? LIMIT 1', userId);
  return {
    has_address: Boolean(address),
    roles,
    applications,
  };
}

authRouter.post(
  '/register',
  rateLimit('register', { limit: 8, windowSeconds: 3600 }),
  (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    if (!phone) throw new HttpError(400, 'invalid_phone');
    const password = String(req.body?.password || '');
    const problem = passwordProblem(password);
    if (problem) throw new HttpError(400, problem);
    const language = oneOf(req.body?.language || 'bn', LANGUAGES, 'language');

    if (get('SELECT 1 AS x FROM users WHERE phone=?', phone)) throw new HttpError(409, 'phone_taken');

    run(
      `INSERT INTO users(user_code, phone, password_hash, language, country) VALUES(?,?,?,?,'BD')`,
      uniqueUserCode(),
      phone,
      hashPassword(password),
      language
    );
    const userId = get('SELECT id FROM users WHERE phone=?', phone).id;

    run(
      "INSERT INTO user_roles(user_id, role_key, status) VALUES(?, 'buyer', 'approved')",
      userId
    );
    ensureWallet(userId);
    const user = get('SELECT * FROM users WHERE id=?', userId);
    const { sessionId, csrf } = sessionPayload(user, req);
    setSessionCookie(res, sessionId);
    return ok(res, { user: publicUser(user), csrf, onboarding: onboardingStatus(user.id) }, 201);
  }
);

authRouter.post(
  '/login',
  rateLimit('login', { limit: 12, windowSeconds: 300 }),
  (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    const password = String(req.body?.password || '');
    if (!phone || !password) throw new HttpError(400, 'phone_and_password_required');
    const user = get('SELECT * FROM users WHERE phone=?', phone);
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new HttpError(401, 'invalid_credentials');
    }
    if (user.status !== 'active') throw new HttpError(403, 'account_suspended');
    run("UPDATE users SET last_login_at=datetime('now') WHERE id=?", user.id);
    const { sessionId, csrf } = sessionPayload(user, req);
    setSessionCookie(res, sessionId);
    return ok(res, { user: publicUser(user), csrf, onboarding: onboardingStatus(user.id) });
  }
);

authRouter.post('/logout', (req, res) => {
  if (req.session) run('DELETE FROM sessions WHERE id=?', req.session.id);
  clearSessionCookie(res);
  return ok(res, { logged_out: true });
});

authRouter.get('/me', (req, res) => {
  if (!req.user) return ok(res, { user: null, csrf: null });
  return ok(res, {
    user: publicUser(req.user),
    csrf: req.session?.csrf_token || null,
    roles: userRoles(req.user.id),
    onboarding: onboardingStatus(req.user.id),
    wallet: balances(req.user.id),
    unread: unreadCount(req.user.id),
  });
});

authRouter.patch('/profile', requireAuth, (req, res) => {
  const patch = {};
  if (req.body?.full_name !== undefined) patch.full_name = str(req.body.full_name, { max: 120, field: 'full_name' });
  if (req.body?.email !== undefined) {
    const email = str(req.body.email, { max: 160, field: 'email' });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, 'invalid_email');
    patch.email = email || null;
  }
  if (req.body?.country !== undefined) patch.country = str(req.body.country, { max: 2, field: 'country' }).toUpperCase() || 'BD';
  if (req.body?.language !== undefined) patch.language = oneOf(req.body.language, LANGUAGES, 'language');
  if (req.body?.avatar_url !== undefined) {
    const url = str(req.body.avatar_url, { max: 500, field: 'avatar_url' });
    if (url && !/^(https?:\/\/|\/uploads\/|data:image\/)/i.test(url)) throw new HttpError(400, 'invalid_url');
    patch.avatar_url = url || null;
  }
  const keys = Object.keys(patch);
  if (!keys.length) return ok(res, { user: publicUser(req.user) });
  run(
    `UPDATE users SET ${keys.map((key) => `${key}=?`).join(', ')}, updated_at=datetime('now') WHERE id=?`,
    ...keys.map((key) => patch[key]),
    req.user.id
  );
  return ok(res, { user: publicUser(get('SELECT * FROM users WHERE id=?', req.user.id)) });
});

authRouter.post('/password', requireAuth, rateLimit('password', { limit: 6, windowSeconds: 900 }), (req, res) => {
  const current = String(req.body?.current_password || '');
  const next = String(req.body?.new_password || '');
  if (!verifyPassword(current, req.user.password_hash)) throw new HttpError(400, 'current_password_wrong');
  const problem = passwordProblem(next);
  if (problem) throw new HttpError(400, problem);
  run("UPDATE users SET password_hash=?, updated_at=datetime('now') WHERE id=?", hashPassword(next), req.user.id);
  // Every other session is invalidated when the password changes.
  run('DELETE FROM sessions WHERE user_id=? AND id<>?', req.user.id, req.session.id);
  return ok(res, { updated: true });
});

authRouter.get('/sessions', requireAuth, (req, res) => {
  const rows = all(
    'SELECT id, ip, user_agent, created_at, expires_at FROM sessions WHERE user_id=? ORDER BY created_at DESC',
    req.user.id
  );
  return ok(res, { items: rows.map((row) => ({ ...row, current: row.id === req.session.id })) });
});

authRouter.delete('/sessions/:id', requireAuth, (req, res) => {
  run('DELETE FROM sessions WHERE id=? AND user_id=?', req.params.id, req.user.id);
  return ok(res, { deleted: true });
});

authRouter.get('/translations', (req, res) => {
  const lang = oneOf(String(req.query.lang || 'bn'), LANGUAGES, 'lang');
  return ok(res, { lang, translations: loadTranslations(lang) });
});

/* -------------------------------------------------------------- addresses */

export function addressRouter() {
  const router = express.Router();
  router.use(requireAuth);

  router.get('/', (req, res) => {
    const rows = all('SELECT * FROM user_addresses WHERE user_id=? ORDER BY is_default DESC, id DESC', req.user.id);
    return ok(res, { items: rows });
  });

  router.post('/', (req, res) => {
    const body = req.body || {};
    const recipient = str(body.recipient, { max: 120, field: 'recipient', required: true });
    const phone = normalizePhone(body.phone);
    if (!phone) throw new HttpError(400, 'invalid_phone');
    const street = str(body.street, { max: 300, field: 'street', required: true });
    const district = str(body.district, { max: 120, field: 'district', required: true });
    const rowid = run(
      `INSERT INTO user_addresses(user_id, label, recipient, phone, alt_phone, country, division, district, thana, area, street, postcode, instructions, is_default, location_id, snapshot)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      req.user.id,
      str(body.label, { max: 40 }) || 'Home',
      recipient,
      phone,
      normalizePhone(body.alt_phone) || null,
      str(body.country, { max: 2 }) || 'BD',
      str(body.division, { max: 120 }) || null,
      district,
      str(body.thana, { max: 120 }) || null,
      str(body.area, { max: 160 }) || null,
      street,
      str(body.postcode, { max: 12 }) || null,
      str(body.instructions, { max: 300 }) || null,
      body.is_default ? 1 : 0,
      str(body.location_id, { max: 64 }) || null,
      JSON.stringify({
        location_id: str(body.location_id, { max: 64 }) || null,
        division: str(body.division, { max: 120 }) || null,
        district: district || null,
        thana: str(body.thana, { max: 120 }) || null,
        area: str(body.area, { max: 160 }) || null,
        street: street || null,
        postcode: str(body.postcode, { max: 12 }) || null,
      })
    ).lastInsertRowid;
    const created = get('SELECT * FROM user_addresses WHERE rowid=?', rowid);
    if (body.is_default) {
      run('UPDATE user_addresses SET is_default=0 WHERE user_id=? AND id<>?', req.user.id, created.id);
    } else if (!get('SELECT 1 AS x FROM user_addresses WHERE user_id=? AND id<>?', req.user.id, created.id)) {
      run('UPDATE user_addresses SET is_default=1 WHERE id=?', created.id);
    }
    return ok(res, { address: get('SELECT * FROM user_addresses WHERE id=?', created.id) }, 201);
  });

  router.delete('/:id', (req, res) => {
    run('DELETE FROM user_addresses WHERE id=? AND user_id=?', req.params.id, req.user.id);
    return ok(res, { deleted: true });
  });

  return router;
}

export { toMinor };
