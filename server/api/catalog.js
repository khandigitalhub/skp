import express from 'express';
import { all, get } from '../db.js';
import { intOr, HttpError, oneOf, jsonObject } from '../security.js';
import { ok, pageParams, paged, parseJsonField, publicSettings, moduleEnabled } from '../lib/http.js';
import { locationClause, coverageClause, locationById, labelOf } from '../locations.js';
import { loadTranslations } from '../i18n.js';
import { integrationStatus } from '../services/notify.js';

export const catalogRouter = express.Router();

/* Module keys are never hard-coded: the Admin can add a module in the control
   centre, so the public site derives the list from feature_flags + categories. */
function moduleKeys() {
  const keys = all('SELECT module_key FROM feature_flags ORDER BY sort_order').map((row) => row.module_key);
  for (const row of all('SELECT DISTINCT module_key FROM categories')) {
    if (!keys.includes(row.module_key)) keys.push(row.module_key);
  }
  return keys;
}

function categoryTree(moduleKey) {
  const rows = all(
    'SELECT * FROM categories WHERE module_key=? AND is_active=1 ORDER BY sort_order, name_en',
    moduleKey
  );
  const roots = rows.filter((row) => !row.parent_id);
  return roots.map((root) => ({
    ...root,
    children: rows.filter((row) => row.parent_id === root.id),
  }));
}

/* Banner reads are defensive on purpose: a single malformed row (bad schedule,
   missing image, admin typo) must never break the whole homepage payload. */
function activeBanners(groupKey) {
  const key = typeof groupKey === 'string' && groupKey ? groupKey : 'hero';
  let rows = [];
  try {
    rows = all(
      `SELECT * FROM banners
        WHERE group_key=? AND is_active=1
          AND (starts_at IS NULL OR starts_at = '' OR starts_at <= datetime('now'))
          AND (ends_at IS NULL OR ends_at = '' OR ends_at >= datetime('now'))
        ORDER BY sort_order, created_at`,
      key
    );
  } catch (error) {
    console.error('[SKP] banner query failed', key, error.message);
    return [];
  }
  return rows.filter((row) => row && typeof row === 'object' && row.is_active !== 0);
}

/* Always answers with the same shape: { group_key, items: [] }. The client can
   therefore treat every placement as an array without special cases. */
export function bannerGroup(groupKey) {
  const key = typeof groupKey === 'string' && groupKey ? groupKey : 'hero';
  const group = get('SELECT * FROM banner_groups WHERE group_key=?', key);
  return { ...(group || { group_key: key, is_active: 1 }), group_key: key, items: activeBanners(key) };
}

/* Seed data and the Admin builder have used different names for the same
   section over time (categories vs main_categories, hot_offers vs hot_products).
   Normalising the key here means every existing database renders correctly and
   the client only ever sees canonical keys. */
const SECTION_ALIASES = {
  categories: 'main_categories',
  category_grid: 'main_categories',
  main_categories: 'main_categories',
  hero: 'hero_slider',
  hero_banner: 'hero_slider',
  hero_slider: 'hero_slider',
  hot_offers: 'hot_products',
  hot_products: 'hot_products',
  popular_products: 'hot_products',
  featured_business: 'featured_businesses',
  featured_businesses: 'featured_businesses',
  special_offer: 'special_offers',
  special_offers: 'special_offers',
  slim_ad: 'slim_ad',
  slim_banner: 'slim_ad',
  cpa_promotions: 'cpa_promotions',
  popular_services: 'popular_services',
};

export function canonicalSectionKey(key) {
  const value = String(key || '').trim().toLowerCase();
  return SECTION_ALIASES[value] || value;
}

function productCard(row) {
  return {
    ...row,
    images: parseJsonField(row.images, []),
  };
}

catalogRouter.get('/bootstrap', (req, res) => {
  const lang = oneOf(String(req.query.lang || 'bn'), ['bn', 'en'], 'lang');
  const modules = all('SELECT * FROM feature_flags ORDER BY sort_order');
  const hero = bannerGroup('hero');
  return ok(res, {
    lang,
    settings: publicSettings(),
    modules,
    integrations: integrationStatus(),
    categories: Object.fromEntries(moduleKeys().map((key) => [key, categoryTree(key)])),
    banners: {
      hero,
      slim_ad: bannerGroup('slim_ad'),
      featured: bannerGroup('featured'),
    },
    sections: all(
      'SELECT * FROM homepage_sections WHERE is_active=1 ORDER BY sort_order'
    ).map((section) => ({ ...section, config: parseJsonField(section.config, {}) })),
    payment_methods: all('SELECT method_key, label_en, label_bn, instructions_en, instructions_bn, kind FROM payment_methods WHERE is_active=1 ORDER BY sort_order'),
    translations: loadTranslations(lang),
  });
});

