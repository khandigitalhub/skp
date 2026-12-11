import express from 'express';
import crypto from 'node:crypto';
import { all, get, run, tx } from '../db.js';
import { requireAuth, rateLimit, str, oneOf, intOr, HttpError, normalizePhone, hashIp, randomCode } from '../security.js';
import { ok, pageParams, paged, orderNumber, parseJsonField, moduleEnabled, hasRole, publicUser } from '../lib/http.js';
import { notify, notifyAdmins, notifyStaffWithPermission } from '../services/notify.js';
import { balances, ledger, requestWithdrawal, releaseMatured, ensureWallet, post } from '../services/wallet.js';
import { latestSubmission } from '../services/forms.js';

export const marketplaceRouter = express.Router();

const CONFIG = () => {
  const row = get("SELECT setting_value FROM site_settings WHERE setting_key='commerce'");
  return row ? parseJsonField(row.setting_value, {}) : {};
};

function requireOnboarding(req, formKey) {
  const submission = latestSubmission(req.user.id, formKey);
  if (!submission) {
    throw new HttpError(428, 'onboarding_required', { form_key: formKey });
  }
  return submission;
}

/* ---------------------------------------------------------------- services */

marketplaceRouter.post('/bookings', requireAuth, (req, res) => {
  if (!moduleEnabled('service')) throw new HttpError(404, 'module_disabled');
  const service = get("SELECT * FROM services WHERE id=? AND status='active'", req.body?.service_id);
  if (!service) throw new HttpError(404, 'service_not_found');
  if (service.provider_id === req.user.id) throw new HttpError(400, 'cannot_book_own_service');
  const address = str(req.body?.address, { max: 400, field: 'address', required: true });
  const requestedAt = str(req.body?.requested_at, { max: 40, field: 'requested_at', required: true });
  if (!/^\d{4}-\d{2}-\d{2}/.test(requestedAt)) throw new HttpError(400, 'invalid_date');
  const id = run(
    `INSERT INTO bookings(booking_no, customer_id, service_id, provider_id, requested_at, address_snapshot, location_id, description, photo_url, quoted_price, status)
     VALUES(?,?,?,?,?,?,?,?,?,?,'requested')`,
    orderNumber('BKG'),
    req.user.id,
    service.id,
    service.provider_id,
    requestedAt,
    JSON.stringify({ address }),
    str(req.body?.location_id, { max: 64 }) || service.location_id || null,
    str(req.body?.description, { max: 1000 }) || '',
    str(req.body?.photo_url, { max: 500 }) || null,
    service.starting_price
  ).lastInsertRowid;
  run('INSERT INTO booking_events(booking_id, status, note, actor_id) VALUES(?,?,?,?)', id, 'requested', null, req.user.id);
  notify(service.provider_id, {
    titleEn: 'New booking request',
    titleBn: 'নতুন বুকিং অনুরোধ',
    bodyEn: `A customer requested "${service.title}".`,
    bodyBn: `একজন গ্রাহক "${service.title}" বুক করতে চেয়েছেন।`,
    link: '/provider/bookings',
    kind: 'booking',
  });
  return ok(res, { booking: get('SELECT * FROM bookings WHERE rowid=?', id) }, 201);
});

marketplaceRouter.get('/bookings', requireAuth, (req, res) => {
  const asProvider = req.query.as === 'provider';
  const rows = all(
    `SELECT b.*, s.title AS service_title, u.full_name AS counterpart_name
       FROM bookings b JOIN services s ON s.id=b.service_id
       LEFT JOIN users u ON u.id=${asProvider ? 'b.customer_id' : 'b.provider_id'}
      WHERE ${asProvider ? 'b.provider_id' : 'b.customer_id'}=? ORDER BY b.id DESC LIMIT 50`,
    req.user.id
  );
  return ok(res, { items: rows });
});

const BOOKING_FLOW = {
  requested: ['accepted', 'cancelled'],
  accepted: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'disputed'],
  completed: ['disputed'],
  disputed: ['completed', 'cancelled'],
  cancelled: [],
};

