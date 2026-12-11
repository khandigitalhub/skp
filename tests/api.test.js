/* SKP end-to-end API tests.
   Runs against a throw-away SQLite database in the OS temp dir, boots the real
   Express app and exercises the workflows the platform promises:
   auth, catalog, admin control centre (resources, forms, moderation, finance,
   CPA, support, media, audit, export) plus CSRF and role enforcement. */

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skp-test-'));
process.env.DATA_DIR = path.join(tmp, 'data');
process.env.UPLOAD_DIR = path.join(tmp, 'uploads');
process.env.NODE_ENV = 'test';
process.env.ADMIN_PHONE = '+8801700000000';
process.env.ADMIN_PASSWORD = 'Admin#12345';
process.env.SESSION_DAYS = '1';

const { bootstrap } = await import('../server/services/bootstrap.js');
const { createApp } = await import('../server/app.js');

let server;
let base;

function cookieFrom(res) {
  const raw = res.headers.getSetCookie?.() ?? [];
  const header = raw.length ? raw[0] : res.headers.get('set-cookie');
  if (!header) return null;
  return header.split(';')[0];
}

async function api(route, { method = 'GET', body, cookie, csrf, raw } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  const res = await fetch(base + route, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  if (raw) return res;
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text, headers: res.headers, setCookie: cookieFrom(res) };
}

const admin = { cookie: null, csrf: null };
const buyer = { cookie: null, csrf: null, phone: '01712345678', password: 'Buyer#12345' };

