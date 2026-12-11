/**
 * SKP location service.
 *
 * One self-referencing tree (country -> division -> district -> upazila ->
 * union/area) powers search filtering, delivery coverage and every form. The
 * whole tree is small (a few thousand rows) so it is cached in memory for a
 * short TTL; admin writes call invalidateLocations() to refresh it immediately.
 */
import { all, get, run, newId } from './db.js';
import { slugify } from './lib/http.js';
import { BD_DIVISIONS, BD_AREAS } from './locations-data.js';

export const LOCATION_TYPES = ['country', 'division', 'district', 'upazila', 'union', 'area'];

/** Which child types are allowed under a parent type (guards bad hierarchies). */
export const CHILD_TYPES = {
  country: ['division'],
  division: ['district'],
  district: ['upazila'],
  upazila: ['union', 'area'],
  union: ['area'],
  area: [],
};

export const TYPE_LABEL = {
  country: { bn: 'দেশ', en: 'Country' },
  division: { bn: 'বিভাগ', en: 'Division' },
  district: { bn: 'জেলা', en: 'District' },
  upazila: { bn: 'উপজেলা / থানা', en: 'Upazila / Thana' },
  union: { bn: 'ইউনিয়ন', en: 'Union' },
  area: { bn: 'এলাকা / ওয়ার্ড', en: 'Area / Ward' },
};

let cache = { at: 0, rows: [], byId: new Map(), children: new Map() };
const TTL_MS = 60_000;

export function invalidateLocations() {
  cache = { at: 0, rows: [], byId: new Map(), children: new Map() };
}

function load({ activeOnly = false } = {}) {
  const fresh = Date.now() - cache.at < TTL_MS && cache.rows.length > 0;
  if (!fresh) {
    let rows = [];
    try {
      rows = all('SELECT * FROM locations ORDER BY sort_order, name_en');
    } catch (error) {
      // A missing table (pre-migration) must not take the site down.
      console.error('[SKP] locations unavailable', error.message);
      rows = [];
    }
    const byId = new Map();
    const children = new Map();
    for (const row of rows) {
      byId.set(row.id, row);
      const key = row.parent_id || null;
      if (!children.has(key)) children.set(key, []);
      children.get(key).push(row);
    }
    cache = { at: Date.now(), rows, byId, children };
  }
  if (!activeOnly) return cache;
  const activeIds = new Set(cache.rows.filter((row) => row.is_active !== 0).map((row) => row.id));
  return cache;
}

export function allLocations() {
  return load().rows;
}

export function locationById(id) {
  if (!id) return null;
  return load().byId.get(String(id)) || null;
}

export function childrenOf(parentId = null, { activeOnly = true, type = null } = {}) {
  const list = load().children.get(parentId ? String(parentId) : null) || [];
  return list.filter(
    (row) => (!activeOnly || row.is_active !== 0) && (!type || row.type === type)
  );
}

/** Root -> leaf chain, used for breadcrumbs, labels and address snapshots. */
export function chainOf(id) {
  const out = [];
  let row = locationById(id);
  let guard = 0;
  while (row && guard < 12) {
    out.unshift(row);
    row = row.parent_id ? locationById(row.parent_id) : null;
    guard += 1;
  }
  return out;
}

export function labelOf(id, lang = 'bn') {
  const chain = chainOf(id);
  if (!chain.length) return '';
  const parts = chain.filter((row) => row.type !== 'country');
  return parts.map((row) => (lang === 'en' ? row.name_en : row.name_bn)).join(', ');
}

/** Every id at or below `id` — the basis of "show results from this area". */
export function subtreeIds(id) {
  const root = locationById(id);
  if (!root) return [];
  const ids = [root.id];
  const queue = [root.id];
  let guard = 0;
  while (queue.length && guard < 20000) {
    const current = queue.shift();
    for (const child of load().children.get(current) || []) {
      ids.push(child.id);
      queue.push(child.id);
      guard += 1;
    }
  }
  return ids;
}

