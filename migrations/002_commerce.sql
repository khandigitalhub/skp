-- SKP commerce schema: shopping, services, classifieds, CPA, wallet, promotions, media.
-- All money columns are INTEGER minor units (poisha/cents) to keep the ledger exact.

CREATE TABLE IF NOT EXISTS banner_groups (
  group_key        TEXT PRIMARY KEY,
  title_en         TEXT NOT NULL,
  title_bn         TEXT NOT NULL,
  autoplay         INTEGER NOT NULL DEFAULT 1,
  interval_seconds INTEGER NOT NULL DEFAULT 5 CHECK (interval_seconds BETWEEN 1 AND 3600),
  transition       TEXT NOT NULL DEFAULT 'slide',
  show_dots        INTEGER NOT NULL DEFAULT 1,
  show_arrows      INTEGER NOT NULL DEFAULT 1,
  is_active        INTEGER NOT NULL DEFAULT 1,
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS banners (
  id               TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  group_key        TEXT NOT NULL REFERENCES banner_groups(group_key) ON DELETE CASCADE,
  title            TEXT,
  subtitle         TEXT,
  image_url        TEXT NOT NULL,
  mobile_image_url TEXT,
  alt_text         TEXT,
  cta_text         TEXT,
  target_url       TEXT,
  sort_order       INTEGER NOT NULL DEFAULT 0,
  starts_at        TEXT,
  ends_at          TEXT,
  is_active        INTEGER NOT NULL DEFAULT 1,
  impressions      INTEGER NOT NULL DEFAULT 0,
  clicks           INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_banners_group ON banners(group_key, sort_order);

CREATE TABLE IF NOT EXISTS shops (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  owner_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  slug         TEXT NOT NULL UNIQUE,
  description  TEXT DEFAULT '',
  logo_url     TEXT,
  cover_url    TEXT,
  address      TEXT,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','suspended','rejected')),
  commission_percent REAL NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  shop_id      TEXT REFERENCES shops(id) ON DELETE SET NULL,
  seller_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
  category_id  TEXT REFERENCES categories(id) ON DELETE SET NULL,
  title        TEXT NOT NULL,
  slug         TEXT,
  description  TEXT DEFAULT '',
  price        INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
  sale_price   INTEGER,
  stock_qty    INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  sku          TEXT,
  brand        TEXT,
  image_url    TEXT,
  images       TEXT NOT NULL DEFAULT '[]',
  rating       REAL NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  sold_count   INTEGER NOT NULL DEFAULT 0,
  delivery_fee INTEGER NOT NULL DEFAULT 0,
  is_featured  INTEGER NOT NULL DEFAULT 0,
  is_demo      INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('draft','pending','active','rejected','archived')),
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status, is_featured);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);

