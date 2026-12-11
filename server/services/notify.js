import { all, run } from '../db.js';
import { config } from '../config.js';

/**
 * In-app notification centre. Email/SMS delivery is only attempted when the
 * corresponding provider key is configured; otherwise the row stays in-app and
 * the UI tells the Admin that the integration is not configured.
 */
export function notify(userId, { titleEn, titleBn, bodyEn = '', bodyBn = '', link = null, kind = 'system' }) {
  if (!userId) return null;
  run(
    `INSERT INTO notifications(user_id, title_en, title_bn, body_en, body_bn, link, kind)
     VALUES(?,?,?,?,?,?,?)`,
    userId,
    titleEn,
    titleBn,
    bodyEn,
    bodyBn,
    link,
    kind
  );
}

export function notifyAdmins(payload) {
  const admins = all("SELECT id FROM users WHERE is_admin=1 AND status='active'");
  for (const admin of admins) notify(admin.id, payload);
}

export function notifyStaffWithPermission(permission, payload) {
  const admins = all(
    `SELECT u.id FROM users u
      WHERE u.is_admin=1 AND u.status='active'
        AND (u.admin_role IS NULL OR u.admin_role='super_admin'
             OR EXISTS (SELECT 1 FROM admin_permissions p WHERE p.admin_role=u.admin_role AND p.permission_key IN (?, '*')) )`,
    permission
  );
  for (const admin of admins) notify(admin.id, payload);
}

export function integrationStatus() {
  return {
    email: config.integrations.email,
    sms: config.integrations.sms,
    payment: config.integrations.payment,
    note: 'Email and SMS delivery need provider keys in Settings → Environment variables; without them notifications stay in-app.',
  };
}

export function unreadCount(userId) {
  return all('SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND is_read=0', userId)[0].c;
}
