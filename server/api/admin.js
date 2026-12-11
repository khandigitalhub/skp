import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { all, get, run, tx } from '../db.js';
import {
  requireAdmin,
  requirePermission,
  hasPermission,
  str,
  oneOf,
  intOr,
  jsonObject,
  parseJson,
  HttpError,
  hashPassword,
  passwordProblem,
  normalizePhone,
} from '../security.js';
import { ok, pageParams, paged, parseJsonField, publicUser, setting, fromMinor } from '../lib/http.js';
import { audit, listAudit } from '../services/audit.js';
import { notify, integrationStatus } from '../services/notify.js';
import { balances, settleWithdrawal, releaseMatured } from '../services/wallet.js';
import { config } from '../config.js';

export const adminRouter = express.Router();
adminRouter.use(requireAdmin);

/* ------------------------------------------------- first-run admin setup */
/* A brand-new deployment must be usable before the owner adds hosting secrets:
   while no admin exists at all, this one-time endpoint creates the super admin.
   The moment one admin exists it answers 409 and can never mint another
   privileged account. ADMIN_PHONE / ADMIN_PASSWORD stay the automated route. */
export const adminSetupRouter = express.Router();

const adminCount = () => get('SELECT COUNT(*) AS c FROM users WHERE is_admin=1').c;

adminSetupRouter.get('/status', (req, res) => ok(res, { needs_setup: adminCount() === 0 }));

adminSetupRouter.post('/', (req, res) => {
  if (adminCount() > 0) throw new HttpError(409, 'setup_completed');
  const phone = normalizePhone(req.body?.phone);
  if (!phone) throw new HttpError(400, 'invalid_phone');
  const password = String(req.body?.password ?? '');
  const problem = passwordProblem(password);
  if (problem) throw new HttpError(400, problem);
  if (get('SELECT 1 AS x FROM users WHERE phone=?', phone)) throw new HttpError(409, 'phone_exists');
  run(
    `INSERT INTO users(phone, password_hash, full_name, country, language, status, is_admin, admin_role, user_code)
     VALUES(?,?,?,?,?,'active',1,'super_admin',?)`,
    phone,
    hashPassword(password),
    str(req.body?.full_name, { max: 120 }) || 'SKP Administrator',
    'BD',
    'bn',
    `SKP-ADMIN-${Date.now().toString(36).toUpperCase()}`
  );
  const created = get('SELECT id FROM users WHERE phone=?', phone);
  run("INSERT OR IGNORE INTO user_roles(user_id, role_key) VALUES(?, 'buyer')", created.id);
  audit(req, 'admin.setup', 'users', created.id, null, { phone, admin_role: 'super_admin' });
  return ok(res, { created: true, phone });
});

/* Owner recovery. A half-finished setup (or a database that was replaced on
   redeploy) used to leave the console unusable with no way back in. When
   ADMIN_BOOTSTRAP_SECRET is set in Settings, the owner can (re)claim the super
   admin account from /shahin28. There is no default or hardcoded password, and
   without the secret this route stays disabled. */
adminSetupRouter.post('/reset', (req, res) => {
  const secret = String(config.adminBootstrapSecret || '');
  if (!secret) throw new HttpError(503, 'reset_not_configured');
  const provided = String(req.body?.secret ?? req.get('x-admin-setup-secret') ?? '');
  const given = Buffer.from(provided);
  const expected = Buffer.from(secret);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    throw new HttpError(403, 'invalid_secret');
  }
  const phone = normalizePhone(req.body?.phone);
  if (!phone) throw new HttpError(400, 'invalid_phone');
  const password = String(req.body?.password ?? '');
  const problem = passwordProblem(password);
  if (problem) throw new HttpError(400, problem);

  const existing = get('SELECT id FROM users WHERE phone=?', phone);
  let userId;
  if (existing) {
    run(
      `UPDATE users SET password_hash=?, is_admin=1, admin_role='super_admin', status='active',
         must_change_password=0, updated_at=datetime('now') WHERE id=?`,
      hashPassword(password),
      existing.id
    );
    userId = existing.id;
  } else {
    run(
      `INSERT INTO users(phone, password_hash, full_name, country, language, status, is_admin, admin_role, user_code)
       VALUES(?,?,?,'BD','bn','active',1,'super_admin',?)`,
      phone,
      hashPassword(password),
      str(req.body?.full_name, { max: 120 }) || 'SKP Administrator',
      `SKP-ADMIN-${Date.now().toString(36).toUpperCase()}`
    );
    userId = get('SELECT id FROM users WHERE phone=?', phone).id;
  }
  run("INSERT OR IGNORE INTO user_roles(user_id, role_key) VALUES(?, 'buyer')", userId);
  // Force a fresh login everywhere after a credential reset.
  run('DELETE FROM sessions WHERE user_id=?', userId);
  audit(req, 'admin.reset', 'users', userId, null, { phone, admin_role: 'super_admin' });
  return ok(res, { reset: true, phone });
});

/* ------------------------------------------------------ demo content purge */
/* The owner asked to be able to remove seeded demo rows once real content
   exists. Rows referenced by real orders cannot be deleted, so those are
   deactivated instead of breaking history. */
adminRouter.post('/demo/purge', requirePermission('content'), (req, res) => {
  const tables = all("SELECT name FROM sqlite_master WHERE type='table'")
    .map((row) => row.name)
    .filter((name) => name !== 'sqlite_sequence')
    .filter((name) => all(`PRAGMA table_info(${name})`).some((col) => col.name === 'is_demo'));
  const deleted = {};
  const deactivated = {};
  const failed = {};
  for (const table of tables) {
    try {
      deleted[table] = run(`DELETE FROM ${table} WHERE is_demo=1`).changes;
    } catch {
      const hasActive = all(`PRAGMA table_info(${table})`).some((col) => col.name === 'is_active');
      try {
        deactivated[table] = hasActive
          ? run(`UPDATE ${table} SET is_active=0 WHERE is_demo=1`).changes
          : 0;
      } catch (error) {
        failed[table] = error.message;
      }
    }
  }
  run(
    `INSERT INTO site_settings(setting_key,setting_value,is_public,updated_at)
     VALUES('commerce','{}',1,datetime('now'))
     ON CONFLICT(setting_key) DO NOTHING`
  );
  const commerce = get("SELECT setting_value FROM site_settings WHERE setting_key='commerce'");
  if (commerce) {
    const value = parseJsonField(commerce.setting_value, {});
    run(
      "UPDATE site_settings SET setting_value=?, updated_at=datetime('now') WHERE setting_key='commerce'",
      JSON.stringify({ ...value, demo_visible: false })
    );
  }
  audit(req, 'demo.purge', 'site_settings', 'demo_visible', null, { deleted, deactivated });
  return ok(res, { deleted, deactivated, failed, demo_visible: false });
});

/* ------------------------------------------------------- generic resources */

const BOOL = 'bool';
const INT = 'int';
const TEXT = 'text';