CREATE TABLE IF NOT EXISTS product_variants (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  product_id  TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  sku         TEXT,
  price       INTEGER,
  stock_qty   INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  is_active   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS carts (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id     TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cart_items (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  cart_id     TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  product_id  TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id  TEXT REFERENCES product_variants(id) ON DELETE SET NULL,
  qty         INTEGER NOT NULL DEFAULT 1 CHECK (qty > 0),
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (cart_id, product_id, variant_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id                TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  order_number      TEXT NOT NULL UNIQUE,
  buyer_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status            TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','confirmed','processing','shipped','delivered','completed','cancelled','returned','refunded','disputed')),
  payment_status    TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','pending','paid','failed','refunded')),
  payment_method    TEXT NOT NULL DEFAULT 'cod',
  currency          TEXT NOT NULL DEFAULT 'BDT',
  subtotal          INTEGER NOT NULL DEFAULT 0,
  discount          INTEGER NOT NULL DEFAULT 0,
  delivery_fee      INTEGER NOT NULL DEFAULT 0,
  tax               INTEGER NOT NULL DEFAULT 0,
  total             INTEGER NOT NULL DEFAULT 0,
  coupon_code       TEXT,
  address_snapshot  TEXT NOT NULL DEFAULT '{}',
  contact_snapshot  TEXT NOT NULL DEFAULT '{}',
  customer_note     TEXT,
  tracking_code     TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  order_id    TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id  TEXT REFERENCES products(id) ON DELETE SET NULL,
  seller_id   TEXT REFERENCES users(id) ON DELETE SET NULL,
  variant_id  TEXT,
  title       TEXT NOT NULL,
  image_url   TEXT,
  unit_price  INTEGER NOT NULL DEFAULT 0,
  qty         INTEGER NOT NULL DEFAULT 1,
  subtotal    INTEGER NOT NULL DEFAULT 0,
  commission  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS order_events (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  order_id    TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status      TEXT NOT NULL,
  note        TEXT,
  actor_id    TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  product_id  TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  delta       INTEGER NOT NULL,
  reason      TEXT NOT NULL,
  reference   TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payment_methods (
  method_key    TEXT PRIMARY KEY,
  label_en      TEXT NOT NULL,
  label_bn      TEXT NOT NULL,
  instructions_en TEXT DEFAULT '',
  instructions_bn TEXT DEFAULT '',
  kind          TEXT NOT NULL DEFAULT 'manual' CHECK (kind IN ('cod','manual','gateway')),
  is_active     INTEGER NOT NULL DEFAULT 1,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  config        TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS payment_attempts (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  order_id     TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method_key   TEXT NOT NULL,
  amount       INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending',
  reference    TEXT,
  note         TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS refunds (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  order_id    TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount      INTEGER NOT NULL,
  reason      TEXT,
  status      TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','approved','rejected','paid')),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS services (
  id             TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  provider_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id    TEXT REFERENCES categories(id) ON DELETE SET NULL,
  title          TEXT NOT NULL,
  description    TEXT DEFAULT '',
  starting_price INTEGER NOT NULL DEFAULT 0,
  price_unit     TEXT NOT NULL DEFAULT 'visit',
  service_area   TEXT NOT NULL DEFAULT '{}',
  image_url      TEXT,
  images         TEXT NOT NULL DEFAULT '[]',
  rating         REAL NOT NULL DEFAULT 0,
  rating_count   INTEGER NOT NULL DEFAULT 0,
  is_emergency   INTEGER NOT NULL DEFAULT 0,
  is_demo        INTEGER NOT NULL DEFAULT 0,
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('draft','pending','active','rejected','paused')),
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_services_status ON services(status, category_id);

CREATE TABLE IF NOT EXISTS provider_availability (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  provider_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  weekday     INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time  TEXT NOT NULL DEFAULT '09:00',
  end_time    TEXT NOT NULL DEFAULT '18:00',
  is_active   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS bookings (
  id               TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  booking_no       TEXT NOT NULL UNIQUE,
  customer_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_id       TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  provider_id      TEXT REFERENCES users(id) ON DELETE SET NULL,
  requested_at     TEXT,
  address_snapshot TEXT NOT NULL DEFAULT '{}',
  description      TEXT,
  photo_url        TEXT,
  quoted_price     INTEGER,
  final_price      INTEGER,
  status           TEXT NOT NULL DEFAULT 'requested'
                   CHECK (status IN ('requested','accepted','rejected','scheduled','in_progress','completed','cancelled','disputed')),
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_bookings_customer ON bookings(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_provider ON bookings(provider_id, status);

CREATE TABLE IF NOT EXISTS booking_events (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  booking_id  TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  status      TEXT NOT NULL,
  note        TEXT,
  actor_id    TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS listings (
  id             TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  listing_no     TEXT NOT NULL UNIQUE,
  owner_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id    TEXT REFERENCES categories(id) ON DELETE SET NULL,
  title          TEXT NOT NULL,
  description    TEXT DEFAULT '',
  condition      TEXT NOT NULL DEFAULT 'used' CHECK (condition IN ('new','like_new','used','for_parts')),
  asking_price   INTEGER NOT NULL DEFAULT 0,
  negotiable     INTEGER NOT NULL DEFAULT 1,
  location       TEXT NOT NULL DEFAULT '{}',
  contact_pref   TEXT NOT NULL DEFAULT 'chat' CHECK (contact_pref IN ('chat','phone','both')),
  images         TEXT NOT NULL DEFAULT '[]',
  views          INTEGER NOT NULL DEFAULT 0,
  is_featured    INTEGER NOT NULL DEFAULT 0,
  is_demo        INTEGER NOT NULL DEFAULT 0,
  status         TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('draft','pending','active','rejected','sold','expired','removed')),
  rejection_reason TEXT,
  expires_at     TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_listings_status ON listings(status, created_at DESC);

CREATE TABLE IF NOT EXISTS conversations (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  listing_id  TEXT REFERENCES listings(id) ON DELETE SET NULL,
  buyer_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (listing_id, buyer_id, seller_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body            TEXT NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS campaigns (
  id               TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  advertiser_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
  title            TEXT NOT NULL,
  description      TEXT DEFAULT '',
  campaign_type    TEXT NOT NULL DEFAULT 'lead_generation',
  payout_model     TEXT NOT NULL DEFAULT 'CPL' CHECK (payout_model IN ('CPL','CPA','CPS','CPC','CPI')),
  commission       INTEGER NOT NULL DEFAULT 0,
  budget           INTEGER,
  spent            INTEGER NOT NULL DEFAULT 0,
  countries        TEXT NOT NULL DEFAULT '["BD"]',
  allowed_traffic  TEXT NOT NULL DEFAULT '[]',
  rules            TEXT NOT NULL DEFAULT '{}',
  validation_days  INTEGER NOT NULL DEFAULT 7,
  requires_approval INTEGER NOT NULL DEFAULT 1,
  is_demo          INTEGER NOT NULL DEFAULT 0,
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('draft','pending','active','paused','rejected','completed')),
  starts_at        TEXT,
  ends_at          TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tracking_links (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  campaign_id  TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  promoter_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code         TEXT NOT NULL UNIQUE,
  sub_id       TEXT,
  clicks       INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (campaign_id, promoter_id)
);

CREATE TABLE IF NOT EXISTS campaign_clicks (
  id                TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  tracking_link_id  TEXT NOT NULL REFERENCES tracking_links(id) ON DELETE CASCADE,
  campaign_id       TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  promoter_id       TEXT NOT NULL,
  sub_id            TEXT,
  ip_hash           TEXT,
  ua_hash           TEXT,
  is_suspicious     INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_clicks_campaign ON campaign_clicks(campaign_id, created_at DESC);

CREATE TABLE IF NOT EXISTS campaign_leads (
  id                TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  campaign_id       TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  tracking_link_id  TEXT REFERENCES tracking_links(id) ON DELETE SET NULL,
  promoter_id       TEXT,
  lead_name         TEXT,
  lead_contact      TEXT,
  sub_id            TEXT,
  dedupe_key        TEXT NOT NULL UNIQUE,
  ip_hash           TEXT,
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  commission        INTEGER NOT NULL DEFAULT 0,
  rejection_reason  TEXT,
  reviewed_by       TEXT,
  reviewed_at       TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_leads_promoter ON campaign_leads(promoter_id, status);

CREATE TABLE IF NOT EXISTS wallet_accounts (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  currency    TEXT NOT NULL DEFAULT 'BDT',
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, currency)
);

CREATE TABLE IF NOT EXISTS wallet_ledger (
  id                 TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  wallet_account_id  TEXT NOT NULL REFERENCES wallet_accounts(id) ON DELETE CASCADE,
  entry_type         TEXT NOT NULL,
  bucket             TEXT NOT NULL DEFAULT 'available' CHECK (bucket IN ('available','pending','held','paid')),
  amount             INTEGER NOT NULL,
  reference_type     TEXT,
  reference_id       TEXT,
  description        TEXT,
  actor_id           TEXT,
  created_at         TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ledger_account ON wallet_ledger(wallet_account_id, created_at DESC);

CREATE TABLE IF NOT EXISTS withdrawals (
  id             TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount         INTEGER NOT NULL CHECK (amount > 0),
  method         TEXT NOT NULL,
  payout_details TEXT NOT NULL DEFAULT '{}',
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','paid')),
  reference      TEXT,
  admin_note     TEXT,
  reviewed_by    TEXT,
  reviewed_at    TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS offers (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  code         TEXT NOT NULL UNIQUE,
  title_en     TEXT NOT NULL,
  title_bn     TEXT NOT NULL,
  description_en TEXT DEFAULT '',
  description_bn TEXT DEFAULT '',
  kind         TEXT NOT NULL DEFAULT 'coupon' CHECK (kind IN ('coupon','voucher','cashback','referral')),
  discount_type TEXT NOT NULL DEFAULT 'percent' CHECK (discount_type IN ('percent','fixed')),
  value        INTEGER NOT NULL DEFAULT 0,
  min_order    INTEGER NOT NULL DEFAULT 0,
  user_id      TEXT REFERENCES users(id) ON DELETE CASCADE,
  usage_limit  INTEGER NOT NULL DEFAULT 100,
  used_count   INTEGER NOT NULL DEFAULT 0,
  is_active    INTEGER NOT NULL DEFAULT 1,
  starts_at    TEXT,
  expires_at   TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS offer_redemptions (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  offer_id    TEXT NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id    TEXT,
  amount      INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type  TEXT NOT NULL,
  target_id    TEXT NOT NULL,
  rating       INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      TEXT,
  status       TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('pending','published','hidden')),
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, target_type, target_id)
);

CREATE TABLE IF NOT EXISTS ad_campaigns (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  advertiser_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  title        TEXT NOT NULL,
  creative_url TEXT,
  destination_url TEXT,
  budget       INTEGER NOT NULL DEFAULT 0,
  spent        INTEGER NOT NULL DEFAULT 0,
  starts_at    TEXT,
  ends_at      TEXT,
  impressions  INTEGER NOT NULL DEFAULT 0,
  clicks       INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','paused','rejected','completed')),
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS media_assets (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  owner_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  url          TEXT NOT NULL,
  mime_type    TEXT NOT NULL,
  size_bytes   INTEGER NOT NULL DEFAULT 0,
  visibility   TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','private')),
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS integration_settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL DEFAULT '{}',
  configured  INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