/** Homepage is fully data-driven so the Admin builder can add/reorder/hide sections. */
catalogRouter.get('/categories', (req, res) => {
  const requested = req.query.module ? oneOf(String(req.query.module), moduleKeys(), 'module') : null;
  const categories = {};
  for (const key of moduleKeys()) {
    if (!requested || requested === key) categories[key] = categoryTree(key);
  }
  return ok(res, {
    modules: all('SELECT * FROM feature_flags ORDER BY sort_order'),
    categories,
    items: requested ? categories[requested] : Object.values(categories).flat(),
  });
});

catalogRouter.get('/home', (req, res) => {
  const sections = all('SELECT * FROM homepage_sections WHERE is_active=1 ORDER BY sort_order');
  /* Homepage sections follow the visitor's chosen area. A section that has no
     row in that area still renders its heading, never an error. */
  const areaId = req.query.location ? String(req.query.location) : '';
  const svcIn = locationClause('s.location_id', areaId);
  const svcCov = coverageClause('s.coverage', areaId);
  const shopIn = locationClause('sh.location_id', areaId);
  const shopCov = coverageClause('sh.coverage', areaId);
  const businessIn = locationClause('s.location_id', areaId);
  const businessCov = coverageClause('s.coverage', areaId);
  const campaignIn = locationClause('cl.location_id', areaId);
  const payload = [];
  const seen = new Set();
  for (const section of sections) {
    const key = canonicalSectionKey(section.section_key);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const config = parseJsonField(section.config, {});
    const limit = intOr(config.limit, 8, { min: 1, max: 24 });
    const base = {
      section_key: key,
      raw_key: section.section_key,
      title_en: section.title_en,
      title_bn: section.title_bn,
      subtitle_en: section.subtitle_en,
      subtitle_bn: section.subtitle_bn,
      layout: section.layout,
      config,
    };
    if (key === 'hero_slider') {
      payload.push({ ...base, banners: activeBanners(typeof config.banner_group === 'string' ? config.banner_group : 'hero') });
    } else if (key === 'main_categories') {
      payload.push({
        ...base,
        modules: all('SELECT * FROM feature_flags WHERE enabled=1 ORDER BY sort_order'),
        categories: Object.fromEntries(moduleKeys().map((key) => [key, categoryTree(key)])),
      });
    } else if (key === 'popular_services') {
      payload.push({
        ...base,
        items: all(
          `SELECT s.*, c.name_en AS category_en, c.name_bn AS category_bn, u.full_name AS provider_name
             FROM services s JOIN categories c ON c.id=s.category_id LEFT JOIN users u ON u.id=s.provider_id
            WHERE s.status='active' ${areaId ? `AND (${svcIn.sql} OR ${svcCov.sql})` : ''}
            ORDER BY s.rating DESC, s.id DESC LIMIT ?`,
          ...(areaId ? [...svcIn.params, ...svcCov.params] : []),
          limit
        ),
      });
    } else if (key === 'hot_products' || key === 'special_offers') {
      const where = key === 'special_offers' ? 'AND p.sale_price IS NOT NULL AND p.sale_price > 0' : '';
      const areaFilter = areaId ? `AND (${shopIn.sql} OR ${shopCov.sql})` : '';
      payload.push({
        ...base,
        items: all(
          `SELECT p.*, sh.name AS shop_name FROM products p LEFT JOIN shops sh ON sh.id=p.shop_id
            WHERE p.status='active' ${where} ${areaFilter}
            ORDER BY ${key === 'special_offers' ? 'p.sale_price' : 'p.sold_count DESC, p.rating DESC'} LIMIT ?`,
          ...(areaId ? [...shopIn.params, ...shopCov.params] : []),
          limit
        ).map(productCard),
        banners: activeBanners(key === 'special_offers' ? 'special_offers' : 'product_promotions'),
      });
    } else if (key === 'featured_businesses') {
      payload.push({
        ...base,
        items: all(
          `SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.shop_id=s.id AND p.status='active') AS product_count
             FROM shops s WHERE s.status='active' ${areaId ? `AND (${businessIn.sql} OR ${businessCov.sql})` : ''}
            ORDER BY product_count DESC LIMIT ?`,
          ...(areaId ? [...businessIn.params, ...businessCov.params] : []),
          limit
        ),
        banners: activeBanners('featured_business'),
      });
    } else if (key === 'slim_ad') {
      payload.push({ ...base, banners: activeBanners(typeof config.banner_group === 'string' ? config.banner_group : 'slim_ad') });
    } else if (key === 'cpa_promotions') {
      const areaFilter = areaId
        ? `AND (NOT EXISTS (SELECT 1 FROM campaign_locations cl WHERE cl.campaign_id=c.id)
             OR EXISTS (SELECT 1 FROM campaign_locations cl WHERE cl.campaign_id=c.id AND ${campaignIn.sql}))`
        : '';
      payload.push({
        ...base,
        items: all(
          `SELECT c.id, c.title, c.description, c.commission, c.payout_model, c.campaign_type
             FROM campaigns c WHERE c.status='active' ${areaFilter}
            ORDER BY c.commission DESC LIMIT ?`,
          ...(areaId ? campaignIn.params : []),
          limit
        ),
      });
    } else {
      payload.push({ ...base, items: [] });
    }
  }
  /* The hero slider is mandatory: older databases have no hero_slider row, so
     the group is synthesised from the hero banner group instead of rendering
     a homepage without its main visual. */
  if (!seen.has('hero_slider')) {
    payload.unshift({
      section_key: 'hero_slider',
      raw_key: 'hero_slider',
      title_en: 'Hero Slider',
      title_bn: 'হিরো স্লাইডার',
      subtitle_en: '',
      subtitle_bn: '',
      layout: 'banner',
      config: { interval_seconds: 5000 },
      banners: activeBanners('hero'),
    });
  }
  return ok(res, {
    sections: payload,
    banners: {
      hero: bannerGroup('hero'),
      slim_ad: bannerGroup('slim_ad'),
      featured: bannerGroup('featured_business'),
    },
  });
});

