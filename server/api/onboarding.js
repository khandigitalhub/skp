import express from 'express';
import { all, get, run, tx } from '../db.js';
import { requireAuth, rateLimit, str, HttpError, jsonObject } from '../security.js';
import { ok } from '../lib/http.js';
import { getForm, listForms, prefill, validateSubmission, saveSubmission, latestSubmission } from '../services/forms.js';
import { notify, notifyStaffWithPermission } from '../services/notify.js';

/**
 * Progressive onboarding. Registration only asks for phone + password; every later
 * capability requests just the fields it needs, and previously supplied answers are
 * pre-filled automatically (services/forms.js#prefill).
 */
export const onboardingRouter = express.Router();

const ROLE_FOR_FORM = {
  seller_application: 'seller',
  provider_application: 'service_provider',
  cpa_promoter_application: 'promoter',
  advertiser_application: 'advertiser',
};

onboardingRouter.get('/forms', requireAuth, (req, res) => {
  const items = listForms().map((form) => {
    const application = get(
      'SELECT status, created_at FROM role_applications WHERE user_id=? AND form_key=? ORDER BY id DESC LIMIT 1',
      req.user.id,
      form.form_key
    );
    const granted = form.role_key
      ? get("SELECT status FROM user_roles WHERE user_id=? AND role_key=?", req.user.id, form.role_key)
      : null;
    return {
      form_key: form.form_key,
      module_key: form.module_key,
      title_en: form.title_en,
      title_bn: form.title_bn,
      description_en: form.description_en,
      description_bn: form.description_bn,
      field_count: form.field_count,
      role_key: form.role_key,
      application_status: application?.status || null,
      role_status: granted?.status || null,
      completed: Boolean(application && application.status !== 'rejected'),
    };
  });
  return ok(res, { items });
});

onboardingRouter.get('/forms/:formKey', requireAuth, (req, res) => {
  const form = getForm(req.params.formKey);
  if (!form) throw new HttpError(404, 'form_not_found');
  const latest = latestSubmission(req.user.id, form.form_key);
  return ok(res, {
    form: {
      form_key: form.form_key,
      module_key: form.module_key,
      stage: form.stage,
      role_key: form.role_key,
      title_en: form.title_en,
      title_bn: form.title_bn,
      description_en: form.description_en,
      description_bn: form.description_bn,
      version: form.version,
      fields: form.fields,
    },
    values: prefill(req.user.id, form),
    last_submission: latest ? { status: latest.status || 'saved', data: latest.data, created_at: latest.created_at } : null,
  });
});

onboardingRouter.post(
  '/forms/:formKey',
  requireAuth,
  rateLimit('onboarding', { limit: 30, windowSeconds: 600 }),
  (req, res) => {
    const form = getForm(req.params.formKey);
    if (!form) throw new HttpError(404, 'form_not_found');
    const { data, errors } = validateSubmission(form, req.body?.values || {});
    if (Object.keys(errors).length) throw new HttpError(422, 'validation_failed', { errors });

    const roleKey = form.role_key || ROLE_FOR_FORM[form.form_key] || null;
    const result = tx(() => {
      saveSubmission(req.user.id, form, data);

      // Delivery address is reused for checkout, so mirror it into user_addresses.
      if (form.form_key === 'address' && data.street) {
        const existing = get('SELECT id FROM user_addresses WHERE user_id=? ORDER BY is_default DESC, id DESC LIMIT 1', req.user.id);
        if (existing) {
          run(
            `UPDATE user_addresses SET recipient=COALESCE(?,recipient), phone=COALESCE(?,phone), district=COALESCE(?,district),
              thana=COALESCE(?,thana), area=COALESCE(?,area), street=COALESCE(?,street), instructions=COALESCE(?,instructions),
              updated_at=datetime('now') WHERE id=?`,
            data.recipient || null,
            data.phone || null,
            data.district || null,
            data.thana || null,
            data.area || null,
            data.street || null,
            data.instructions || null,
            existing.id
          );
        } else {
          run(
            `INSERT INTO user_addresses(user_id,label,recipient,phone,district,thana,area,street,instructions,is_default)
             VALUES(?,?,?,?,?,?,?,?,?,1)`,
            req.user.id,
            'Home',
            data.recipient || req.user.full_name || 'Customer',
            data.phone || req.user.phone,
            data.district || '',
            data.thana || null,
            data.area || null,
            data.street,
            data.instructions || null
          );
        }
      }

      let application = null;
      if (roleKey) {
        const autoApprove = jsonObject(
          get("SELECT setting_value FROM site_settings WHERE setting_key='commerce'")?.setting_value,
          {}
        ).auto_approve_roles;
        const status = autoApprove ? 'approved' : 'pending';
        application = run(
          `INSERT INTO role_applications(user_id, role_key, form_key, data, status) VALUES(?,?,?,?,?)`,
          req.user.id,
          roleKey,
          form.form_key,
          JSON.stringify(data),
          status
        ).lastInsertRowid;
        run(
          `INSERT INTO user_roles(user_id, role_key, status, approved_at) VALUES(?,?,?,?)
           ON CONFLICT(user_id, role_key) DO UPDATE SET status=excluded.status,
             approved_at=COALESCE(excluded.approved_at, user_roles.approved_at)`,
          req.user.id,
          roleKey,
          status,
          status === 'approved' ? new Date().toISOString() : null
        );
        if (form.form_key === 'seller_application' && status === 'approved') {
          const shopName = data.shop_name || `${req.user.full_name || 'SKP'} Shop`;
          if (!get('SELECT 1 AS x FROM shops WHERE owner_id=?', req.user.id)) {
            run(
              `INSERT INTO shops(owner_id, name, slug, description, address, status) VALUES(?,?,?,?,?,?)`,
              req.user.id,
              shopName,
              `shop-${req.user.id.slice(0, 8)}`,
              data.shop_description || '',
              data.shop_address || '',
              'active'
            );
          }
        }
        if (status === 'pending') {
          notifyStaffWithPermission('users', {
            titleEn: 'New role application',
            titleBn: 'নতুন রোল আবেদন',
            bodyEn: `${form.form_key} submitted for review`,
            bodyBn: `${form.form_key} পর্যালোচনার জন্য জমা হয়েছে`,
            link: '/shahin28?tab=applications',
            kind: 'admin',
          });
        }
      }
      return { application_id: application };
    });

    return ok(
      res,
      {
        saved: true,
        form_key: form.form_key,
        role_key: roleKey,
        application_id: result.application_id,
      },
      201
    );
  }
);

onboardingRouter.get('/applications', requireAuth, (req, res) => {
  const rows = all(
    `SELECT id, role_key, form_key, status, rejection_reason, created_at, reviewed_at
       FROM role_applications WHERE user_id=? ORDER BY id DESC`,
    req.user.id
  );
  return ok(res, { items: rows });
});

onboardingRouter.get('/status', requireAuth, (req, res) => {
  const address = get('SELECT * FROM user_addresses WHERE user_id=? ORDER BY is_default DESC, id DESC LIMIT 1', req.user.id);
  return ok(res, {
    has_address: Boolean(address),
    address: address || null,
    roles: all('SELECT role_key, status FROM user_roles WHERE user_id=?', req.user.id),
    next_steps: [],
  });
});

export function requireAddress(req) {
  const addressId = req.body?.address_id;
  if (!addressId) throw new HttpError(400, 'address_required');
  const address = get('SELECT * FROM user_addresses WHERE id=? AND user_id=?', addressId, req.user.id);
  if (!address) throw new HttpError(404, 'address_not_found');
  return address;
}

export { str, notify };
