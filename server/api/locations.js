/**
 * Public location API: powers the homepage area picker, GPS suggestion and
 * every location-aware filter. Read-only except for saving the user's own
 * preferred search location.
 */
import express from 'express';
import { get, run } from '../db.js';
import { ok, pageParams } from '../lib/http.js';
import { requireAuth, requirePermission, str, oneOf, HttpError } from '../security.js';
import {
  LOCATION_TYPES,
  TYPE_LABEL,
  childrenOf,
  locationById,
  publicLocation,
  locationPayload,
  labelOf,
  nearestLocation,
  allLocations,
} from '../locations.js';

export const locationRouter = express.Router();

locationRouter.get('/levels', (req, res) => {
  return ok(res, {
    levels: LOCATION_TYPES.map((type) => ({ type, label_bn: TYPE_LABEL[type].bn, label_en: TYPE_LABEL[type].en })),
    countries: childrenOf(null).filter((row) => row.type === 'country').map((row) => publicLocation(row)),
  });
});

/** Step-by-step picker: divisions -> districts -> upazilas -> areas. */
locationRouter.get('/children', (req, res) => {
  const parentId = req.query.parent_id ? String(req.query.parent_id) : null;
  const type = req.query.type ? oneOf(String(req.query.type), LOCATION_TYPES, 'type') : null;
  const q = req.query.q ? String(req.query.q).trim().toLowerCase() : '';
  let rows = childrenOf(parentId, { activeOnly: true, type });
  if (q) {
    rows = rows.filter(
      (row) => row.name_en.toLowerCase().includes(q) || row.name_bn.includes(q)
    );
  }
  const parent = parentId ? locationById(parentId) : null;
  return ok(res, {
    parent: publicLocation(parent),
    next_type: rows.length ? rows[0].type : null,
    items: rows.map((row) => publicLocation(row)),
  });
});

/** Nested tree for the admin editor and for preloading one division. */
locationRouter.get('/tree', (req, res) => {
  const parentId = req.query.parent_id ? String(req.query.parent_id) : null;
  const depth = Math.min(5, Math.max(1, Number(req.query.depth) || 1));
  const build = (id, level) => {
    const rows = childrenOf(id, { activeOnly: req.query.include_inactive !== '1' });
    if (level >= depth) return rows.map((row) => publicLocation(row));
    return rows.map((row) => ({ ...publicLocation(row), children: build(row.id, level + 1) }));
  };
  const roots = parentId
    ? [publicLocation(locationById(parentId))].filter(Boolean)
    : allLocations().filter((row) => !row.parent_id).map((row) => publicLocation(row));
  return ok(res, {
    items: parentId ? (roots[0] ? [{ ...roots[0], children: build(parentId, 1) }] : []) : roots.map((row) => ({ ...row, children: build(row.id, 1) })),
    total: allLocations().length,
  });
});

locationRouter.get('/search', (req, res) => {
  const { limit } = pageParams(req, { defaultLimit: 15, maxLimit: 40 });
  const q = String(req.query.q || '').trim().toLowerCase();
  if (q.length < 2) return ok(res, { items: [] });
  const type = req.query.type ? oneOf(String(req.query.type), LOCATION_TYPES, 'type') : null;
  const items = allLocations()
    .filter((row) => row.is_active !== 0)
    .filter((row) => !type || row.type === type)
    .filter((row) => row.name_en.toLowerCase().includes(q) || row.name_bn.includes(q))
    .slice(0, limit)
    .map((row) => ({ ...publicLocation(row), label: labelOf(row.id) }));
  return ok(res, { items });
});

locationRouter.get('/path', (req, res) => {
  const id = String(req.query.id || '');
  const lang = req.query.lang === 'en' ? 'en' : 'bn';
  const payload = locationPayload(id, lang);
  if (!payload) throw new HttpError(404, 'location_not_found');
  return ok(res, payload);
});

/** GPS: suggest the closest known area. Never stored unless the user confirms. */
locationRouter.get('/nearby', (req, res) => {
  const suggestion = nearestLocation(req.query.lat, req.query.lng);
  if (!suggestion) return ok(res, { suggestion: null });
  return ok(res, { suggestion });
});