export function publicLocation(row, { lang = null } = {}) {
  if (!row) return null;
  const base = {
    id: row.id,
    parent_id: row.parent_id,
    type: row.type,
    type_label_bn: TYPE_LABEL[row.type]?.bn || row.type,
    type_label_en: TYPE_LABEL[row.type]?.en || row.type,
    name_bn: row.name_bn,
    name_en: row.name_en,
    lat: row.lat,
    lng: row.lng,
    is_active: row.is_active === 0 ? 0 : 1,
    sort_order: row.sort_order,
    country_code: row.country_code,
  };
  if (lang) base.label = lang === 'en' ? row.name_en : row.name_bn;
  return base;
}

export function locationPayload(id, lang = 'bn') {
  const chain = chainOf(id);
  if (!chain.length) return null;
  return {
    id: chain[chain.length - 1].id,
    label: labelOf(id, lang),
    chain: chain.map((row) => publicLocation(row, { lang })),
    by_type: Object.fromEntries(chain.map((row) => [row.type, row.id])),
  };
}

/**
 * SQL predicate that matches rows whose `column` sits inside the selected
 * location subtree. Returns `1=0` for an unknown id so a bad value never
 * silently widens the result set.
 */
export function locationClause(column, locationId) {
  if (!locationId) return { sql: '1=1', params: [] };
  const ids = subtreeIds(locationId);
  if (!ids.length) return { sql: '1=0', params: [] };
  return { sql: `${column} IN (${ids.map(() => '?').join(',')})`, params: ids };
}

/** Same idea for JSON coverage arrays (shop delivery area, provider area). */
export function coverageClause(column, locationId) {
  if (!locationId) return { sql: '1=1', params: [] };
  const ids = subtreeIds(locationId);
  if (!ids.length) return { sql: '1=0', params: [] };
  return {
    sql: `EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(${column}) THEN ${column} ELSE '[]' END) AS cov
             WHERE cov.value IN (${ids.map(() => '?').join(',')}))`,
    params: ids,
  };
}

/** Nearest district (then upazila) for a GPS fix — suggestion only. */
export function nearestLocation(lat, lng) {
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return null;
  const points = load().rows.filter(
    (row) => row.lat != null && row.lng != null && (row.type === 'district' || row.type === 'upazila')
  );
  let best = null;
  let bestDistance = Infinity;
  for (const row of points) {
    const dy = (Number(row.lat) - latNum) * 111;
    const dx = (Number(row.lng) - lngNum) * 111 * Math.cos((latNum * Math.PI) / 180);
    const distance = Math.sqrt(dx * dx + dy * dy);
    // Prefer the finer level when two candidates are almost equally close.
    const bias = row.type === 'upazila' ? 0.98 : 1;
    if (distance * bias < bestDistance) {
      best = row;
      bestDistance = distance * bias;
    }
  }
  if (!best) return null;
  return { ...locationPayload(best.id), distance_km: Math.round(bestDistance * 10) / 10 };
}