const RESOURCES = {
  categories: {
    table: 'categories',
    order: 'sort_order ASC, id ASC',
    permission: 'catalog',
    columns: {
      module_key: { type: TEXT, max: 40 },
      parent_id: { type: TEXT, max: 64 },
      name_en: { type: TEXT, max: 120, required: true },
      name_bn: { type: TEXT, max: 120, required: true },
      slug: { type: TEXT, max: 120 },
      description: { type: TEXT, max: 500 },
      icon: { type: TEXT, max: 40 },
      image_url: { type: TEXT, max: 500 },
      sort_order: { type: INT },
      is_active: { type: BOOL },
    },
  },
  banners: {
    table: 'banners',
    order: 'sort_order ASC, id ASC',
    permission: 'content',
    columns: {
      group_key: { type: TEXT, max: 40, default: 'home_hero' },
      title: { type: TEXT, max: 160 },
      subtitle: { type: TEXT, max: 240 },
      image_url: { type: TEXT, max: 500 },
      mobile_image_url: { type: TEXT, max: 500 },
      alt_text: { type: TEXT, max: 160 },
      cta_text: { type: TEXT, max: 60 },
      target_url: { type: TEXT, max: 500 },
      sort_order: { type: INT },
      starts_at: { type: TEXT, max: 30 },
      ends_at: { type: TEXT, max: 30 },
      is_active: { type: BOOL },
    },
  },
  'banner-groups': {
    table: 'banner_groups',
    keyColumn: 'group_key',
    order: 'group_key ASC',
    permission: 'content',
    columns: {
      title_en: { type: TEXT, max: 120, required: true },
      title_bn: { type: TEXT, max: 120, required: true },
      autoplay: { type: BOOL },
      interval_seconds: { type: INT, min: 1, max: 3600 },
      transition: { type: TEXT, max: 20 },
      show_dots: { type: BOOL },
      show_arrows: { type: BOOL },
      is_active: { type: BOOL },
    },
  },
  'homepage-sections': {
    table: 'homepage_sections',
    order: 'sort_order ASC, id ASC',
    permission: 'content',
    columns: {
      section_key: { type: TEXT, max: 60, required: true },
      title_en: { type: TEXT, max: 120 },
      title_bn: { type: TEXT, max: 120 },
      subtitle_en: { type: TEXT, max: 200 },
      subtitle_bn: { type: TEXT, max: 200 },
      layout: { type: TEXT, max: 30 },
      config: { type: TEXT, max: 4000, json: true },
      sort_order: { type: INT },
      is_active: { type: BOOL },
    },
  },
  offers: {
    table: 'offers',
    order: 'id DESC',
    permission: 'content',
    columns: {
      code: { type: TEXT, max: 40, required: true },
      title_en: { type: TEXT, max: 120, required: true },
      title_bn: { type: TEXT, max: 120, required: true },
      description_en: { type: TEXT, max: 300 },
      description_bn: { type: TEXT, max: 300 },
      kind: { type: TEXT, max: 20 },
      discount_type: { type: TEXT, max: 20 },
      value: { type: INT },
      min_order: { type: INT },
      usage_limit: { type: INT },
      is_active: { type: BOOL },
      starts_at: { type: TEXT, max: 30 },
      expires_at: { type: TEXT, max: 30 },
    },
  },
  'payment-methods': {
    table: 'payment_methods',
    keyColumn: 'method_key',
    order: 'sort_order ASC',
    permission: 'finance',
    columns: {
      /* method_key is the primary key and has no database default, so it must be
         part of the payload: without it every create failed the NOT NULL
         constraint and the panel showed an opaque server_error. */
      method_key: { type: TEXT, max: 40, required: true },
      label_en: { type: TEXT, max: 80, required: true },
      label_bn: { type: TEXT, max: 80, required: true },
      instructions_en: { type: TEXT, max: 500 },
      instructions_bn: { type: TEXT, max: 500 },
      kind: { type: TEXT, max: 20 },
      is_active: { type: BOOL },
      sort_order: { type: INT },
      config: { type: TEXT, max: 2000, json: true },
    },
  },
  campaigns: {
    table: 'campaigns',
    order: 'id DESC',
    permission: 'cpa',
    columns: {
      advertiser_id: { type: TEXT, max: 64 },
      title: { type: TEXT, max: 160, required: true },
      description: { type: TEXT, max: 3000 },
      campaign_type: { type: TEXT, max: 30 },
      payout_model: { type: TEXT, max: 20 },
      commission: { type: INT },
      budget: { type: INT },
      countries: { type: TEXT, max: 200 },
      allowed_traffic: { type: TEXT, max: 300 },
      rules: { type: TEXT, max: 3000 },
      validation_days: { type: INT, min: 0, max: 365 },
      requires_approval: { type: BOOL },
      status: { type: TEXT, max: 20 },
      starts_at: { type: TEXT, max: 30 },
      ends_at: { type: TEXT, max: 30 },
    },
  },
  ads: {
    table: 'ad_campaigns',
    order: 'id DESC',
    permission: 'ads',
    columns: {
      advertiser_id: { type: TEXT, max: 64 },
      title: { type: TEXT, max: 160, required: true },
      creative_url: { type: TEXT, max: 500 },
      destination_url: { type: TEXT, max: 500 },
      budget: { type: INT },
      starts_at: { type: TEXT, max: 30 },
      ends_at: { type: TEXT, max: 30 },
      status: { type: TEXT, max: 20 },
    },
  },
  'cms-pages': {
    table: 'cms_pages',
    keyColumn: 'slug',
    order: 'slug ASC',
    permission: 'content',
    columns: {
      title_en: { type: TEXT, max: 160, required: true },
      title_bn: { type: TEXT, max: 160, required: true },
      body_en: { type: TEXT, max: 20000 },
      body_bn: { type: TEXT, max: 20000 },
      is_active: { type: BOOL },
    },
  },
};

function coerceColumns(spec, body, { partial = false } = {}) {
  const out = {};
  for (const [column, def] of Object.entries(spec.columns)) {
    if (partial && body[column] === undefined) continue;
    const raw = body[column];
    if (raw === undefined || raw === null || raw === '') {
      if (def.required && !partial) throw new HttpError(400, 'field_required', { field: column });
      if (raw === null) out[column] = null;
      continue;
    }
    if (def.choices && !def.choices.includes(String(raw))) {
      throw new HttpError(400, 'invalid_value', { field: column, allowed: def.choices });
    }
    if (def.type === BOOL) out[column] = raw ? 1 : 0;
    else if (def.type === INT) out[column] = intOr(raw, 0, { min: def.min ?? -1000000000, max: def.max ?? 1000000000 });
    else if (def.json) out[column] = JSON.stringify(jsonObject(raw, {}));
    else out[column] = str(raw, { max: def.max || 500, field: column, required: def.required });
  }
  return out;
}