marketplaceRouter.post('/bookings/:id/status', requireAuth, (req, res) => {
  const booking = get('SELECT * FROM bookings WHERE id=?', req.params.id);
  if (!booking) throw new HttpError(404, 'booking_not_found');
  const isProvider = booking.provider_id === req.user.id;
  const isCustomer = booking.customer_id === req.user.id;
  if (!isProvider && !isCustomer && !req.user.is_admin) throw new HttpError(403, 'forbidden');
  const next = oneOf(req.body?.status, Object.keys(BOOKING_FLOW), 'status');
  if (!BOOKING_FLOW[booking.status]?.includes(next)) throw new HttpError(400, 'invalid_transition');
  if (next === 'accepted' && !isProvider) throw new HttpError(403, 'provider_only');
  const finalPrice = req.body?.final_price !== undefined ? intOr(req.body.final_price, booking.quoted_price, { min: 0 }) : booking.final_price;
  run("UPDATE bookings SET status=?, final_price=?, updated_at=datetime('now') WHERE id=?", next, finalPrice, booking.id);
  run('INSERT INTO booking_events(booking_id, status, note, actor_id) VALUES(?,?,?,?)', booking.id, next, str(req.body?.note, { max: 300 }) || null, req.user.id);
  const counterpart = isProvider ? booking.customer_id : booking.provider_id;
  notify(counterpart, {
    titleEn: `Booking ${next}`,
    titleBn: `বুকিং ${next}`,
    bodyEn: `Booking ${booking.booking_no} is now ${next}.`,
    bodyBn: `বুকিং ${booking.booking_no} এখন ${next}।`,
    link: '/bookings',
    kind: 'booking',
  });
  return ok(res, { booking: get('SELECT * FROM bookings WHERE id=?', booking.id) });
});

marketplaceRouter.get('/provider/summary', requireAuth, (req, res) => {
  const services = all('SELECT * FROM services WHERE provider_id=? ORDER BY id DESC', req.user.id);
  const stats = get(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN status='requested' THEN 1 ELSE 0 END) AS pending,
            SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS completed
       FROM bookings WHERE provider_id=?`,
    req.user.id
  );
  return ok(res, { services, stats, is_provider: hasRole(req.user.id, 'service_provider') || services.length > 0 });
});

marketplaceRouter.post('/provider/services', requireAuth, (req, res) => {
  requireOnboarding(req, 'provider_application');
  const category = get("SELECT id FROM categories WHERE id=? AND module_key='service'", req.body?.category_id);
  if (!category) throw new HttpError(400, 'invalid_category');
  const title = str(req.body?.title, { max: 160, field: 'title', required: true });
  const id = run(
    `INSERT INTO services(provider_id, category_id, title, description, starting_price, price_unit, service_area, image_url, is_emergency, location_id, coverage, status)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,'active')`,
    req.user.id,
    category.id,
    title,
    str(req.body?.description, { max: 3000 }) || '',
    intOr(req.body?.starting_price, 0, { min: 0, max: 100000000 }),
    oneOf(req.body?.price_unit || 'job', ['job', 'hour', 'day', 'visit'], 'price_unit'),
    str(req.body?.service_area, { max: 200 }) || '',
    str(req.body?.image_url, { max: 500 }) || null,
    req.body?.is_emergency ? 1 : 0,
    str(req.body?.location_id, { max: 64 }) || null,
    JSON.stringify(Array.isArray(req.body?.coverage) ? req.body.coverage.filter((id) => typeof id === 'string').slice(0, 200) : [])
  ).lastInsertRowid;
  return ok(res, { service: get('SELECT * FROM services WHERE rowid=?', id) }, 201);
});

/* ------------------------------------------------------------- classifieds */

marketplaceRouter.post('/listings', requireAuth, rateLimit('listing', { limit: 20, windowSeconds: 3600 }), (req, res) => {
  if (!moduleEnabled('buy_sell')) throw new HttpError(404, 'module_disabled');
  requireOnboarding(req, 'lister_profile');
  const category = get("SELECT id FROM categories WHERE id=? AND module_key='buy_sell'", req.body?.category_id);
  if (!category) throw new HttpError(400, 'invalid_category');
  const title = str(req.body?.title, { max: 160, field: 'title', required: true });
  const price = intOr(req.body?.asking_price, 0, { min: 0, max: 1000000000 });
  if (price <= 0) throw new HttpError(400, 'invalid_price');
  const images = Array.isArray(req.body?.images) ? req.body.images.slice(0, 8).map((url) => str(url, { max: 500 })) : [];
  const moderation = CONFIG().listing_moderation !== false;
  const id = run(
    `INSERT INTO listings(listing_no, owner_id, category_id, title, description, condition, asking_price, negotiable,
       location, location_id, contact_pref, images, status)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    orderNumber('LST'),
    req.user.id,
    category.id,
    title,
    str(req.body?.description, { max: 4000 }) || '',
    oneOf(req.body?.condition || 'used', ['new', 'used', 'refurbished'], 'condition'),
    price,
    req.body?.negotiable ? 1 : 0,
    str(req.body?.location, { max: 200, field: 'location', required: true }),
    str(req.body?.location_id, { max: 64 }) || null,
    oneOf(req.body?.contact_pref || 'chat', ['chat', 'phone', 'both'], 'contact_pref'),
    JSON.stringify(images),
    moderation ? 'pending' : 'active'
  ).lastInsertRowid;
  if (moderation) {
    notifyStaffWithPermission('listings', {
      titleEn: 'Listing awaiting moderation',
      titleBn: 'লিস্টিং অনুমোদনের অপেক্ষায়',
      bodyEn: title,
      bodyBn: title,
      link: '/shahin28?tab=listings',
      kind: 'admin',
    });
  }
  return ok(res, { listing: get('SELECT * FROM listings WHERE rowid=?', id) }, 201);
});

