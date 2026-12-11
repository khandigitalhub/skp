-- SKP core schema: identity, access control, configuration, CMS, dynamic forms.
-- Every private table is protected by server-side authorization (see server/api/*).

CREATE TABLE IF NOT EXISTS users (
  id                    TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_code             TEXT UNIQUE,
  phone                 TEXT NOT NULL UNIQUE,
  password_hash         TEXT NOT NULL,
  full_name             TEXT NOT NULL DEFAULT '',
  email                 TEXT,
  country               TEXT NOT NULL DEFAULT 'BD',
  language              TEXT NOT NULL DEFAULT 'bn',
  avatar_url            TEXT,
  status                TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deleted')),
  is_admin              INTEGER NOT NULL DEFAULT 0,
  admin_role            TEXT,
  must_change_password  INTEGER NOT NULL DEFAULT 0,
  last_login_at         TEXT,
  created_at            TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at            TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);

CREATE TABLE IF NOT EXISTS sessions (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token  TEXT NOT NULL,
  ip          TEXT,
  user_agent  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS roles (
  role_key     TEXT PRIMARY KEY,
  name_en      TEXT NOT NULL,
  name_bn      TEXT NOT NULL,
  description  TEXT
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_key     TEXT NOT NULL REFERENCES roles(role_key),
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','suspended')),
  reason       TEXT,
  approved_by  TEXT REFERENCES users(id),
  approved_at  TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, role_key)
);

CREATE TABLE IF NOT EXISTS role_applications (
  id             TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_key       TEXT NOT NULL,
  form_key       TEXT,
  data           TEXT NOT NULL DEFAULT '{}',
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('draft','pending','approved','rejected','suspended')),
  rejection_reason TEXT,
  reviewed_by    TEXT REFERENCES users(id),
  reviewed_at    TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_role_apps_status ON role_applications(status, role_key);

CREATE TABLE IF NOT EXISTS admin_permissions (
  admin_role      TEXT NOT NULL,
  permission_key  TEXT NOT NULL,
  PRIMARY KEY (admin_role, permission_key)
);

CREATE TABLE IF NOT EXISTS site_settings (
  setting_key   TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL DEFAULT '{}',
  is_public     INTEGER NOT NULL DEFAULT 0,
  updated_by    TEXT REFERENCES users(id),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS feature_flags (
  module_key   TEXT PRIMARY KEY,
  label_en     TEXT NOT NULL,
  label_bn     TEXT NOT NULL,
  route        TEXT NOT NULL,
  icon         TEXT,
  enabled      INTEGER NOT NULL DEFAULT 1,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  config       TEXT NOT NULL DEFAULT '{}',
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS homepage_sections (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  section_key  TEXT NOT NULL,
  title_en     TEXT NOT NULL DEFAULT '',
  title_bn     TEXT NOT NULL DEFAULT '',
  subtitle_en  TEXT NOT NULL DEFAULT '',
  subtitle_bn  TEXT NOT NULL DEFAULT '',
  layout       TEXT NOT NULL DEFAULT 'grid',
  config       TEXT NOT NULL DEFAULT '{}',
  sort_order   INTEGER NOT NULL DEFAULT 0,
  is_active    INTEGER NOT NULL DEFAULT 1,
  is_system    INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  module_key   TEXT NOT NULL,
  parent_id    TEXT REFERENCES categories(id) ON DELETE SET NULL,
  name_en      TEXT NOT NULL,
  name_bn      TEXT NOT NULL,
  slug         TEXT NOT NULL,
  description  TEXT,
  icon         TEXT,
  image_url    TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  is_active    INTEGER NOT NULL DEFAULT 1,
  UNIQUE (module_key, slug)
);

CREATE TABLE IF NOT EXISTS translations (
  key         TEXT PRIMARY KEY,
  namespace   TEXT NOT NULL DEFAULT 'common',
  en          TEXT NOT NULL,
  bn          TEXT NOT NULL,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cms_pages (
  slug         TEXT PRIMARY KEY,
  title_en     TEXT NOT NULL,
  title_bn     TEXT NOT NULL,
  body_en      TEXT NOT NULL DEFAULT '',
  body_bn      TEXT NOT NULL DEFAULT '',
  is_active    INTEGER NOT NULL DEFAULT 1,
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS form_definitions (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  form_key     TEXT NOT NULL,
  module_key   TEXT NOT NULL DEFAULT 'common',
  stage        TEXT NOT NULL DEFAULT 'onboarding',
  role_key     TEXT,
  title_en     TEXT NOT NULL,
  title_bn     TEXT NOT NULL,
  description_en TEXT DEFAULT '',
  description_bn TEXT DEFAULT '',
  version      INTEGER NOT NULL DEFAULT 1,
  is_active    INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_forms_key ON form_definitions(form_key, is_active);

CREATE TABLE IF NOT EXISTS form_fields (
  id             TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  form_id        TEXT NOT NULL REFERENCES form_definitions(id) ON DELETE CASCADE,
  field_key      TEXT NOT NULL,
  type           TEXT NOT NULL DEFAULT 'text',
  label_en       TEXT NOT NULL,
  label_bn       TEXT NOT NULL,
  placeholder_en TEXT DEFAULT '',
  placeholder_bn TEXT DEFAULT '',
  help_en        TEXT DEFAULT '',
  help_bn        TEXT DEFAULT '',
  options        TEXT NOT NULL DEFAULT '[]',
  validation     TEXT NOT NULL DEFAULT '{}',
  conditional    TEXT NOT NULL DEFAULT '{}',
  visibility     TEXT NOT NULL DEFAULT 'private',
  step           INTEGER NOT NULL DEFAULT 1,
  sort_order     INTEGER NOT NULL DEFAULT 0,
  is_required    INTEGER NOT NULL DEFAULT 0,
  is_active      INTEGER NOT NULL DEFAULT 1,
  UNIQUE (form_id, field_key)
);

CREATE TABLE IF NOT EXISTS form_submissions (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  form_id      TEXT NOT NULL REFERENCES form_definitions(id),
  form_key     TEXT NOT NULL,
  form_version INTEGER NOT NULL DEFAULT 1,
  user_id      TEXT REFERENCES users(id) ON DELETE SET NULL,
  data         TEXT NOT NULL DEFAULT '{}',
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_form_submissions_user ON form_submissions(user_id, form_key);

-- Latest known value per user/field: lets later forms prefill instead of asking twice.
CREATE TABLE IF NOT EXISTS profile_values (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_key   TEXT NOT NULL,
  value       TEXT NOT NULL DEFAULT '',
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, field_key)
);

CREATE TABLE IF NOT EXISTS user_addresses (
  id            TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label         TEXT NOT NULL DEFAULT 'home',
  recipient     TEXT NOT NULL,
  phone         TEXT NOT NULL,
  alt_phone     TEXT,
  country       TEXT NOT NULL DEFAULT 'BD',
  division      TEXT,
  district      TEXT,
  thana         TEXT,
  area          TEXT,
  street        TEXT,
  postcode      TEXT,
  instructions  TEXT,
  lat           REAL,
  lng           REAL,
  is_default    INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_addresses_user ON user_addresses(user_id);

CREATE TABLE IF NOT EXISTS notifications (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title_en     TEXT NOT NULL,
  title_bn     TEXT NOT NULL,
  body_en      TEXT NOT NULL DEFAULT '',
  body_bn      TEXT NOT NULL DEFAULT '',
  link         TEXT,
  kind         TEXT NOT NULL DEFAULT 'system',
  is_read      INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel     TEXT NOT NULL,
  enabled     INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, channel)
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  ticket_no    TEXT UNIQUE,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject      TEXT NOT NULL,
  message      TEXT NOT NULL,
  category     TEXT NOT NULL DEFAULT 'general',
  priority     TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','pending','answered','resolved','closed')),
  assigned_to  TEXT REFERENCES users(id),
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS support_messages (
  id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  ticket_id   TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_id   TEXT REFERENCES users(id) ON DELETE SET NULL,
  is_staff    INTEGER NOT NULL DEFAULT 0,
  body        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reports (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  reporter_id  TEXT REFERENCES users(id) ON DELETE SET NULL,
  target_type  TEXT NOT NULL,
  target_id    TEXT NOT NULL,
  reason       TEXT NOT NULL,
  details      TEXT,
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewing','actioned','dismissed')),
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS blocks (
  user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, blocked_user_id)
);

CREATE TABLE IF NOT EXISTS user_consents (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL,
  granted     INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, kind)
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  action       TEXT NOT NULL,
  entity_type  TEXT NOT NULL,
  entity_id    TEXT,
  before_data  TEXT,
  after_data   TEXT,
  ip           TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON admin_audit_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS backup_jobs (
  id           TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  file_name    TEXT NOT NULL,
  size_bytes   INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'completed',
  created_by   TEXT REFERENCES users(id),
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rate_limit_events (
  bucket      TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_rate_bucket ON rate_limit_events(bucket, created_at);

CREATE TABLE IF NOT EXISTS schema_migrations (
  name        TEXT PRIMARY KEY,
  applied_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