function resourceRoutes(resource, spec) {
  adminRouter.get(`/${resource}`, requirePermission(spec.permission), (req, res) => {
    const rows = all(`SELECT * FROM ${spec.table} ORDER BY ${spec.order}`);
    return ok(res, { items: rows.map((row) => hydrate(spec, row)) });
  });

  adminRouter.post(`/${resource}`, requirePermission(spec.permission), (req, res) => {
    const values = coerceColumns(spec, req.body || {});
    const columns = Object.keys(values);
    if (!columns.length) throw new HttpError(400, 'empty_payload');
    const id = run(
      `INSERT INTO ${spec.table} (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`,
      ...columns.map((column) => values[column])
    ).lastInsertRowid;
    audit(req, `${resource}.create`, resource, String(id), null, values);
    const row = get(`SELECT * FROM ${spec.table} WHERE rowid=?`, id);
    return ok(res, { item: hydrate(spec, row) }, 201);
  });

  adminRouter.patch(`/${resource}/:id`, requirePermission(spec.permission), (req, res) => {
    const before = spec.keyColumn
      ? get(`SELECT * FROM ${spec.table} WHERE ${spec.keyColumn}=?`, req.params.id)
      : get(`SELECT * FROM ${spec.table} WHERE id=?`, req.params.id);
    if (!before) throw new HttpError(404, 'not_found');
    const values = coerceColumns(spec, req.body || {}, { partial: true });
    const columns = Object.keys(values);
    if (columns.length) {
      run(
        `UPDATE ${spec.table} SET ${columns.map((column) => `${column}=?`).join(',')} WHERE ${spec.keyColumn || 'id'}=?`,
        ...columns.map((column) => values[column]),
        req.params.id
      );
    }
    audit(req, `${resource}.update`, resource, req.params.id, before, values);
    const after = spec.keyColumn
      ? get(`SELECT * FROM ${spec.table} WHERE ${spec.keyColumn}=?`, req.params.id)
      : get(`SELECT * FROM ${spec.table} WHERE id=?`, req.params.id);
    return ok(res, { item: hydrate(spec, after) });
  });

  adminRouter.delete(`/${resource}/:id`, requirePermission(spec.permission), (req, res) => {
    const before = spec.keyColumn
      ? get(`SELECT * FROM ${spec.table} WHERE ${spec.keyColumn}=?`, req.params.id)
      : get(`SELECT * FROM ${spec.table} WHERE id=?`, req.params.id);
    if (!before) throw new HttpError(404, 'not_found');
    run(`DELETE FROM ${spec.table} WHERE ${spec.keyColumn || 'id'}=?`, req.params.id);
    audit(req, `${resource}.delete`, resource, req.params.id, before, null);
    return ok(res, { deleted: true });
  });
}

function hydrate(spec, row) {
  if (!row) return row;
  const out = { ...row };
  for (const [column, def] of Object.entries(spec.columns)) {
    if (def.json && typeof out[column] === 'string') out[column] = parseJson(out[column], {});
  }
  return out;
}

for (const [resource, spec] of Object.entries(RESOURCES)) resourceRoutes(resource, spec);

/* ---------------------------------------------------------------- overview */

adminRouter.get('/overview', (req, res) => {
  releaseMatured(null);
  const counts = {
    users: get('SELECT COUNT(*) AS c FROM users').c,
    sellers: get("SELECT COUNT(*) AS c FROM shops").c,
    products: get("SELECT COUNT(*) AS c FROM products").c,
    services: get("SELECT COUNT(*) AS c FROM services").c,
    listings: get("SELECT COUNT(*) AS c FROM listings").c,
    orders: get('SELECT COUNT(*) AS c FROM orders').c,
    bookings: get('SELECT COUNT(*) AS c FROM bookings').c,
    clicks: get('SELECT COUNT(*) AS c FROM campaign_clicks').c,
    leads: get('SELECT COUNT(*) AS c FROM campaign_leads').c,
    pending_applications: get("SELECT COUNT(*) AS c FROM role_applications WHERE status='pending'").c,
    pending_listings: get("SELECT COUNT(*) AS c FROM listings WHERE status='pending'").c,
    pending_withdrawals: get("SELECT COUNT(*) AS c FROM withdrawals WHERE status='pending'").c,
    open_tickets: get("SELECT COUNT(*) AS c FROM support_tickets WHERE status IN ('open','pending','answered')").c,
    reports: get("SELECT COUNT(*) AS c FROM reports WHERE status='open'").c,
  };
  const modules = all('SELECT * FROM feature_flags ORDER BY sort_order');
  const adminRoles = all('SELECT DISTINCT admin_role FROM admin_permissions');
  return ok(res, {
    counts,
    modules,
    integrations: integrationStatus(),
    admin_roles: adminRoles.map((row) => row.admin_role),
    permissions: all('SELECT * FROM admin_permissions').reduce((acc, row) => {
      acc[row.admin_role] = acc[row.admin_role] || [];
      acc[row.admin_role].push(row.permission_key);
      return acc;
    }, {}),
    settings: {
      /* The console edits one `site` section. Until the owner saves it the
         section is derived from the flat public keys, so the editor always
         opens with the live values instead of an empty form. */
      site: setting('site', null) || {
        brand: setting('brand', {}),
        contact: setting('contact', {}),
        social: setting('social', {}),
        seo: setting('seo', {}),
      },
      seo: setting('seo', {}),
      commerce: setting('commerce', {}),
      theme: setting('theme', {}),
    },
    currency: setting('commerce', {}).currency || 'BDT',
  });
});

/* ---------------------------------------------------------------- settings */

adminRouter.get('/settings', requirePermission('settings'), (req, res) => {
  return ok(res, {
    settings: all('SELECT * FROM site_settings ORDER BY setting_key').map((row) => ({
      ...row,
      setting_value: parseJson(row.setting_value, {}),
    })),
  });
});

adminRouter.put('/settings/:key', requirePermission('settings'), (req, res) => {
  const key = str(req.params.key, { max: 60, field: 'key', required: true });
  const before = get('SELECT * FROM site_settings WHERE setting_key=?', key);
  /* Partial saves must never wipe a section the Admin did not touch: merge one
     level deep, so editing `brand` keeps `contact`, `social` and `seo` intact. */
  const current = before ? parseJson(before.setting_value, {}) : {};
  const incoming = jsonObject(req.body?.value ?? req.body, {});
  const value = { ...current };
  for (const [field, entry] of Object.entries(incoming)) {
    value[field] =
      entry && typeof entry === 'object' && !Array.isArray(entry) && current[field] && typeof current[field] === 'object'
        ? { ...current[field], ...entry }
        : entry;
  }
  const isPublic = req.body?.is_public === undefined ? 1 : req.body.is_public ? 1 : 0;
  run(
    `INSERT INTO site_settings(setting_key, setting_value, is_public, updated_by, updated_at)
     VALUES(?,?,?,?,datetime('now'))
     ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value, is_public=excluded.is_public,
       updated_by=excluded.updated_by, updated_at=excluded.updated_at`,
    key,
    JSON.stringify(value),
    isPublic,
    req.user.id
  );
  audit(req, 'settings.update', 'site_settings', key, before, value);
  return ok(res, { key, value });
});

adminRouter.get('/translations', requirePermission('content'), (req, res) => {
  return ok(res, { items: all('SELECT * FROM translations ORDER BY key ASC') });
});