marketplaceRouter.get('/my/listings', requireAuth, (req, res) => {
  return ok(res, {
    items: all('SELECT * FROM listings WHERE owner_id=? ORDER BY id DESC', req.user.id).map((row) => ({
      ...row,
      images: parseJsonField(row.images, []),
    })),
  });
});

marketplaceRouter.patch('/listings/:id', requireAuth, (req, res) => {
  const listing = get('SELECT * FROM listings WHERE id=? AND owner_id=?', req.params.id, req.user.id);
  if (!listing) throw new HttpError(404, 'listing_not_found');
  const patch = {};
  if (req.body?.title !== undefined) patch.title = str(req.body.title, { max: 160, field: 'title', required: true });
  if (req.body?.description !== undefined) patch.description = str(req.body.description, { max: 4000 });
  if (req.body?.asking_price !== undefined) patch.asking_price = intOr(req.body.asking_price, listing.asking_price, { min: 1 });
  if (req.body?.status !== undefined) patch.status = oneOf(req.body.status, ['active', 'sold', 'withdrawn'], 'status');
  const keys = Object.keys(patch);
  if (keys.length) {
    run(
      `UPDATE listings SET ${keys.map((key) => `${key}=?`).join(', ')}, updated_at=datetime('now') WHERE id=?`,
      ...keys.map((key) => patch[key]),
      listing.id
    );
  }
  return ok(res, { listing: get('SELECT * FROM listings WHERE id=?', listing.id) });
});

