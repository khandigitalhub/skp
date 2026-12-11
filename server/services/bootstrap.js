import { get, run, migrate } from '../db.js';
import { hashPassword, passwordProblem, normalizePhone } from '../security.js';
import { seed } from '../seed.js';
import { config } from '../config.js';

/**
 * First-run admin bootstrap. No password is ever hard-coded: the owner supplies
 * ADMIN_PHONE and ADMIN_PASSWORD through environment variables. If the account
 * already exists the stored password is left untouched.
 */
export function bootstrapAdmin({ phone = process.env.ADMIN_PHONE, password = process.env.ADMIN_PASSWORD } = {}) {
  if (!phone || !password) return { created: false, reason: 'env_missing' };
  const normalized = normalizePhone(phone);
  if (!normalized) return { created: false, reason: 'invalid_phone' };
  const problem = passwordProblem(password);
  if (problem) return { created: false, reason: problem };
  const existing = get('SELECT * FROM users WHERE phone=?', normalized);
  if (existing) {
    if (!existing.is_admin) {
      run("UPDATE users SET is_admin=1, admin_role='super_admin', status='active', updated_at=datetime('now') WHERE id=?", existing.id);
      run("INSERT OR IGNORE INTO user_roles(user_id, role_key) VALUES(?, 'buyer')", existing.id);
      return { created: false, promoted: true, phone: normalized };
    }
    return { created: false, reason: 'already_admin', phone: normalized };
  }
  run(
    `INSERT INTO users(phone, password_hash, full_name, country, language, status, is_admin, admin_role, user_code)
     VALUES(?,?,?,?,?,'active',1,'super_admin',?)`,
    normalized,
    hashPassword(password),
    'SKP Administrator',
    'BD',
    'bn',
    `SKP-ADMIN-${Date.now().toString(36).toUpperCase()}`
  );
  const id = get('SELECT id FROM users WHERE phone=?', normalized).id;
  run("INSERT OR IGNORE INTO user_roles(user_id, role_key) VALUES(?, 'buyer')", id);
  return { created: true, phone: normalized };
}

export function bootstrap() {
  migrate();
  seed();
  const admin = bootstrapAdmin();
  if (admin.created) console.log(`[skp] admin account created for ${admin.phone}`);
  if (admin.reason === 'env_missing') {
    console.log('[skp] ADMIN_PHONE / ADMIN_PASSWORD not set — no admin account bootstrapped.');
  }
  return admin;
}