adminRouter.put('/translations/:key', requirePermission('content'), (req, res) => {
  const key = str(req.params.key, { max: 120, field: 'key', required: true });
  const en = str(req.body?.en, { max: 2000, field: 'en', required: true });
  const bn = str(req.body?.bn, { max: 2000, field: 'bn', required: true });
  const before = get('SELECT * FROM translations WHERE key=?', key);
  run(
    `INSERT INTO translations(key, namespace, en, bn, updated_at) VALUES(?,?,?,?,datetime('now'))
     ON CONFLICT(key) DO UPDATE SET en=excluded.en, bn=excluded.bn, updated_at=excluded.updated_at`,
    key,
    before?.namespace || 'app',
    en,
    bn
  );
  audit(req, 'translation.update', 'translations', key, before, { en, bn });
  return ok(res, { key, en, bn });
});

/* ----------------------------------------------------------------- modules */

adminRouter.get('/modules', requirePermission('modules'), (req, res) => {
  return ok(res, { items: all('SELECT * FROM feature_flags ORDER BY sort_order') });
});

adminRouter.patch('/modules/:key', requirePermission('modules'), (req, res) => {
  const module = get('SELECT * FROM feature_flags WHERE module_key=?', req.params.key);
  if (!module) throw new HttpError(404, 'module_not_found');
  const enabled = req.body?.enabled ? 1 : 0;
  run("UPDATE feature_flags SET enabled=?, updated_at=datetime('now') WHERE module_key=?", enabled, module.module_key);
  audit(req, 'module.toggle', 'feature_flags', module.module_key, module, { enabled });
  return ok(res, { item: get('SELECT * FROM feature_flags WHERE module_key=?', module.module_key) });
});

adminRouter.post('/modules', requirePermission('modules'), (req, res) => {
  const key = str(req.body?.module_key, { max: 40, field: 'module_key', required: true }).toLowerCase().replace(/[^a-z0-9_]/g, '_');
  if (get('SELECT 1 AS x FROM feature_flags WHERE module_key=?', key)) throw new HttpError(409, 'module_exists');
  run(
    'INSERT INTO feature_flags(module_key, label_en, label_bn, route, icon, enabled, sort_order, config) VALUES(?,?,?,?,?,?,?,?)',
    key,
    str(req.body?.label_en, { max: 80, field: 'label_en', required: true }),
    str(req.body?.label_bn, { max: 80, field: 'label_bn', required: true }),
    str(req.body?.route, { max: 80 }) || `/m/${key}`,
    str(req.body?.icon, { max: 40 }) || 'modules',
    req.body?.enabled ? 1 : 0,
    intOr(req.body?.sort_order, 99),
    JSON.stringify(jsonObject(req.body?.config, {}))
  );
  audit(req, 'module.create', 'feature_flags', key, null, req.body);
  return ok(res, { items: all('SELECT * FROM feature_flags ORDER BY sort_order') }, 201);
});

adminRouter.post('/homepage-sections/reorder', requirePermission('content'), (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  tx(() => {
    ids.forEach((id, index) => run('UPDATE homepage_sections SET sort_order=? WHERE id=?', index + 1, id));
  });
  audit(req, 'homepage.reorder', 'homepage_sections', 'batch', null, { ids });
  return ok(res, { items: all('SELECT * FROM homepage_sections ORDER BY sort_order') });
});

/* ------------------------------------------------------------- form builder */

adminRouter.get('/forms', requirePermission('forms'), (req, res) => {
  const forms = all('SELECT * FROM form_definitions ORDER BY id ASC');
  return ok(res, {
    items: forms.map((form) => ({
      ...form,
      fields: all('SELECT * FROM form_fields WHERE form_id=? ORDER BY sort_order, id', form.id).map((field) => ({
        ...field,
        options: parseJson(field.options, []),
        validation: parseJson(field.validation, {}),
        conditional: parseJson(field.conditional, {}),
      })),
      submissions: get('SELECT COUNT(*) AS c FROM form_submissions WHERE form_id=?', form.id).c,
    })),
  });
});

const FIELD_TYPES = [
  'text', 'number', 'email', 'phone', 'date', 'dropdown', 'multiselect', 'radio',
  'checkbox', 'image', 'file', 'url', 'address', 'textarea',
];

function coerceField(body, { partial = false } = {}) {
  const out = {};
  const set = (key, value) => {
    if (!partial || body[key] !== undefined) out[key] = value;
  };
  set('field_key', str(body.field_key, { max: 60, field: 'field_key', required: !partial }).toLowerCase().replace(/[^a-z0-9_]/g, '_'));
  set('type', oneOf(body.type || 'text', FIELD_TYPES, 'type'));
  set('label_en', str(body.label_en, { max: 120, field: 'label_en', required: !partial }));
  set('label_bn', str(body.label_bn, { max: 120, field: 'label_bn', required: !partial }));
  set('placeholder_en', str(body.placeholder_en, { max: 160 }) || null);
  set('placeholder_bn', str(body.placeholder_bn, { max: 160 }) || null);
  set('help_en', str(body.help_en, { max: 300 }) || null);
  set('help_bn', str(body.help_bn, { max: 300 }) || null);
  set('options', JSON.stringify(Array.isArray(body.options) ? body.options.slice(0, 60) : []));
  set('validation', JSON.stringify(jsonObject(body.validation, {})));
  set('conditional', JSON.stringify(jsonObject(body.conditional, {})));
  set('visibility', oneOf(body.visibility || 'always', ['always', 'first_time', 'returning'], 'visibility'));
  set('step', intOr(body.step, 1, { min: 1, max: 20 }));
  set('sort_order', intOr(body.sort_order, 0));
  set('is_required', body.is_required ? 1 : 0);
  set('is_active', body.is_active === false ? 0 : 1);
  return out;
}

adminRouter.post('/forms', requirePermission('forms'), (req, res) => {
  const formKey = str(req.body?.form_key, { max: 60, field: 'form_key', required: true }).toLowerCase().replace(/[^a-z0-9_]/g, '_');
  if (get('SELECT 1 AS x FROM form_definitions WHERE form_key=?', formKey)) throw new HttpError(409, 'form_exists');
  const id = crypto.randomBytes(16).toString('hex');
  run(
    `INSERT INTO form_definitions(id, form_key, module_key, stage, role_key, title_en, title_bn, description_en, description_bn, version, is_active)
     VALUES(?,?,?,?,?,?,?,?,?,1,?)`,
    id,
    formKey,
    str(req.body?.module_key, { max: 40 }) || 'shopping',
    str(req.body?.stage, { max: 40 }) || 'first_use',
    str(req.body?.role_key, { max: 40 }) || 'buyer',
    str(req.body?.title_en, { max: 160, field: 'title_en', required: true }),
    str(req.body?.title_bn, { max: 160, field: 'title_bn', required: true }),
    str(req.body?.description_en, { max: 500 }) || '',
    str(req.body?.description_bn, { max: 500 }) || '',
    req.body?.is_active === false ? 0 : 1
  );
  audit(req, 'form.create', 'form_definitions', id, null, req.body);
  return ok(res, { form: get('SELECT * FROM form_definitions WHERE id=?', id) }, 201);
});

