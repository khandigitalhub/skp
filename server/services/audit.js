import { all, get, run } from '../db.js';

/** Append-only record of every Admin mutation. Never stores secrets or passwords. */
export function audit(req, action, entityType, entityId, before = null, after = null) {
  const scrub = (value) => {
    if (!value) return null;
    const clone = { ...value };
    for (const key of ['password', 'password_hash', 'secret', 'api_key', 'token', 'csrf_token', 'payout_details', 'billing_details']) {
      if (key in clone) clone[key] = '[redacted]';
    }
    return JSON.stringify(clone).slice(0, 4000);
  };
  run(
    `INSERT INTO admin_audit_logs(actor_id, action, entity_type, entity_id, before_data, after_data, ip)
     VALUES(?,?,?,?,?,?,?)`,
    req?.user?.id || null,
    action,
    entityType,
    entityId ? String(entityId) : null,
    scrub(before),
    scrub(after),
    req?.ip || null
  );
}

export function listAudit({ limit = 50, offset = 0, action, entityType } = {}) {
  const where = [];
  const params = [];
  if (action) {
    where.push('a.action LIKE ?');
    params.push(`%${action}%`);
  }
  if (entityType) {
    where.push('a.entity_type = ?');
    params.push(entityType);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = all(
    `SELECT a.*, u.full_name AS actor_name, u.phone AS actor_phone
       FROM admin_audit_logs a LEFT JOIN users u ON u.id = a.actor_id
       ${clause} ORDER BY a.id DESC LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset
  );
  const total = get(`SELECT COUNT(*) AS c FROM admin_audit_logs a ${clause}`, ...params).c;
  return { rows, total };
}