/** Frozen address snapshot: later admin edits never rewrite saved orders. */
export function addressSnapshot(ids = {}) {
  const pick = (id) => (id ? { id, name_bn: locationById(id)?.name_bn || '', name_en: locationById(id)?.name_en || '' } : null);
  const leaf = ids.area_id || ids.thana_id || ids.district_id || ids.division_id || ids.location_id || null;
  return {
    label_bn: labelOf(leaf, 'bn'),
    label_en: labelOf(leaf, 'en'),
    division: pick(ids.division_id),
    district: pick(ids.district_id),
    thana: pick(ids.thana_id),
    area: pick(ids.area_id),
    captured_at: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ seeding */

/* The slug index is unique per (country, type, slug) because a public URL must
   be stable. Bangladesh really does repeat names ("Sadar" upazila exists in many
   districts), so a colliding slug gets its parent name appended, then a short
   suffix as a last resort. */
function uniqueSlug(type, nameEn, parentId) {
  const base = slugify(nameEn, 'area');
  const taken = (candidate) =>
    Boolean(get('SELECT 1 FROM locations WHERE country_code=? AND type=? AND slug=?', 'BD', type, candidate));
  if (!taken(base)) return base;
  const parentName = parentId ? get('SELECT name_en FROM locations WHERE id=?', parentId)?.name_en : null;
  if (parentName) {
    const withParent = `${base}-${slugify(parentName, 'area')}`.slice(0, 80);
    if (!taken(withParent)) return withParent;
  }
  for (let i = 0; i < 40; i += 1) {
    const candidate = `${base}-${Math.random().toString(16).slice(2, 6)}`;
    if (!taken(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

function ensureLocation(parentId, type, nameEn, nameBn, { lat = null, lng = null, code = null, sortOrder = 0 } = {}) {
  const existing = parentId
    ? get('SELECT id FROM locations WHERE parent_id=? AND type=? AND name_en=?', parentId, type, nameEn)
    : get('SELECT id FROM locations WHERE parent_id IS NULL AND type=? AND name_en=?', type, nameEn);
  if (existing) return existing.id;
  const id = newId();
  run(
    `INSERT INTO locations (id, parent_id, country_code, type, name_bn, name_en, slug, code, lat, lng, sort_order)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    id, parentId, 'BD', type, nameBn, nameEn, uniqueSlug(type, nameEn, parentId), code, lat, lng, sortOrder
  );
  return id;
}

/** Idempotent: safe to run on every boot, and never overwrites admin edits. */
export function seedLocations() {
  const countryId = ensureLocation(null, 'country', 'Bangladesh', 'বাংলাদেশ', { code: 'BD', sortOrder: 0 });
  let created = 0;
  const before = get('SELECT COUNT(*) AS c FROM locations').c;
  for (const [divEn, divBn, divLat, divLng, districts] of BD_DIVISIONS) {
    const divId = ensureLocation(countryId, 'division', divEn, divBn, { lat: divLat, lng: divLng });
    for (const [distEn, distBn, distLat, distLng, upazilas] of districts) {
      const distId = ensureLocation(divId, 'district', distEn, distBn, { lat: distLat, lng: distLng });
      for (const [upEn, upBn] of upazilas) {
        ensureLocation(distId, 'upazila', upEn, upBn, { lat: distLat, lng: distLng });
      }
    }
  }
  for (const [divEn, distEn, upEn, areas] of BD_AREAS) {
    const div = get("SELECT id FROM locations WHERE type='division' AND name_en=?", divEn);
    const dist = div && get("SELECT id FROM locations WHERE type='district' AND name_en=? AND parent_id=?", distEn, div.id);
    const up = dist && get("SELECT id FROM locations WHERE type='upazila' AND name_en=? AND parent_id=?", upEn, dist.id);
    if (!up) continue;
    for (const [areaEn, areaBn] of areas) {
      ensureLocation(up.id, 'area', areaEn, areaBn, { lat: dist.lat, lng: dist.lng });
    }
  }
  invalidateLocations();
  created = get('SELECT COUNT(*) AS c FROM locations').c - before;
  return { created, total: before + created };
}

/** Resolve "Dhaka/Mohammadpur" style references used by the demo seed. */
export function findLocation({ division, district, upazila, area } = {}) {
  let parent = null;
  const step = (type, nameEn) => {
    if (!nameEn) return null;
    const row = parent
      ? get('SELECT * FROM locations WHERE type=? AND name_en=? AND parent_id=?', type, nameEn, parent.id)
      : get('SELECT * FROM locations WHERE type=? AND name_en=?', type, nameEn);
    if (row) parent = row;
    return row;
  };
  const div = step('division', division);
  const dist = step('district', district);
  const up = step('upazila', upazila);
  const ar = step('area', area);
  return ar || up || dist || div || null;
}