adminRouter.patch('/forms/:id', requirePermission('forms'), (req, res) => {
  const form = get('SELECT * FROM form_definitions WHERE id=?', req.params.id);
  if (!form) throw new HttpError(404, 'form_not_found');
  const patch = {
    title_en: str(req.body?.title_en ?? form.title_en, { max: 160, field: 'title_en', required: true }),
    title_bn: str(req.body?.title_bn ?? form.title_bn, { max: 160, field: 'title_bn', required: true }),
    description_en: str(req.body?.description_en ?? form.description_en, { max: 500 }),
    description_bn: str(req.body?.description_bn ?? form.description_bn, { max: 500 }),
    is_active: req.body?.is_active === undefined ? form.is_active : req.body.is_active ? 1 : 0,
    version: req.body?.publish ? form.version + 1 : form.version,
  };
  run(
    "UPDATE form_definitions SET title_en=?, title_bn=?, description_en=?, description_bn=?, is_active=?, version=?, updated_at=datetime('now') WHERE id=?",
    patch.title_en,
    patch.title_bn,
    patch.description_en,
    patch.description_bn,
    patch.is_active,
    patch.version,
    form.id
  );
  audit(req, 'form.update', 'form_definitions', form.id, form, patch);
  return ok(res, { form: get('SELECT * FROM form_definitions WHERE id=?', form.id) });
});

adminRouter.post('/forms/:id/fields', requirePermission('forms'), (req, res) => {
  const form = get('SELECT * FROM form_definitions WHERE id=?', req.params.id);
  if (!form) throw new HttpError(404, 'form_not_found');
  const values = coerceField(req.body || {});
  if (get('SELECT 1 AS x FROM form_fields WHERE form_id=? AND field_key=?', form.id, values.field_key)) {
    throw new HttpError(409, 'field_exists');
  }
  const columns = Object.keys(values);
  const id = run(
    `INSERT INTO form_fields(form_id, ${columns.join(',')}) VALUES(?, ${columns.map(() => '?').join(',')})`,
    form.id,
    ...columns.map((column) => values[column])
  ).lastInsertRowid;
  run("UPDATE form_definitions SET version=version+1, updated_at=datetime('now') WHERE id=?", form.id);
  audit(req, 'form.field.create', 'form_fields', String(id), null, values);
  return ok(res, { field: get('SELECT * FROM form_fields WHERE id=?', id) }, 201);
});

adminRouter.patch('/form-fields/:id', requirePermission('forms'), (req, res) => {
  const field = get('SELECT * FROM form_fields WHERE id=?', req.params.id);
  if (!field) throw new HttpError(404, 'field_not_found');
  const values = coerceField({ ...field, ...req.body, options: req.body?.options ?? parseJson(field.options, []), validation: req.body?.validation ?? parseJson(field.validation, {}), conditional: req.body?.conditional ?? parseJson(field.conditional, {}) }, { partial: true });
  delete values.field_key;
  const columns = Object.keys(values);
  if (columns.length) {
    run(`UPDATE form_fields SET ${columns.map((column) => `${column}=?`).join(',')} WHERE id=?`, ...columns.map((column) => values[column]), field.id);
  }
  run("UPDATE form_definitions SET version=version+1, updated_at=datetime('now') WHERE id=?", field.form_id);
  audit(req, 'form.field.update', 'form_fields', field.id, field, values);
  return ok(res, { field: get('SELECT * FROM form_fields WHERE id=?', field.id) });
});

adminRouter.delete('/form-fields/:id', requirePermission('forms'), (req, res) => {
  const field = get('SELECT * FROM form_fields WHERE id=?', req.params.id);
  if (!field) throw new HttpError(404, 'field_not_found');
  run('DELETE FROM form_fields WHERE id=?', field.id);
  run("UPDATE form_definitions SET version=version+1, updated_at=datetime('now') WHERE id=?", field.form_id);
  audit(req, 'form.field.delete', 'form_fields', field.id, field, null);
  return ok(res, { deleted: true });
});

adminRouter.get('/forms/:id/submissions', requirePermission('forms'), (req, res) => {
  const { page, limit, offset } = pageParams(req);
  const rows = all(
    `SELECT s.*, u.phone, u.full_name FROM form_submissions s JOIN users u ON u.id=s.user_id
      WHERE s.form_id=? ORDER BY s.id DESC LIMIT ? OFFSET ?`,
    req.params.id,
    limit,
    offset
  );
  const total = get('SELECT COUNT(*) AS c FROM form_submissions WHERE form_id=?', req.params.id).c;
  return paged(res, rows.map((row) => ({ ...row, data: parseJson(row.data, {}) })), total, { page, limit });
});

/* ------------------------------------------------------------------- users */