before(async () => {
  const boot = bootstrap();
  assert.ok(boot, 'bootstrap runs');
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { phone: process.env.ADMIN_PHONE, password: process.env.ADMIN_PASSWORD },
  });
  assert.equal(login.status, 200, `admin login: ${login.text}`);
  admin.cookie = login.setCookie;
  admin.csrf = login.json.csrf;

  const register = await api('/api/auth/register', {
    method: 'POST',
    body: { phone: buyer.phone, password: buyer.password },
  });
  assert.equal(register.status, 201, `buyer register: ${register.text}`);
  buyer.cookie = register.setCookie;
  buyer.csrf = register.json.csrf;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('health endpoint reports service and modules', async () => {
  const res = await api('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.json.service, 'skp');
  assert.equal(res.json.ok, true);
  assert.ok(res.json.modules.shopping);
});

test('public catalog exposes homepage, categories and products', async () => {
  const home = await api('/api/home');
  assert.equal(home.status, 200, home.text);
  const categories = await api('/api/categories');
  assert.equal(categories.status, 200);
  assert.ok(categories.json.items.length >= 5, 'five primary categories seeded');
  const products = await api('/api/products');
  assert.equal(products.status, 200);
  assert.ok(Array.isArray(products.json.items));
});

test('registration rejects weak passwords and duplicate phones', async () => {
  const weak = await api('/api/auth/register', { method: 'POST', body: { phone: '01799999999', password: '123' } });
  assert.equal(weak.status, 400);
  const dup = await api('/api/auth/register', { method: 'POST', body: { phone: buyer.phone, password: 'Buyer#12345' } });
  assert.ok(dup.status === 409 || dup.status === 400, `duplicate phone: ${dup.text}`);
});

test('session is CSRF protected and admin routes reject normal users', async () => {
  const noToken = await api('/api/admin/categories', {
    method: 'POST',
    cookie: admin.cookie,
    body: { module_key: 'shopping', name_en: 'x', name_bn: 'x', slug: 'x' },
  });
  assert.equal(noToken.status, 403);
  assert.equal(noToken.json.error, 'csrf_failed');

  const forbidden = await api('/api/admin/overview', { cookie: buyer.cookie });
  assert.equal(forbidden.status, 403);
});

test('admin overview aggregates real counts and integration status', async () => {
  const res = await api('/api/admin/overview', { cookie: admin.cookie });
  assert.equal(res.status, 200, res.text);
  assert.ok(res.json.counts.users >= 2, 'admin and buyer exist');
  assert.ok(Array.isArray(res.json.modules));
  assert.ok(res.json.settings.site.brand?.name || res.json.settings.site.name);
  assert.ok(res.json.integrations, 'integration status present');
});

test('category CRUD drives the public catalog', async () => {
  const created = await api('/api/admin/categories', {
    method: 'POST',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { module_key: 'shopping', name_en: 'Test Category', name_bn: 'টেস্ট ক্যাটাগরি', slug: 'test-category', sort_order: 99 },
  });
  assert.equal(created.status, 201, created.text);
  const id = created.json.item.id;

  const publicList = await api('/api/categories?module=shopping');
  assert.ok(publicList.json.items.some((row) => row.slug === 'test-category'));

  const patched = await api(`/api/admin/categories/${id}`, {
    method: 'PATCH',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { name_en: 'Renamed Category' },
  });
  assert.equal(patched.status, 200, patched.text);
  assert.equal(patched.json.item.name_en, 'Renamed Category');

  const removed = await api(`/api/admin/categories/${id}`, { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf });
  assert.equal(removed.status, 200, removed.text);
});

test('homepage builder sections can be created and reordered', async () => {
  const created = await api('/api/admin/homepage-sections', {
    method: 'POST',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { section_key: 'offers', title_en: 'Hot offers', title_bn: 'হট অফার', config: { limit: 6 }, is_active: 1, sort_order: 40 },
  });
  assert.equal(created.status, 201, created.text);
  assert.deepEqual(created.json.item.config, { limit: 6 });

  const list = await api('/api/admin/homepage-sections', { cookie: admin.cookie });
  assert.equal(list.status, 200);
  const ids = list.json.items.map((row) => row.id);
  assert.ok(ids.includes(created.json.item.id));

  const reorder = await api('/api/admin/homepage-sections/reorder', {
    method: 'POST',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { ids: [created.json.item.id, ...ids.filter((id) => id !== created.json.item.id)] },
  });
  assert.equal(reorder.status, 200, reorder.text);

  const after = await api('/api/admin/homepage-sections', { cookie: admin.cookie });
  assert.equal(after.json.items[0].id, created.json.item.id);
});

test('dynamic form builder creates a form that users can submit', async () => {
  const form = await api('/api/admin/forms', {
    method: 'POST',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { form_key: 'test_profile_form', title_en: 'Profile form', title_bn: 'প্রোফাইল ফর্ম', module_key: 'shopping', step: 1 },
  });
  assert.equal(form.status, 201, form.text);
  const formId = form.json.form.id;

  const field = await api(`/api/admin/forms/${formId}/fields`, {
    method: 'POST',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: {
      field_key: 'nickname',
      label_en: 'Nickname',
      label_bn: 'ডাকনাম',
      type: 'text',
      is_required: 1,
      placeholder_en: 'Your nickname',
      placeholder_bn: 'আপনার ডাকনাম',
    },
  });
  assert.equal(field.status, 201, field.text);
  const publicForm = await api('/api/onboarding/forms/test_profile_form', { cookie: buyer.cookie });
  assert.equal(publicForm.status, 200, publicForm.text);
  assert.ok(JSON.stringify(publicForm.json).includes('nickname'));

  const submit = await api('/api/onboarding/forms/test_profile_form', {
    method: 'POST',
    cookie: buyer.cookie,
    csrf: buyer.csrf,
    body: { values: { nickname: 'Rafi' } },
  });
  assert.ok(submit.status === 200 || submit.status === 201, submit.text);

  const submissions = await api(`/api/admin/forms/${formId}/submissions`, { cookie: admin.cookie });
  assert.equal(submissions.status, 200, submissions.text);
  assert.equal(submissions.json.items.length, 1);
  assert.equal(submissions.json.items[0].data.nickname, 'Rafi');
});

test('banner manager stores a scheduled slider banner', async () => {
  const res = await api('/api/admin/banners', {
    method: 'POST',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: {
      group_key: 'hero',
      title: 'Test banner',
      subtitle: 'Slider banner used by tests',
      image_url: '/assets/logo.svg',
      sort_order: 5,
      is_active: 1,
    },
  });
  assert.equal(res.status, 201, res.text);
  assert.equal(res.json.item.is_active, 1);
});

test('admin can suspend and restore a user, and sessions die on suspend', async () => {
  const users = await api('/api/admin/users?q=01712345678', { cookie: admin.cookie });
  assert.equal(users.status, 200, users.text);
  const target = users.json.items.find((row) => row.phone.endsWith('1712345678'));
  assert.ok(target, 'buyer found');

  const suspend = await api(`/api/admin/users/${target.id}`, {
    method: 'PATCH',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { status: 'suspended' },
  });
  assert.equal(suspend.status, 200, suspend.text);
  assert.equal(suspend.json.user.status, 'suspended');

  const me = await api('/api/auth/me', { cookie: buyer.cookie });
  assert.ok(me.status === 401 || me.json.user === null, 'suspended session invalidated');

  const restore = await api(`/api/admin/users/${target.id}`, {
    method: 'PATCH',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { status: 'active' },
  });
  assert.equal(restore.status, 200);

  const relogin = await api('/api/auth/login', { method: 'POST', body: { phone: buyer.phone, password: buyer.password } });
  assert.equal(relogin.status, 200, relogin.text);
  buyer.cookie = relogin.setCookie;
  buyer.csrf = relogin.json.csrf;
});

test('media upload stores an image and exposes a public URL', async () => {
  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const upload = await api('/api/admin/media', {
    method: 'POST',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { data_url: png },
  });
  assert.equal(upload.status, 201, upload.text);
  const url = upload.json.media.url;
  const file = await api(url);
  assert.equal(file.status, 200);

  const list = await api('/api/admin/media', { cookie: admin.cookie });
  assert.ok(list.json.items.some((row) => row.url === url));
});

test('finance dashboard reports ledger totals without fake numbers', async () => {
  const res = await api('/api/admin/finance', { cookie: admin.cookie });
  assert.equal(res.status, 200, res.text);
  assert.ok(res.json.totals, 'totals block');
  assert.equal(typeof res.json.totals.gross_sales, 'number');
  assert.equal(typeof res.json.totals.pending, 'number');
  assert.ok(Array.isArray(res.json.withdrawals));
});

test('CPA campaigns and lead queue are manageable from the console', async () => {
  const campaign = await api('/api/admin/campaigns', {
    method: 'POST',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: {
      title: 'Test CPA campaign',
      description: 'Lead campaign used by tests',
      payout_model: 'CPL',
      commission: 5000,
      budget: 500000,
      validation_days: 7,
      status: 'active',
    },
  });
  assert.equal(campaign.status, 201, campaign.text);

  const publicCampaigns = await api('/api/campaigns');
  assert.equal(publicCampaigns.status, 200);
  assert.ok(publicCampaigns.json.items.some((row) => row.title === 'Test CPA campaign'));

  const leads = await api('/api/admin/cpa/leads', { cookie: admin.cookie });
  assert.equal(leads.status, 200, leads.text);
  assert.ok(Array.isArray(leads.json.items));
});

test('support ticket created by a buyer is visible and answerable in admin', async () => {
  const ticket = await api('/api/mkt/support/tickets', {
    method: 'POST',
    cookie: buyer.cookie,
    csrf: buyer.csrf,
    body: { subject: 'Test ticket', message: 'Something is not right.', category: 'general' },
  });
  assert.ok(ticket.status === 200 || ticket.status === 201, ticket.text);
  const id = ticket.json.ticket?.id ?? ticket.json.id;

  const adminList = await api('/api/admin/support', { cookie: admin.cookie });
  assert.equal(adminList.status, 200, adminList.text);
  assert.ok(adminList.json.items.some((row) => row.id === id));

  const detail = await api(`/api/admin/support/${id}`, { cookie: admin.cookie });
  assert.equal(detail.status, 200, detail.text);
  assert.ok(detail.json.ticket);

  const reply = await api(`/api/admin/support/${id}/reply`, {
    method: 'POST',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { body: 'We are looking into it.' },
  });
  assert.equal(reply.status, 200, reply.text);

  const status = await api(`/api/admin/support/${id}/status`, {
    method: 'POST',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { status: 'resolved' },
  });
  assert.equal(status.status, 200, status.text);
});

test('settings and translations are editable without touching code', async () => {
  const settings = await api('/api/admin/settings', { cookie: admin.cookie });
  assert.equal(settings.status, 200);
  assert.ok(settings.json.settings.length > 0);

  const saved = await api('/api/admin/settings/site', {
    method: 'PUT',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { value: { brand: { name: 'SKP — Shahin Khan Platform', tagline_bn: 'একসাথে এগিয়ে চলি...' } } },
  });
  assert.equal(saved.status, 200, saved.text);

  const health = await api('/api/health');
  assert.equal(health.json.settings.brand.name, 'SKP — Shahin Khan Platform');
  // A partial save must keep the other brand fields the Admin did not resend.
  assert.ok(health.json.settings.brand.tagline_en, 'tagline kept after partial save');
  assert.ok(health.json.settings.contact, 'contact block kept after partial save');

  const translations = await api('/api/admin/translations', { cookie: admin.cookie });
  assert.equal(translations.status, 200);
});

test('module switch toggles a module on the public API', async () => {
  const off = await api('/api/admin/modules/cpa_marketing', {
    method: 'PATCH',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { enabled: false },
  });
  assert.equal(off.status, 200, off.text);
  const modules = await api('/api/modules');
  assert.equal(modules.status, 200);
  assert.equal(modules.json.items.find((row) => row.module_key === 'cpa_marketing').enabled, false);

  const on = await api('/api/admin/modules/cpa_marketing', {
    method: 'PATCH',
    cookie: admin.cookie,
    csrf: admin.csrf,
    body: { enabled: true },
  });
  assert.equal(on.status, 200, on.text);
});

test('audit log records privileged changes and export omits password hashes', async () => {
  const audit = await api('/api/admin/audit', { cookie: admin.cookie });
  assert.equal(audit.status, 200, audit.text);
  assert.ok(audit.json.items.length > 0);
  assert.ok(audit.json.items.some((row) => String(row.action || row.event || '').includes('categor')));

  const backup = await api('/api/admin/export', { cookie: admin.cookie });
  assert.equal(backup.status, 200);
  assert.ok(backup.json.tables.users.length >= 2);
  assert.ok(backup.json.tables.users.every((row) => row.password_hash === undefined));
});

test('cart add and remove work for a signed-in buyer', async () => {
  const products = await api('/api/products');
  const product = products.json.items[0];
  assert.ok(product, 'seeded product exists');

  const added = await api('/api/shop/cart/items', {
    method: 'POST',
    cookie: buyer.cookie,
    csrf: buyer.csrf,
    body: { product_id: product.id, quantity: 1 },
  });
  assert.ok(added.status === 200 || added.status === 201, added.text);

  const cart = await api('/api/shop/cart', { cookie: buyer.cookie });
  assert.equal(cart.status, 200, cart.text);

  const cleared = await api('/api/shop/cart', { method: 'DELETE', cookie: buyer.cookie, csrf: buyer.csrf });
  assert.ok(cleared.status === 200 || cleared.status === 204, cleared.text);
});