/** Persist the user's own search location (separate from saved addresses). */
locationRouter.post('/select', requireAuth, (req, res) => {
  const locationId = str(req.body?.location_id, { max: 64, field: 'location_id' });
  const row = locationId ? locationById(locationId) : null;
  if (locationId && !row) throw new HttpError(400, 'location_not_found');
  const lat = req.body?.lat == null ? null : Number(req.body.lat);
  const lng = req.body?.lng == null ? null : Number(req.body.lng);
  run(
    'UPDATE users SET location_id=?, location_label=?, lat=COALESCE(?, lat), lng=COALESCE(?, lng) WHERE id=?',
    row ? row.id : null,
    row ? labelOf(row.id) : null,
    Number.isFinite(lat) ? lat : null,
    Number.isFinite(lng) ? lng : null,
    req.user.id
  );
  const saved = get('SELECT location_id, location_label, lat, lng FROM users WHERE id=?', req.user.id);
  return ok(res, { location: saved, chain: row ? locationPayload(row.id).chain : [] });
});

/* --------------------------------------------------------- admin: locations */

/* The tree is edited by admins from the panel, never by hardcoding:
   add / rename / disable divisions, districts, upazilas and areas, set the
   parent of each node, and search or reorder them. Parent-child mismatches and
   cycles are rejected so the picker can never show a district under a district. */
const TYPE_PARENT = {
  country: null,
  division: 'country',
  district: 'division',
  upazila: 'district',
  union: 'upazila',
  area: 'upazila',
};

export const adminLocationRouter = express.Router();

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/* Slugs must stay unique per (country, type): Bangladeshi names repeat a lot
   ("Sadar" upazila exists in many districts), so collide-safe fallbacks are used. */
function uniqueSlug(type, base, parentId) {
  const slug = slugify(base) || 'area';
  const taken = (candidate) =>
    Boolean(get('SELECT 1 FROM locations WHERE country_code=? AND type=? AND slug=?', 'BD', type, candidate));
  if (!taken(slug)) return slug;
  const parentName = parentId ? get('SELECT name_en FROM locations WHERE id=?', parentId)?.name_en : null;
  if (parentName) {
    const withParent = `${slug}-${slugify(parentName)}`.slice(0, 80);
    if (!taken(withParent)) return withParent;
  }
  for (let i = 0; i < 40; i += 1) {
    const candidate = `${slug}-${Math.random().toString(16).slice(2, 6)}`;
    if (!taken(candidate)) return candidate;
  }
  return `${slug}-${Date.now().toString(36)}`;
}

function auditLocation(req, action, id, before, after) {
  run(
    `INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id, before_data, after_data, ip)
     VALUES (?,?,?,?,?,?,?)`,
    req.user?.id || null,
    action,
    'locations',
    id,
    before ? JSON.stringify(before) : null,
    after ? JSON.stringify(after) : null,
    req.ip || null
  );
}

function pathLabel(id) {
  const chain = [];
  let node = id ? locationById(id) : null;
  let guard = 0;
  while (node && guard < 12) {
    chain.unshift(node.name_bn);
    node = node.parent_id ? locationById(node.parent_id) : null;
    guard += 1;
  }
  return chain.join(' › ');
}

function assertParent(type, parentId, selfId) {
  const expected = TYPE_PARENT[type];
  if (expected === null) {
    if (parentId) throw new HttpError(400, 'parent_not_allowed');
    return null;
  }
  if (!parentId) throw new HttpError(400, 'parent_required');
  const parent = locationById(parentId);
  if (!parent) throw new HttpError(404, 'parent_not_found');
  if (parent.type !== expected) {
    throw new HttpError(400, 'parent_type_mismatch');
  }
  /* A node may never be moved under itself or one of its own descendants. */
  if (selfId) {
    let node = parent;
    let guard = 0;
    while (node && guard < 12) {
      if (node.id === selfId) throw new HttpError(400, 'parent_cycle');
      node = node.parent_id ? locationById(node.parent_id) : null;
      guard += 1;
    }
  }
  return parent;
}