marketplaceRouter.post('/reports', requireAuth, rateLimit('report', { limit: 20, windowSeconds: 3600 }), (req, res) => {
  const targetType = oneOf(req.body?.target_type, ['listing', 'product', 'user', 'service', 'message'], 'target_type');
  const targetId = str(req.body?.target_id, { max: 64, field: 'target_id', required: true });
  const reason = str(req.body?.reason, { max: 80, field: 'reason', required: true });
  const id = run(
    'INSERT INTO reports(reporter_id, target_type, target_id, reason, details) VALUES(?,?,?,?,?)',
    req.user.id,
    targetType,
    targetId,
    reason,
    str(req.body?.details, { max: 1000 }) || ''
  ).lastInsertRowid;
  notifyStaffWithPermission('reports', {
    titleEn: 'New report',
    titleBn: 'নতুন রিপোর্ট',
    bodyEn: `${targetType} reported: ${reason}`,
    bodyBn: `${targetType} রিপোর্ট: ${reason}`,
    link: '/shahin28?tab=reports',
    kind: 'admin',
  });
  return ok(res, { report_id: id }, 201);
});

marketplaceRouter.post('/users/:id/block', requireAuth, (req, res) => {
  if (req.params.id === req.user.id) throw new HttpError(400, 'cannot_block_self');
  run('INSERT OR IGNORE INTO blocks(user_id, blocked_user_id) VALUES(?,?)', req.user.id, req.params.id);
  return ok(res, { blocked: true });
});

marketplaceRouter.delete('/users/:id/block', requireAuth, (req, res) => {
  run('DELETE FROM blocks WHERE user_id=? AND blocked_user_id=?', req.user.id, req.params.id);
  return ok(res, { blocked: false });
});

/* --------------------------------------------------------------------- CPA */

marketplaceRouter.get('/cpa/dashboard', requireAuth, (req, res) => {
  releaseMatured(req.user.id);
  const links = all(
    `SELECT l.*, c.title AS campaign_title, c.commission, c.validation_days
       FROM tracking_links l JOIN campaigns c ON c.id=l.campaign_id
      WHERE l.promoter_id=? ORDER BY l.id DESC`,
    req.user.id
  );
  const clicks = get('SELECT COUNT(*) AS c FROM campaign_clicks WHERE promoter_id=?', req.user.id).c;
  const leads = all(
    `SELECT status, COUNT(*) AS c, COALESCE(SUM(commission),0) AS commission
       FROM campaign_leads WHERE promoter_id=? GROUP BY status`,
    req.user.id
  );
  const wallet = balances(req.user.id);
  return ok(res, {
    is_promoter: hasRole(req.user.id, 'promoter'),
    links,
    clicks,
    leads,
    wallet,
    campaigns: all(
      "SELECT id, title, description, commission, payout_model, validation_days, is_demo FROM campaigns WHERE status='active' ORDER BY commission DESC LIMIT 30"
    ),
  });
});

marketplaceRouter.post('/cpa/links', requireAuth, (req, res) => {
  requireOnboarding(req, 'cpa_promoter_application');
  const campaign = get("SELECT * FROM campaigns WHERE id=? AND status='active'", req.body?.campaign_id);
  if (!campaign) throw new HttpError(404, 'campaign_not_found');
  const subId = str(req.body?.sub_id, { max: 60 }) || null;
  const code = randomCode(10);
  const id = run(
    'INSERT INTO tracking_links(campaign_id, promoter_id, code, sub_id) VALUES(?,?,?,?)',
    campaign.id,
    req.user.id,
    code,
    subId
  ).lastInsertRowid;
  return ok(res, { link: get('SELECT * FROM tracking_links WHERE rowid=?', id) }, 201);
});

/** Public click tracker. Records the click and forwards to the campaign landing page. */
export function trackingRouter() {
  const router = express.Router();
  router.get('/:code', (req, res) => {
    const link = get('SELECT * FROM tracking_links WHERE code=?', req.params.code);
    if (!link) return res.redirect('/');
    const campaign = get("SELECT * FROM campaigns WHERE id=? AND status='active'", link.campaign_id);
    if (!campaign) return res.redirect('/');
    const ip = req.ip || '';
    const ua = String(req.headers['user-agent'] || '');
    const ipHash = hashIp(ip);
    const uaHash = crypto.createHash('sha256').update(ua).digest('hex').slice(0, 32);
    const recent = get(
      "SELECT COUNT(*) AS c FROM campaign_clicks WHERE campaign_id=? AND ip_hash=? AND created_at >= datetime('now','-10 minutes')",
      campaign.id,
      ipHash
    ).c;
    run(
      `INSERT INTO campaign_clicks(tracking_link_id, campaign_id, promoter_id, sub_id, ip_hash, ua_hash, is_suspicious)
       VALUES(?,?,?,?,?,?,?)`,
      link.id,
      campaign.id,
      link.promoter_id,
      link.sub_id,
      ipHash,
      uaHash,
      recent >= 3 ? 1 : 0
    );
    run('UPDATE tracking_links SET clicks=clicks+1 WHERE id=?', link.id);
    return res.redirect(`/campaigns/${campaign.id}?ref=${encodeURIComponent(link.code)}`);
  });
  return router;
}

