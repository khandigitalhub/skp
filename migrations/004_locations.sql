-- SKP location system: a self-referencing location tree
-- (country -> division -> district -> upazila/thana -> union/ward/area)
-- plus location references on every entity that is searched by area.
-- Saved addresses keep their legacy text columns AND a snapshot JSON so an
-- admin edit or deactivation of a location never rewrites an existing order.

CREATE TABLE IF NOT EXISTS locations (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  parent_id    TEXT REFERENCES locations(id) ON DELETE RESTRICT,
  country_code TEXT NOT NULL DEFAULT 'BD',
  type         TEXT NOT NULL CHECK (type IN ('country','division','district','upazila','union','area')),
  name_bn      TEXT NOT NULL,
  name_en      TEXT NOT NULL,
  slug         TEXT,
  code         TEXT,
  lat          REAL,
  lng          REAL,
  is_active    INTEGER NOT NULL DEFAULT 1,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_locations_parent ON locations(parent_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_locations_type ON locations(type, country_code, is_active);
CREATE INDEX IF NOT EXISTS idx_locations_name ON locations(name_en, name_bn);
CREATE UNIQUE INDEX IF NOT EXISTS idx_locations_slug ON locations(country_code, type, slug) WHERE slug IS NOT NULL;

-- User's saved/current location (separate from delivery and service addresses).
ALTER TABLE users ADD COLUMN location_id TEXT;
ALTER TABLE users ADD COLUMN location_label TEXT;
ALTER TABLE users ADD COLUMN lat REAL;
ALTER TABLE users ADD COLUMN lng REAL;

-- Addresses keep human readable text + structured ids + a frozen snapshot.
ALTER TABLE user_addresses ADD COLUMN location_id TEXT;
ALTER TABLE user_addresses ADD COLUMN division_id TEXT;
ALTER TABLE user_addresses ADD COLUMN district_id TEXT;
ALTER TABLE user_addresses ADD COLUMN thana_id TEXT;
ALTER TABLE user_addresses ADD COLUMN area_id TEXT;
ALTER TABLE user_addresses ADD COLUMN snapshot TEXT NOT NULL DEFAULT '{}';

-- Sellers: shop base location plus delivery coverage (JSON array of location ids).
ALTER TABLE shops ADD COLUMN location_id TEXT;
ALTER TABLE shops ADD COLUMN coverage TEXT NOT NULL DEFAULT '[]';
ALTER TABLE shops ADD COLUMN lat REAL;
ALTER TABLE shops ADD COLUMN lng REAL;
CREATE INDEX IF NOT EXISTS idx_shops_location ON shops(location_id);

-- Service providers: base area + service area (JSON array of location ids).
ALTER TABLE services ADD COLUMN location_id TEXT;
ALTER TABLE services ADD COLUMN coverage TEXT NOT NULL DEFAULT '[]';
ALTER TABLE services ADD COLUMN lat REAL;
ALTER TABLE services ADD COLUMN lng REAL;
CREATE INDEX IF NOT EXISTS idx_services_location ON services(location_id);

-- Buy & sell listings.
ALTER TABLE listings ADD COLUMN location_id TEXT;
ALTER TABLE listings ADD COLUMN lat REAL;
ALTER TABLE listings ADD COLUMN lng REAL;
CREATE INDEX IF NOT EXISTS idx_listings_location ON listings(location_id);

-- Orders and bookings keep a frozen snapshot, so later location edits are safe.
ALTER TABLE orders ADD COLUMN delivery_location_id TEXT;
ALTER TABLE bookings ADD COLUMN location_id TEXT;

-- CPA campaigns can target a set of locations (empty = country wide).
CREATE TABLE IF NOT EXISTS campaign_locations (
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  PRIMARY KEY (campaign_id, location_id)
);