/* ----------------------------------------------------------------- products */

catalogRouter.get('/products', (req, res) => {
  const { limit, page, offset } = pageParams(req);
  const where = ["p.status='active'"];
  const params = [];
  if (req.query.q) {
    where.push('(p.title LIKE ? OR p.description LIKE ? OR p.brand LIKE ?)');
    const like = `%${String(req.query.q).slice(0, 60)}%`;
    params.push(like, like, like);
  }
  if (req.query.category) {
    where.push('(p.category_id=? OR p.category_id IN (SELECT id FROM categories WHERE parent_id=?))');
    params.push(req.query.category, req.query.category);
  }
  if (req.query.shop) {
    where.push('p.shop_id=?');
    params.push(req.query.shop);
  }
  if (req.query.offers === '1') where.push('p.sale_price IS NOT NULL AND p.sale_price > 0');
  /* Location filter: a product is available in an area when its shop sits in
     that area (or a parent of it) or when the shop explicitly delivers there. */
  if (req.query.location) {
    const inArea = locationClause('sh.location_id', String(req.query.location));
    const covers = coverageClause('sh.coverage', String(req.query.location));
    where.push(`(${inArea.sql} OR ${covers.sql})`);
    params.push(...inArea.params, ...covers.params);
  }
  const order = {
    newest: 'p.created_at DESC',
    price_asc: 'COALESCE(p.sale_price, p.price) ASC',
    price_desc: 'COALESCE(p.sale_price, p.price) DESC',
    popular: 'p.sold_count DESC, p.rating DESC',
  }[String(req.query.sort || 'popular')] || 'p.sold_count DESC';
  const clause = `WHERE ${where.join(' AND ')}`;
  const rows = all(
    `SELECT p.*, sh.name AS shop_name FROM products p LEFT JOIN shops sh ON sh.id=p.shop_id
     ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset
  ).map(productCard);
  const total = get(`SELECT COUNT(*) AS c FROM products p ${clause}`, ...params).c;
  return paged(res, rows, total, { page, limit });
});

catalogRouter.get('/products/:id', (req, res) => {
  const product = get(
    `SELECT p.*, sh.name AS shop_name, sh.id AS shop_id, sh.logo_url AS shop_logo, u.full_name AS seller_name
       FROM products p LEFT JOIN shops sh ON sh.id=p.shop_id LEFT JOIN users u ON u.id=p.seller_id
      WHERE p.id=?`,
    req.params.id
  );
  if (!product || product.status !== 'active') throw new HttpError(404, 'product_not_found');
  return ok(res, {
    product: productCard(product),
    variants: all('SELECT * FROM product_variants WHERE product_id=? AND is_active=1', product.id),
    reviews: all(
      `SELECT r.*, u.full_name FROM reviews r LEFT JOIN users u ON u.id=r.user_id
        WHERE r.target_type='product' AND r.target_id=? AND r.status='visible' ORDER BY r.id DESC LIMIT 20`,
      product.id
    ),
    related: all(
      "SELECT * FROM products WHERE status='active' AND category_id=? AND id<>? ORDER BY sold_count DESC LIMIT 6",
      product.category_id,
      product.id
    ).map(productCard),
  });
});

catalogRouter.get('/shops/:id', (req, res) => {
  const shop = get('SELECT * FROM shops WHERE id=? AND status=?', req.params.id, 'active');
  if (!shop) throw new HttpError(404, 'shop_not_found');
  return ok(res, {
    shop,
    products: all("SELECT * FROM products WHERE shop_id=? AND status='active' ORDER BY id DESC LIMIT 40", shop.id).map(productCard),
  });
});

/* ----------------------------------------------------------------- services */

catalogRouter.get('/services', (req, res) => {
  const { limit, page, offset } = pageParams(req);
  const where = ["s.status='active'"];
  const params = [];
  if (req.query.q) {
    where.push('(s.title LIKE ? OR s.description LIKE ?)');
    params.push(`%${req.query.q}%`, `%${req.query.q}%`);
  }
  if (req.query.category) {
    where.push('s.category_id=?');
    params.push(req.query.category);
  }
  if (req.query.location) {
    const inArea = locationClause('s.location_id', String(req.query.location));
    const covers = coverageClause('s.coverage', String(req.query.location));
    where.push(`(${inArea.sql} OR ${covers.sql})`);
    params.push(...inArea.params, ...covers.params);
  }
  const clause = `WHERE ${where.join(' AND ')}`;
  const rows = all(
    `SELECT s.*, c.name_en AS category_en, c.name_bn AS category_bn, u.full_name AS provider_name, u.phone AS provider_phone
       FROM services s JOIN categories c ON c.id=s.category_id LEFT JOIN users u ON u.id=s.provider_id
      ${clause} ORDER BY s.is_emergency DESC, s.rating DESC LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset
  );
  const total = get(`SELECT COUNT(*) AS c FROM services s ${clause}`, ...params).c;
  return paged(res, rows, total, { page, limit });
});