adminLocationRouter.get('/locations', requirePermission('content'), (req, res) => {
  const { limit, page, offset } = pageParams(req, { limit: 100 });
  const where = [];
  const params = [];
  if (req.query.q) {
    where.push('(name_bn LIKE ? OR name_en LIKE ? OR code LIKE ?)');
    const like = `%${String(req.query.q).trim()}%`;
    params.push(like, like, like);
  }
  if (req.query.type) {
    where.push('type=?');
    params.push(String(req.query.type));
  }
  if (req.query.parent_id) {
    where.push('parent_id=?');
    params.push(String(req.query.parent_id));
  }
  if (req.query.is_active === '0' || req.query.is_active === '1') {
    where.push('is_active=?');
    params.push(Number(req.query.is_active));
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = get(`SELECT COUNT(*) AS n FROM locations ${clause}`, ...params)?.n || 0;
  const items = all(
    `SELECT * FROM locations ${clause} ORDER BY sort_order ASC, name_en ASC LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset
  ).map((row) => ({
    ...row,
    path_bn: pathLabel(row.id),
    child_count: get('SELECT COUNT(*) AS n FROM locations WHERE parent_id=?', row.id)?.n || 0,
    parent_label: row.parent_id ? locationById(row.parent_id)?.name_bn || '' : '',
  }));
  return ok(res, { items, total, page, limit, levels: LOCATION_TYPES });
});

adminLocationRouter.post('/locations', requirePermission('content'), (req, res) => {
  const body = req.body || {};
  const type = oneOf(str(body.type, { max: 20, required: true, field: 'type' }), LOCATION_TYPES, 'type');
  const parentId = body.parent_id ? str(body.parent_id, { max: 64, field: 'parent_id' }) : null;
  assertParent(type, parentId, null);
  const nameBn = str(body.name_bn, { max: 120, required: true, field: 'name_bn' });
  const nameEn = str(body.name_en, { max: 120, required: true, field: 'name_en' });
  const id = run(
    `INSERT INTO locations (parent_id, country_code, type, name_bn, name_en, slug, code, lat, lng, is_active, sort_order)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    parentId,
    str(body.country_code, { max: 4 }) || 'BD',
    type,
    nameBn,
    nameEn,
    slugify(body.slug || nameEn) && uniqueSlug(type, body.slug || nameEn, parentId),
    str(body.code, { max: 30 }) || null,
    Number.isFinite(Number(body.lat)) && body.lat !== '' && body.lat != null ? Number(body.lat) : null,
    Number.isFinite(Number(body.lng)) && body.lng !== '' && body.lng != null ? Number(body.lng) : null,
    body.is_active === false || body.is_active === 0 ? 0 : 1,
    Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0
  ).lastInsertRowid;
  const row = get('SELECT * FROM locations WHERE rowid=?', id);
  auditLocation(req, 'locations.create', row.id, null, row);
  return ok(res, { item: { ...row, path_bn: pathLabel(row.id) } }, 201);
});

adminLocationRouter.patch('/locations/:id', requirePermission('content'), (req, res) => {
  const before = locationById(req.params.id);
  if (!before) throw new HttpError(404, 'not_found');
  const body = req.body || {};
  const type = body.type ? oneOf(str(body.type, { max: 20, field: 'type' }), LOCATION_TYPES, 'type') : before.type;
  const parentId = body.parent_id === undefined
    ? before.parent_id
    : body.parent_id
      ? str(body.parent_id, { max: 64, field: 'parent_id' })
      : null;
  assertParent(type, parentId, before.id);
  const values = {
    type,
    parent_id: parentId,
    name_bn: body.name_bn === undefined ? before.name_bn : str(body.name_bn, { max: 120, required: true, field: 'name_bn' }),
    name_en: body.name_en === undefined ? before.name_en : str(body.name_en, { max: 120, required: true, field: 'name_en' }),
    is_active: body.is_active === undefined ? before.is_active : body.is_active === false || body.is_active === 0 ? 0 : 1,
    sort_order: body.sort_order === undefined ? before.sort_order : Number(body.sort_order) || 0,
  };
  if (body.slug !== undefined) values.slug = slugify(body.slug) || before.slug;
  if (body.code !== undefined) values.code = str(body.code, { max: 30 }) || null;
  if (body.lat !== undefined) values.lat = body.lat === '' || body.lat == null ? null : Number(body.lat);
  if (body.lng !== undefined) values.lng = body.lng === '' || body.lng == null ? null : Number(body.lng);
  const columns = Object.keys(values);
  run(
    `UPDATE locations SET ${columns.map((c) => `${c}=?`).join(', ')}, updated_at=datetime('now') WHERE id=?`,
    ...columns.map((c) => values[c]),
    before.id
  );
  const after = locationById(before.id);
  auditLocation(req, 'locations.update', before.id, before, after);
  return ok(res, { item: { ...after, path_bn: pathLabel(after.id) } });
});

adminLocationRouter.delete('/locations/:id', requirePermission('content'), (req, res) => {
  const before = locationById(req.params.id);
  if (!before) throw new HttpError(404, 'not_found');
  const children = get('SELECT COUNT(*) AS n FROM locations WHERE parent_id=?', before.id)?.n || 0;
  if (children) throw new HttpError(409, 'has_children');
  run('DELETE FROM locations WHERE id=?', before.id);
  auditLocation(req, 'locations.delete', before.id, before, null);
  return ok(res, { deleted: true });
});