adminRouter.get('/users', requirePermission('users'), (req, res) => {
  const { page, limit, offset } = pageParams(req);
  const where = [];
  const params = [];
  const q = str(req.query.q, { max: 80 });
  if (q) {
    where.push('(u.phone LIKE ? OR u.full_name LIKE ? OR u.email LIKE ? OR u.user_code LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (req.query.status) {
    where.push('u.status=?');
    params.push(oneOf(req.query.status, ['active', 'suspended', 'pending'], 'status'));
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = all(`SELECT u.* FROM users u ${clause} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`, ...params, limit, offset);
  const total = get(`SELECT COUNT(*) AS c FROM users u ${clause}`, ...params).c;
  return paged(
    res,
    rows.map((row) => ({
      ...publicUser(row),
      is_admin: row.is_admin,
      admin_role: row.admin_role,
      roles: all('SELECT role_key FROM user_roles WHERE user_id=?', row.id).map((role) => role.role_key),
      wallet: balances(row.id),
    })),
    total,
    { page, limit }
  );
});

adminRouter.patch('/users/:id', requirePermission('users'), (req, res) => {
  const user = get('SELECT * FROM users WHERE id=?', req.params.id);
  if (!user) throw new HttpError(404, 'user_not_found');
  const patch = {};
  if (req.body?.status !== undefined) patch.status = oneOf(req.body.status, ['active', 'suspended', 'pending'], 'status');
  if (req.body?.is_admin !== undefined) patch.is_admin = req.body.is_admin ? 1 : 0;
  if (req.body?.admin_role !== undefined) {
    const role = oneOf(req.body.admin_role || 'admin', ['owner', 'admin', 'moderator', 'support', 'finance'], 'admin_role');
    patch.admin_role = role;
    patch.is_admin = 1;
  }
  if (req.body?.full_name !== undefined) patch.full_name = str(req.body.full_name, { max: 120 });
  if (req.body?.email !== undefined) patch.email = str(req.body.email, { max: 160 }) || null;
  if (req.body?.new_password) {
    const problem = passwordProblem(req.body.new_password);
    if (problem) throw new HttpError(400, problem);
    patch.password_hash = hashPassword(req.body.new_password);
    patch.must_change_password = 1;
  }
  const columns = Object.keys(patch);
  if (!columns.length) throw new HttpError(400, 'empty_payload');
  run(`UPDATE users SET ${columns.map((column) => `${column}=?`).join(',')}, updated_at=datetime('now') WHERE id=?`, ...columns.map((column) => patch[column]), user.id);
  if (patch.status === 'suspended') run('DELETE FROM sessions WHERE user_id=?', user.id);
  audit(req, 'user.update', 'users', user.id, { status: user.status, is_admin: user.is_admin }, { ...patch, password_hash: undefined });
  return ok(res, { user: { ...publicUser(get('SELECT * FROM users WHERE id=?', user.id)), is_admin: get('SELECT is_admin FROM users WHERE id=?', user.id).is_admin } });
});

adminRouter.post('/users/:id/roles', requirePermission('users'), (req, res) => {
  const roleKey = oneOf(req.body?.role_key, ['buyer', 'seller', 'service_provider', 'promoter', 'advertiser', 'lister'], 'role_key');
  const user = get('SELECT id FROM users WHERE id=?', req.params.id);
  if (!user) throw new HttpError(404, 'user_not_found');
  run('INSERT OR IGNORE INTO user_roles(user_id, role_key, granted_by) VALUES(?,?,?)', user.id, roleKey, req.user.id);
  audit(req, 'user.role.grant', 'user_roles', `${user.id}:${roleKey}`, null, { roleKey });
  return ok(res, { roles: all('SELECT role_key FROM user_roles WHERE user_id=?', user.id).map((row) => row.role_key) });
});

adminRouter.delete('/users/:id/roles/:roleKey', requirePermission('users'), (req, res) => {
  run('DELETE FROM user_roles WHERE user_id=? AND role_key=?', req.params.id, req.params.roleKey);
  audit(req, 'user.role.revoke', 'user_roles', `${req.params.id}:${req.params.roleKey}`, null, null);
  return ok(res, { roles: all('SELECT role_key FROM user_roles WHERE user_id=?', req.params.id).map((row) => row.role_key) });
});

/* ------------------------------------------------------------ applications */

adminRouter.get('/applications', requirePermission('users'), (req, res) => {
  const status = req.query.status ? oneOf(req.query.status, ['pending', 'approved', 'rejected'], 'status') : null;
  const rows = all(
    `SELECT a.*, u.phone, u.full_name, u.user_code FROM role_applications a JOIN users u ON u.id=a.user_id
      ${status ? 'WHERE a.status=?' : ''} ORDER BY a.id DESC LIMIT 100`,
    ...(status ? [status] : [])
  );
  return ok(res, { items: rows.map((row) => ({ ...row, data: parseJson(row.data, {}) })) });
});

adminRouter.post('/applications/:id/:decision', requirePermission('users'), (req, res) => {
  const decision = oneOf(req.params.decision, ['approve', 'reject'], 'decision');
  const application = get('SELECT * FROM role_applications WHERE id=?', req.params.id);
  if (!application) throw new HttpError(404, 'application_not_found');
  const reason = str(req.body?.reason, { max: 400 });
  tx(() => {
    run(
      "UPDATE role_applications SET status=?, rejection_reason=?, reviewed_by=?, reviewed_at=datetime('now'), updated_at=datetime('now') WHERE id=?",
      decision === 'approve' ? 'approved' : 'rejected',
      decision === 'reject' ? reason || 'Not approved' : null,
      req.user.id,
      application.id
    );
    if (decision === 'approve') {
      run('INSERT OR IGNORE INTO user_roles(user_id, role_key, granted_by) VALUES(?,?,?)', application.user_id, application.role_key, req.user.id);
      if (application.role_key === 'seller') {
        const data = parseJson(application.data, {});
        const existing = get('SELECT id FROM shops WHERE owner_id=?', application.user_id);
        if (!existing) {
          run(
            "INSERT INTO shops(owner_id, name, slug, description, logo_url, address, status) VALUES(?,?,?,?,?,?,'active')",
            application.user_id,
            data.shop_name || data.shopName || 'SKP Shop',
            `shop-${application.user_id.slice(0, 8)}`,
            data.shop_description || '',
            data.shop_logo || null,
            data.shop_address || ''
          );
        }
      }
      if (application.role_key === 'service_provider' || application.role_key === 'promoter' || application.role_key === 'advertiser') {
        const roles = { service_provider: 'service_provider', promoter: 'promoter', advertiser: 'advertiser' };
        run('INSERT OR IGNORE INTO user_roles(user_id, role_key, granted_by) VALUES(?,?,?)', application.user_id, roles[application.role_key], req.user.id);
      }
    }
  });
  notify(application.user_id, {
    titleEn: decision === 'approve' ? 'Application approved' : 'Application rejected',
    titleBn: decision === 'approve' ? 'আবেদন অনুমোদিত' : 'আবেদন প্রত্যাখ্যাত',
    bodyEn: decision === 'approve' ? `Your ${application.role_key} application was approved.` : reason || 'Your application was rejected.',
    bodyBn: decision === 'approve' ? `আপনার ${application.role_key} আবেদন অনুমোদিত হয়েছে।` : reason || 'আপনার আবেদন প্রত্যাখ্যাত হয়েছে।',
    link: '/profile',
    kind: 'account',
  });
  audit(req, `application.${decision}`, 'role_applications', application.id, application, { reason });
  return ok(res, { application: get('SELECT * FROM role_applications WHERE id=?', application.id) });
});

/* --------------------------------------------------------------- moderation */

adminRouter.get('/listings', requirePermission('listings'), (req, res) => {
  const status = req.query.status ? oneOf(req.query.status, ['pending', 'active', 'rejected', 'sold', 'withdrawn'], 'status') : null;
  const rows = all(
    `SELECT l.*, u.phone, u.full_name FROM listings l JOIN users u ON u.id=l.owner_id
      ${status ? 'WHERE l.status=?' : ''} ORDER BY l.id DESC LIMIT 100`,
    ...(status ? [status] : [])
  );
  return ok(res, { items: rows.map((row) => ({ ...row, images: parseJson(row.images, []) })) });
});

adminRouter.post('/listings/:id/:decision', requirePermission('listings'), (req, res) => {
  const decision = oneOf(req.params.decision, ['approve', 'reject'], 'decision');
  const listing = get('SELECT * FROM listings WHERE id=?', req.params.id);
  if (!listing) throw new HttpError(404, 'listing_not_found');
  const reason = str(req.body?.reason, { max: 300 });
  run(
    "UPDATE listings SET status=?, rejection_reason=?, updated_at=datetime('now') WHERE id=?",
    decision === 'approve' ? 'active' : 'rejected',
    decision === 'reject' ? reason || 'Violates marketplace policy' : null,
    listing.id
  );
  notify(listing.owner_id, {
    titleEn: decision === 'approve' ? 'Listing published' : 'Listing rejected',
    titleBn: decision === 'approve' ? 'লিস্টিং প্রকাশিত' : 'লিস্টিং প্রত্যাখ্যাত',
    bodyEn: listing.title,
    bodyBn: listing.title,
    link: '/my-listings',
    kind: 'listing',
  });
  audit(req, `listing.${decision}`, 'listings', listing.id, listing, { reason });
  return ok(res, { listing: get('SELECT * FROM listings WHERE id=?', listing.id) });
});

adminRouter.get('/reports', requirePermission('reports'), (req, res) => {
  return ok(res, {
    items: all(
      `SELECT r.*, u.phone AS reporter_phone FROM reports r JOIN users u ON u.id=r.reporter_id ORDER BY r.id DESC LIMIT 100`
    ),
  });
});

adminRouter.post('/reports/:id/resolve', requirePermission('reports'), (req, res) => {
  run("UPDATE reports SET status='resolved', resolved_by=?, resolved_at=datetime('now') WHERE id=?", req.user.id, req.params.id);
  audit(req, 'report.resolve', 'reports', req.params.id, null, null);
  return ok(res, { resolved: true });
});

/* ------------------------------------------------------------------ orders */

adminRouter.get('/orders', requirePermission('orders'), (req, res) => {
  const { page, limit, offset } = pageParams(req);
  const status = req.query.status ? oneOf(req.query.status, ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'refunded', 'returned'], 'status') : null;
  const rows = all(
    `SELECT o.*, u.phone AS buyer_phone FROM orders o JOIN users u ON u.id=o.buyer_id
      ${status ? 'WHERE o.status=?' : ''} ORDER BY o.id DESC LIMIT ? OFFSET ?`,
    ...(status ? [status] : []),
    limit,
    offset
  );
  const total = get(`SELECT COUNT(*) AS c FROM orders ${status ? 'WHERE status=?' : ''}`, ...(status ? [status] : [])).c;
  return paged(
    res,
    rows.map((row) => ({ ...row, items: all('SELECT * FROM order_items WHERE order_id=?', row.id) })),
    total,
    { page, limit }
  );
});

adminRouter.post('/orders/:id/status', requirePermission('orders'), (req, res) => {
  const order = get('SELECT * FROM orders WHERE id=?', req.params.id);
  if (!order) throw new HttpError(404, 'order_not_found');
  const status = oneOf(req.body?.status, ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'refunded', 'returned'], 'status');
  run("UPDATE orders SET status=?, updated_at=datetime('now') WHERE id=?", status, order.id);
  run('INSERT INTO order_events(order_id, status, note, actor_id) VALUES(?,?,?,?)', order.id, status, str(req.body?.note, { max: 300 }) || 'Updated by admin', req.user.id);
  notify(order.buyer_id, {
    titleEn: `Order ${status}`,
    titleBn: `অর্ডার ${status}`,
    bodyEn: `Order ${order.order_number} is now ${status}.`,
    bodyBn: `অর্ডার ${order.order_number} এখন ${status}।`,
    link: `/orders/${order.id}`,
    kind: 'order',
  });
  audit(req, 'order.status', 'orders', order.id, { status: order.status }, { status });
  return ok(res, { order: get('SELECT * FROM orders WHERE id=?', order.id) });
});