/**
 * Advertiser/admin records a conversion against a tracking code. Clicks never create
 * earnings: only an approved lead posts commission to the promoter's wallet.
 */
marketplaceRouter.post('/cpa/leads', requireAuth, rateLimit('cpa-lead', { limit: 120, windowSeconds: 3600 }), (req, res) => {
  const link = get('SELECT * FROM tracking_links WHERE code=?', req.body?.code);
  if (!link) throw new HttpError(404, 'tracking_link_not_found');
  const campaign = get('SELECT * FROM campaigns WHERE id=?', link.campaign_id);
  if (!campaign) throw new HttpError(404, 'campaign_not_found');
  const isAdvertiser = campaign.advertiser_id === req.user.id;
  if (!isAdvertiser && !req.user.is_admin) throw new HttpError(403, 'advertiser_or_admin_only');
  const contact = str(req.body?.lead_contact, { max: 120, field: 'lead_contact', required: true });
  const dedupe = crypto
    .createHash('sha256')
    .update(`${campaign.id}:${contact.toLowerCase()}:${link.sub_id || ''}`)
    .digest('hex')
    .slice(0, 40);
  if (get('SELECT 1 AS x FROM campaign_leads WHERE dedupe_key=?', dedupe)) throw new HttpError(409, 'duplicate_conversion');
  const suspicious = get(
    "SELECT COUNT(*) AS c FROM campaign_clicks WHERE tracking_link_id=? AND is_suspicious=1 AND created_at >= datetime('now','-1 day')",
    link.id
  ).c;
  const commission = campaign.payout_model === 'percent' ? Math.round((campaign.commission * (Number(req.body?.order_value) || 0)) / 100) : campaign.commission;
  const status = campaign.requires_approval ? 'pending' : suspicious > 5 ? 'pending' : 'approved';
  const id = run(
    `INSERT INTO campaign_leads(campaign_id, tracking_link_id, promoter_id, lead_name, lead_contact, sub_id, dedupe_key, ip_hash, status, commission)
     VALUES(?,?,?,?,?,?,?,?,?,?)`,
    campaign.id,
    link.id,
    link.promoter_id,
    str(req.body?.lead_name, { max: 120 }) || null,
    contact,
    link.sub_id,
    dedupe,
    hashIp(req.ip || ''),
    status,
    commission
  ).lastInsertRowid;

  if (status === 'approved' && commission > 0) {
    post(link.promoter_id, {
      entryType: 'cpa_commission',
      bucket: 'pending',
      amount: commission,
      referenceType: 'campaign_lead',
      referenceId: String(id),
      description: `CPA commission pending validation: ${campaign.title}`,
    });
    run('UPDATE campaigns SET spent=spent+? WHERE id=?', commission, campaign.id);
    notify(link.promoter_id, {
      titleEn: 'Conversion approved',
      titleBn: 'কনভার্সন অনুমোদিত',
      bodyEn: `A conversion is now pending validation. Commission: ${(commission / 100).toFixed(2)} BDT.`,
      bodyBn: `একটি কনভার্সন যাচাইয়ের অপেক্ষায়। কমিশন: ${(commission / 100).toFixed(2)} টাকা।`,
      link: '/cpa',
      kind: 'cpa',
    });
  }
  return ok(res, { lead: get('SELECT * FROM campaign_leads WHERE rowid=?', id) }, 201);
});

