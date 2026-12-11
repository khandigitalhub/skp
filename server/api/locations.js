/**
 * Public location API: powers the homepage area picker, GPS suggestion and
 * every location-aware filter. Read-only except for saving the user's own
 * preferred search location.
 */
import express from 'express';
import { get, run } from '../db.js';
import { ok, pageParams } from '../lib/http.js';
import { requireAuth, str, oneOf, HttpError } from '../security.js';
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