/* ----------------------------------------------------------------- finance */

adminRouter.get('/finance', requirePermission('finance'), (req, res) => {
  releaseMatured(null);
  return ok(res, {
    withdrawals: all(
      `SELECT w.*, u.phone, u.full_name FROM withdrawals w JOIN users u ON u.id=w.user_id ORDER BY w.id DESC LIMIT 100`
    ),
    totals: {
      pending: get("SELECT COALESCE(SUM(amount),0) AS s FROM withdrawals WHERE status='pending'").s,
      paid: get("SELECT COALESCE(SUM(amount),0) AS s FROM withdrawals WHERE status='paid'").s,
      commissions: get("SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger WHERE entry_type='cpa_commission'").s,
      pending_commissions: get("SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger WHERE bucket='pending'").s,
      gross_sales: get("SELECT COALESCE(SUM(total),0) AS s FROM orders WHERE status NOT IN ('cancelled','refunded')").s,
      platform_commission: get("SELECT COALESCE(SUM(commission),0) AS s FROM order_items").s,
    },
    ledger: all(
      `SELECT l.*, w.user_id, u.phone FROM wallet_ledger l JOIN wallet_accounts w ON w.id=l.wallet_account_id
        JOIN users u ON u.id=w.user_id ORDER BY l.id DESC LIMIT 100`
    ),
    payment_methods: all('SELECT * FROM payment_methods ORDER BY sort_order'),
  });
});

adminRouter.post('/withdrawals/:id/:decision', requirePermission('finance'), (req, res) => {
  const decision = oneOf(req.params.decision, ['approve', 'reject', 'paid'], 'decision');
  const withdrawal = get('SELECT * FROM withdrawals WHERE id=?', req.params.id);
  if (!withdrawal) throw new HttpError(404, 'withdrawal_not_found');
  const nextStatus = decision === 'approve' ? 'approved' : decision === 'paid' ? 'paid' : 'rejected';
  const settled = settleWithdrawal(withdrawal, nextStatus, {
    actorId: req.user.id,
    reference: str(req.body?.reference, { max: 120 }) || null,
    note: str(req.body?.note, { max: 300 }) || null,
  });
  notify(withdrawal.user_id, {
    titleEn: `Withdrawal ${nextStatus}`,
    titleBn: `উইথড্র ${nextStatus}`,
    bodyEn: `${(withdrawal.amount / 100).toFixed(2)} BDT — ${nextStatus}`,
    bodyBn: `${(withdrawal.amount / 100).toFixed(2)} টাকা — ${nextStatus}`,
    link: '/wallet',
    kind: 'wallet',
  });
  audit(req, `withdrawal.${decision}`, 'withdrawals', withdrawal.id, withdrawal, settled);
  return ok(res, { withdrawal: settled });
});

/* --------------------------------------------------------------------- CPA */

adminRouter.get('/cpa/leads', requirePermission('cpa'), (req, res) => {
  return ok(res, {
    items: all(
      `SELECT l.*, c.title AS campaign_title, u.phone AS promoter_phone FROM campaign_leads l
         JOIN campaigns c ON c.id=l.campaign_id JOIN users u ON u.id=l.promoter_id ORDER BY l.id DESC LIMIT 150`
    ),
    clicks: all(
      `SELECT campaign_id, COUNT(*) AS clicks, SUM(is_suspicious) AS suspicious FROM campaign_clicks GROUP BY campaign_id`
    ),
  });
});

adminRouter.post('/cpa/leads/:id/review', requirePermission('cpa'), (req, res) => {
  const lead = get('SELECT * FROM campaign_leads WHERE id=?', req.params.id);
  if (!lead) throw new HttpError(404, 'lead_not_found');
  const status = oneOf(req.body?.status, ['approved', 'rejected'], 'status');
  const reason = str(req.body?.reason, { max: 300 });
  if (status === 'rejected' && !reason) throw new HttpError(400, 'reason_required');
  run("UPDATE campaign_leads SET status=?, rejection_reason=?, reviewed_by=?, reviewed_at=datetime('now') WHERE id=?", status, reason || null, req.user.id, lead.id);
  if (status === 'rejected') {
    run("UPDATE wallet_ledger SET bucket='rejected' WHERE reference_type='campaign_lead' AND reference_id=?", String(lead.id));
  }
  notify(lead.promoter_id, {
    titleEn: status === 'approved' ? 'Conversion approved' : 'Conversion rejected',
    titleBn: status === 'approved' ? 'কনভার্সন অনুমোদিত' : 'কনভার্সন প্রত্যাখ্যাত',
    bodyEn: reason || 'Validated conversion.',
    bodyBn: reason || 'যাচাইকৃত কনভার্সন।',
    link: '/cpa',
    kind: 'cpa',
  });
  audit(req, `lead.${status}`, 'campaign_leads', lead.id, lead, { status, reason });
  return ok(res, { lead: get('SELECT * FROM campaign_leads WHERE id=?', lead.id) });
});