marketplaceRouter.get('/cpa/leads', requireAuth, (req, res) => {
  const rows = all(
    `SELECT l.*, c.title AS campaign_title FROM campaign_leads l JOIN campaigns c ON c.id=l.campaign_id
      WHERE l.promoter_id=? ORDER BY l.id DESC LIMIT 100`,
    req.user.id
  );
  return ok(res, { items: rows });
});

/* ------------------------------------------------------------------ wallet */

marketplaceRouter.get('/wallet', requireAuth, (req, res) => {
  releaseMatured(req.user.id);
  ensureWallet(req.user.id);
  return ok(res, {
    wallet: balances(req.user.id),
    ledger: ledger(req.user.id, { limit: 25 }),
    withdrawals: all('SELECT * FROM withdrawals WHERE user_id=? ORDER BY id DESC LIMIT 20', req.user.id),
    minimum_withdrawal: Math.round((CONFIG().min_withdrawal || 500) * 100),
    payout_form: 'withdrawal',
  });
});

marketplaceRouter.post('/wallet/withdrawals', requireAuth, rateLimit('withdraw', { limit: 10, windowSeconds: 3600 }), (req, res) => {
  const method = oneOf(req.body?.method, ['bkash', 'nagad', 'bank', 'rocket'], 'method');
  let payout = parseJsonField(req.body?.payout_details, null);
  if (!payout) {
    const submission = latestSubmission(req.user.id, 'withdrawal');
    if (!submission) throw new HttpError(428, 'onboarding_required', { form_key: 'withdrawal' });
    payout = submission.data;
  }
  const withdrawal = requestWithdrawal(req.user.id, {
    amount: req.body?.amount,
    method,
    payoutDetails: payout,
  });
  notifyStaffWithPermission('finance', {
    titleEn: 'Withdrawal requested',
    titleBn: 'উইথড্র অনুরোধ',
    bodyEn: `${(withdrawal.amount / 100).toFixed(2)} BDT via ${method}`,
    bodyBn: `${(withdrawal.amount / 100).toFixed(2)} টাকা · ${method}`,
    link: '/shahin28?tab=finance',
    kind: 'admin',
  });
  return ok(res, { withdrawal, wallet: balances(req.user.id) }, 201);
});

/* ----------------------------------------------------------------- support */

marketplaceRouter.post('/support/tickets', requireAuth, rateLimit('support', { limit: 20, windowSeconds: 3600 }), (req, res) => {
  const subject = str(req.body?.subject, { max: 160, field: 'subject', required: true });
  const message = str(req.body?.message, { max: 4000, field: 'message', required: true });
  const id = run(
    'INSERT INTO support_tickets(ticket_no, user_id, subject, message, category, priority) VALUES(?,?,?,?,?,?)',
    orderNumber('TKT'),
    req.user.id,
    subject,
    message,
    oneOf(req.body?.category || 'general', ['general', 'order', 'payment', 'account', 'cpa', 'other'], 'category'),
    oneOf(req.body?.priority || 'normal', ['low', 'normal', 'high'], 'priority')
  ).lastInsertRowid;
  notifyStaffWithPermission('support', {
    titleEn: 'New support ticket',
    titleBn: 'নতুন সাপোর্ট টিকিট',
    bodyEn: subject,
    bodyBn: subject,
    link: '/shahin28?tab=support',
    kind: 'admin',
  });
  return ok(res, { ticket: get('SELECT * FROM support_tickets WHERE rowid=?', id) }, 201);
});

marketplaceRouter.get('/support/tickets', requireAuth, (req, res) => {
  return ok(res, {
    items: all('SELECT * FROM support_tickets WHERE user_id=? ORDER BY id DESC LIMIT 50', req.user.id),
  });
});