catalogRouter.get('/services/:id', (req, res) => {
  const service = get(
    `SELECT s.*, c.name_en AS category_en, c.name_bn AS category_bn, u.full_name AS provider_name
       FROM services s JOIN categories c ON c.id=s.category_id LEFT JOIN users u ON u.id=s.provider_id
      WHERE s.id=?`,
    req.params.id
  );
  if (!service || service.status !== 'active') throw new HttpError(404, 'service_not_found');
  const provider = get('SELECT id, full_name, phone, created_at FROM users WHERE id=?', service.provider_id);
  return ok(res, {
    service,
    provider: provider ? { ...provider, phone: provider.phone } : null,
    availability: all('SELECT * FROM provider_availability WHERE provider_id=? AND is_active=1', service.provider_id),
    reviews: all(
      `SELECT r.*, u.full_name FROM reviews r LEFT JOIN users u ON u.id=r.user_id
        WHERE r.target_type='service' AND r.target_id=? AND r.status='visible' ORDER BY r.id DESC LIMIT 20`,
      service.id
    ),
  });
});

/* ---------------------------------------------------------------- classifieds */

catalogRouter.get('/listings', (req, res) => {
  const { limit, page, offset } = pageParams(req);
  const where = ["l.status='active'"];
  const params = [];
  if (req.query.q) {
    where.push('(l.title LIKE ? OR l.description LIKE ?)');
    params.push(`%${req.query.q}%`, `%${req.query.q}%`);
  }
  if (req.query.category) {
    where.push('l.category_id=?');
    params.push(req.query.category);
  }
  if (req.query.condition) {
    where.push('l.condition=?');
    params.push(req.query.condition);
  }
  if (req.query.location) {
    const inArea = locationClause('l.location_id', String(req.query.location));
    where.push(inArea.sql);
    params.push(...inArea.params);
  }
  const clause = `WHERE ${where.join(' AND ')}`;
  const rows = all(
    `SELECT l.*, c.name_en AS category_en, c.name_bn AS category_bn
       FROM listings l LEFT JOIN categories c ON c.id=l.category_id
      ${clause} ORDER BY l.is_featured DESC, l.created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset
  ).map((row) => ({ ...row, images: parseJsonField(row.images, []) }));
  const total = get(`SELECT COUNT(*) AS c FROM listings l ${clause}`, ...params).c;
  return paged(res, rows, total, { page, limit });
});

catalogRouter.get('/listings/:id', (req, res) => {
  const listing = get(
    `SELECT l.*, c.name_en AS category_en, c.name_bn AS category_bn FROM listings l
       LEFT JOIN categories c ON c.id=l.category_id WHERE l.id=?`,
    req.params.id
  );
  if (!listing || listing.status !== 'active') throw new HttpError(404, 'listing_not_found');
  // Contact privacy: only a verified logged-in user sees the number.
  const canSeeContact = Boolean(req.user);
  return ok(res, {
    listing: {
      ...listing,
      images: parseJsonField(listing.images, []),
      contact: canSeeContact ? get('SELECT phone FROM users WHERE id=?', listing.owner_id)?.phone || null : null,
    },
    contact_visible: canSeeContact,
  });
});

/* --------------------------------------------------------------- CPA campaigns */

catalogRouter.get('/campaigns', (req, res) => {
  const { limit, page, offset } = pageParams(req);
  const where = ["c.status='active'"];
  const params = [];
  if (req.query.q) {
    where.push('(c.title LIKE ? OR c.description LIKE ?)');
    params.push(`%${req.query.q}%`, `%${req.query.q}%`);
  }
  /* Campaigns without any target row are country-wide and stay visible. */
  if (req.query.location) {
    const inArea = locationClause('cl.location_id', String(req.query.location));
    where.push(
      `(NOT EXISTS (SELECT 1 FROM campaign_locations cl WHERE cl.campaign_id=c.id)
        OR EXISTS (SELECT 1 FROM campaign_locations cl WHERE cl.campaign_id=c.id AND ${inArea.sql}))`
    );
    params.push(...inArea.params);
  }
  const clause = `WHERE ${where.join(' AND ')}`;
  const rows = all(
    `SELECT c.id, c.title, c.description, c.campaign_type, c.payout_model, c.commission, c.budget, c.spent,
            c.countries, c.validation_days, c.requires_approval, c.is_demo, c.status, c.created_at
       FROM campaigns c ${clause} ORDER BY c.commission DESC LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset
  );
  const total = get(`SELECT COUNT(*) AS c FROM campaigns c ${clause}`, ...params).c;
  return paged(res, rows, total, { page, limit });
});