/* ----------------------------------------------------------------- support */

adminRouter.get('/support', requirePermission('support'), (req, res) => {
  return ok(res, {
    items: all(
      `SELECT t.*, u.phone, u.full_name FROM support_tickets t JOIN users u ON u.id=t.user_id ORDER BY t.id DESC LIMIT 100`
    ),
  });
});

adminRouter.get('/support/:id', requirePermission('support'), (req, res) => {
  const ticket = get('SELECT * FROM support_tickets WHERE id=?', req.params.id);
  if (!ticket) throw new HttpError(404, 'ticket_not_found');
  return ok(res, { ticket, messages: all('SELECT * FROM support_messages WHERE ticket_id=? ORDER BY id', ticket.id) });
});

adminRouter.post('/support/:id/reply', requirePermission('support'), (req, res) => {
  const ticket = get('SELECT * FROM support_tickets WHERE id=?', req.params.id);
  if (!ticket) throw new HttpError(404, 'ticket_not_found');
  const body = str(req.body?.body, { max: 4000, field: 'body', required: true });
  run('INSERT INTO support_messages(ticket_id, sender_id, is_staff, body) VALUES(?,?,1,?)', ticket.id, req.user.id, body);
  run("UPDATE support_tickets SET status='answered', assigned_to=?, updated_at=datetime('now') WHERE id=?", req.user.id, ticket.id);
  notify(ticket.user_id, {
    titleEn: 'Support replied',
    titleBn: 'সাপোর্ট উত্তর দিয়েছে',
    bodyEn: ticket.subject,
    bodyBn: ticket.subject,
    link: `/support/${ticket.id}`,
    kind: 'support',
  });
  return ok(res, { messages: all('SELECT * FROM support_messages WHERE ticket_id=? ORDER BY id', ticket.id) });
});

adminRouter.post('/support/:id/status', requirePermission('support'), (req, res) => {
  const status = oneOf(req.body?.status, ['open', 'answered', 'resolved', 'closed'], 'status');
  run("UPDATE support_tickets SET status=?, updated_at=datetime('now') WHERE id=?", status, req.params.id);
  audit(req, 'ticket.status', 'support_tickets', req.params.id, null, { status });
  return ok(res, { status });
});

/* ------------------------------------------------------------- integrations */

adminRouter.get('/integrations', requirePermission('settings'), (req, res) => {
  return ok(res, {
    items: all('SELECT key, configured, updated_at FROM integration_settings ORDER BY key'),
    status: integrationStatus(),
    required: [
      { key: 'sms_provider_key', label: 'SMS provider API key (OTP & alerts)' },
      { key: 'payment_gateway_key', label: 'Payment gateway secret key' },
      { key: 'smtp_url', label: 'Email (SMTP) connection URL' },
    ],
  });
});

adminRouter.put('/integrations/:key', requirePermission('settings'), (req, res) => {
  const key = oneOf(req.params.key, ['sms_provider_key', 'payment_gateway_key', 'smtp_url'], 'key');
  const value = str(req.body?.value, { max: 500, field: 'value', required: true });
  run(
    `INSERT INTO integration_settings(key, value, configured, updated_at) VALUES(?,?,1,datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value=excluded.value, configured=1, updated_at=excluded.updated_at`,
    key,
    value
  );
  audit(req, 'integration.update', 'integration_settings', key, null, { configured: true });
  return ok(res, { key, configured: true, status: integrationStatus() });
});

/* ------------------------------------------------------------------- media */

adminRouter.post('/media', requirePermission('content'), (req, res) => {
  const dataUrl = str(req.body?.data_url, { max: 8000000, field: 'data_url', required: true });
  const match = /^data:(image\/(png|jpeg|jpg|webp|gif|svg\+xml));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) throw new HttpError(400, 'unsupported_image');
  const buffer = Buffer.from(match[3], 'base64');
  if (buffer.length > 4 * 1024 * 1024) throw new HttpError(413, 'image_too_large');
  const ext = match[2] === 'jpeg' ? 'jpg' : match[2] === 'svg+xml' ? 'svg' : match[2];
  const name = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(config.uploadDir, name), buffer);
  const url = `/uploads/${name}`;
  const id = crypto.randomBytes(16).toString('hex');
  run(
    'INSERT INTO media_assets(id, owner_id, url, mime_type, size_bytes, visibility, data) VALUES(?,?,?,?,?,?,?)',
    id,
    req.user.id,
    url,
    match[1],
    buffer.length,
    'public',
    buffer
  );
  audit(req, 'media.upload', 'media_assets', id, null, { url, size: buffer.length });
  return ok(res, { media: get('SELECT * FROM media_assets WHERE id=?', id) }, 201);
});

adminRouter.get('/media', requirePermission('content'), (req, res) => {
  return ok(res, { items: all('SELECT * FROM media_assets ORDER BY id DESC LIMIT 100') });
});

/* ------------------------------------------------------------------- audit */

adminRouter.get('/audit', requirePermission('audit'), (req, res) => {
  const { page, limit } = pageParams(req, { defaultLimit: 50 });
  const result = listAudit({ limit, offset: (page - 1) * limit });
  return paged(res, result.items ?? result.rows ?? [], result.total ?? 0, { page, limit });
});

/* ------------------------------------------------------------------ export */

adminRouter.get('/export', requirePermission('settings'), (req, res) => {
  const tables = [
    'users', 'user_roles', 'role_applications', 'site_settings', 'feature_flags', 'homepage_sections',
    'categories', 'translations', 'cms_pages', 'form_definitions', 'form_fields', 'form_submissions',
    'banners', 'banner_groups', 'shops', 'products', 'orders', 'order_items', 'services', 'bookings',
    'listings', 'campaigns', 'tracking_links', 'campaign_clicks', 'campaign_leads', 'wallet_accounts',
    'wallet_ledger', 'withdrawals', 'offers', 'support_tickets', 'support_messages',
  ];
  const dump = {};
  for (const table of tables) {
    const rows = all(`SELECT * FROM ${table}`);
    dump[table] = rows.map((row) => {
      if (table === 'users') {
        const { password_hash, ...rest } = row;
        return rest;
      }
      return row;
    });
  }
  audit(req, 'data.export', 'system', 'backup', null, { tables: tables.length });
  res.setHeader('Content-Disposition', `attachment; filename="skp-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  return res.json({ ok: true, exported_at: new Date().toISOString(), tables: dump });
});