marketplaceRouter.get('/support/tickets/:id', requireAuth, (req, res) => {
  const ticket = get('SELECT * FROM support_tickets WHERE id=?', req.params.id);
  if (!ticket) throw new HttpError(404, 'ticket_not_found');
  if (ticket.user_id !== req.user.id && !req.user.is_admin) throw new HttpError(403, 'forbidden');
  return ok(res, {
    ticket,
    messages: all('SELECT * FROM support_messages WHERE ticket_id=? ORDER BY id', ticket.id),
  });
});

marketplaceRouter.post('/support/tickets/:id/messages', requireAuth, (req, res) => {
  const ticket = get('SELECT * FROM support_tickets WHERE id=?', req.params.id);
  if (!ticket) throw new HttpError(404, 'ticket_not_found');
  if (ticket.user_id !== req.user.id && !req.user.is_admin) throw new HttpError(403, 'forbidden');
  const body = str(req.body?.body, { max: 4000, field: 'body', required: true });
  run('INSERT INTO support_messages(ticket_id, sender_id, is_staff, body) VALUES(?,?,?,?)', ticket.id, req.user.id, req.user.is_admin ? 1 : 0, body);
  run("UPDATE support_tickets SET status=CASE WHEN status='open' THEN 'in_progress' ELSE status END, updated_at=datetime('now') WHERE id=?", ticket.id);
  const recipient = req.user.is_admin ? ticket.user_id : null;
  if (recipient) {
    notify(recipient, {
      titleEn: 'Support replied',
      titleBn: 'সাপোর্ট উত্তর দিয়েছে',
      bodyEn: ticket.subject,
      bodyBn: ticket.subject,
      link: `/support/${ticket.id}`,
      kind: 'support',
    });
  }
  return ok(res, { messages: all('SELECT * FROM support_messages WHERE ticket_id=? ORDER BY id', ticket.id) }, 201);
});

/* ----------------------------------------------------------- notifications */

marketplaceRouter.get('/notifications', requireAuth, (req, res) => {
  return ok(res, {
    items: all('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50', req.user.id),
    unread: get('SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND is_read=0', req.user.id).c,
  });
});

marketplaceRouter.post('/notifications/read', requireAuth, (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.slice(0, 100) : null;
  if (ids && ids.length) {
    run(
      `UPDATE notifications SET is_read=1 WHERE user_id=? AND id IN (${ids.map(() => '?').join(',')})`,
      req.user.id,
      ...ids
    );
  } else {
    run('UPDATE notifications SET is_read=1 WHERE user_id=?', req.user.id);
  }
  return ok(res, { unread: get('SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND is_read=0', req.user.id).c });
});

/* ------------------------------------------------------------ my dashboard */

marketplaceRouter.get('/me/dashboard', requireAuth, (req, res) => {
  releaseMatured(req.user.id);
  const orders = get(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN status IN ('pending','confirmed','processing','shipped') THEN 1 ELSE 0 END) AS active
       FROM orders WHERE buyer_id=?`,
    req.user.id
  );
  return ok(res, {
    user: publicUser(req.user),
    orders,
    bookings: get("SELECT COUNT(*) AS c FROM bookings WHERE customer_id=? AND status IN ('requested','accepted','in_progress')", req.user.id).c,
    listings: get("SELECT COUNT(*) AS c FROM listings WHERE owner_id=? AND status='active'", req.user.id).c,
    wallet: balances(req.user.id),
    cpa_clicks: get('SELECT COUNT(*) AS c FROM campaign_clicks WHERE promoter_id=?', req.user.id).c,
    cpa_valid: get("SELECT COUNT(*) AS c FROM campaign_leads WHERE promoter_id=? AND status='approved'", req.user.id).c,
    notifications: get('SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND is_read=0', req.user.id).c,
    offers: all(
      "SELECT code, title_en, title_bn, description_en, description_bn, value, discount_type FROM offers WHERE is_active=1 AND (expires_at IS NULL OR expires_at >= datetime('now')) LIMIT 10"
    ),
  });
});

export { notifyAdmins, normalizePhone };