catalogRouter.get('/campaigns/:id', (req, res) => {
  const campaign = get("SELECT * FROM campaigns WHERE id=? AND status='active'", req.params.id);
  if (!campaign) throw new HttpError(404, 'campaign_not_found');
  return ok(res, {
    campaign: {
      ...campaign,
      countries: parseJsonField(campaign.countries, []),
      allowed_traffic: parseJsonField(campaign.allowed_traffic, []),
      rules: campaign.rules || '',
    },
  });
});

/* ------------------------------------------------------------------- content */

catalogRouter.get('/pages/:slug', (req, res) => {
  const page = get('SELECT * FROM cms_pages WHERE slug=? AND is_active=1', req.params.slug);
  if (!page) throw new HttpError(404, 'page_not_found');
  return ok(res, { page });
});

catalogRouter.get('/offers', (req, res) => {
  return ok(res, {
    items: all(
      `SELECT code, title_en, title_bn, description_en, description_bn, kind, discount_type, value, min_order, expires_at
         FROM offers WHERE is_active=1 AND (expires_at IS NULL OR expires_at >= datetime('now'))
        ORDER BY id DESC LIMIT 20`
    ),
  });
});

catalogRouter.get('/modules', (req, res) => {
  return ok(res, {
    items: all('SELECT * FROM feature_flags ORDER BY sort_order').map((row) => ({
      ...row,
      enabled: Boolean(row.enabled),
      config: jsonObject(row.config, {}),
    })),
  });
});

export { moduleEnabled };
