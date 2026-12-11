import { all, get, run } from '../db.js';
import { normalizePhone, parseJson } from '../security.js';

/**
 * Dynamic form engine. Field definitions live in the database, so the Admin can
 * add or rename fields without a code change. Every submission is stored with the
 * form version that produced it, so editing a form never destroys older answers.
 */
export function getForm(formKey) {
  const definition = get('SELECT * FROM form_definitions WHERE form_key=? AND is_active=1', formKey);
  if (!definition) return null;
  const fields = all(
    'SELECT * FROM form_fields WHERE form_id=? AND is_active=1 ORDER BY step, sort_order, id',
    definition.id
  ).map((field) => ({
    ...field,
    options: parseJson(field.options, []),
    validation: parseJson(field.validation, {}),
    conditional: parseJson(field.conditional, {}),
  }));
  return { ...definition, fields };
}

export function listForms() {
  return all(
    `SELECT d.*, (SELECT COUNT(*) FROM form_fields f WHERE f.form_id=d.id AND f.is_active=1) AS field_count
       FROM form_definitions d ORDER BY d.module_key, d.form_key`
  );
}

/** Reuses everything the user already typed in any earlier form. */
export function prefill(userId, form) {
  if (!userId || !form) return {};
  const values = {};
  const stored = all('SELECT field_key, value FROM profile_values WHERE user_id=?', userId);
  for (const row of stored) values[row.field_key] = row.value;
  const user = get('SELECT full_name, phone, email, country FROM users WHERE id=?', userId);
  if (user) {
    if (!values.full_name && user.full_name) values.full_name = user.full_name;
    if (!values.phone && user.phone) values.phone = user.phone;
    if (!values.email && user.email) values.email = user.email;
    if (!values.country && user.country) values.country = user.country;
  }
  for (const field of form.fields) {
    if (values[field.field_key] !== undefined) continue;
    const last = get(
      `SELECT data FROM form_submissions WHERE user_id=? AND form_key=? ORDER BY id DESC LIMIT 1`,
      userId,
      form.form_key
    );
    if (last) {
      const data = parseJson(last.data, {});
      if (data[field.field_key] !== undefined) values[field.field_key] = data[field.field_key];
    }
  }
  return values;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function coerce(field, raw) {
  const value = raw;
  switch (field.type) {
    case 'number': {
      const n = Number(String(value ?? '').replace(/[^0-9.\-]/g, ''));
      return Number.isFinite(n) ? n : null;
    }
    case 'checkbox':
      return value === true || value === 'true' || value === 'on' || value === 1 || value === '1';
    case 'multiselect': {
      const list = Array.isArray(value) ? value : String(value || '').split(',').filter(Boolean);
      return list.map((item) => String(item).slice(0, 120));
    }
    case 'phone': {
      const normalized = normalizePhone(value);
      return normalized || null;
    }
    case 'email':
      return String(value || '').trim().toLowerCase();
    default:
      return String(value ?? '').slice(0, 4000).trim();
  }
}

/**
 * Server-side validation of a dynamic submission. Returns { data, errors } where
 * errors is a field-keyed map so the UI can highlight the exact input.
 */
export function validateSubmission(form, input = {}) {
  const data = {};
  const errors = {};
  for (const field of form.fields) {
    const present = Object.prototype.hasOwnProperty.call(input, field.field_key);
    const raw = present ? input[field.field_key] : undefined;
    if (!present || raw === '' || raw === null || raw === undefined) {
      if (field.is_required) errors[field.field_key] = 'required';
      continue;
    }
    const value = coerce(field, raw);
    if (field.is_required && (value === null || value === '' || (Array.isArray(value) && value.length === 0))) {
      errors[field.field_key] = 'required';
      continue;
    }
    if (value === null) {
      errors[field.field_key] = 'invalid';
      continue;
    }
    if (['select', 'radio'].includes(field.type) && field.options.length && !field.options.includes(value)) {
      errors[field.field_key] = 'invalid_option';
      continue;
    }
    if (field.type === 'multiselect' && field.options.length) {
      const invalid = value.find((item) => !field.options.includes(item));
      if (invalid) {
        errors[field.field_key] = 'invalid_option';
        continue;
      }
    }
    if (field.type === 'email' && value && !EMAIL_RE.test(value)) {
      errors[field.field_key] = 'invalid_email';
      continue;
    }
    if (field.type === 'url' && value && !/^https?:\/\/[^\s]+$/i.test(value)) {
      errors[field.field_key] = 'invalid_url';
      continue;
    }
    if (field.type === 'date' && value && !/^\d{4}-\d{2}-\d{2}/.test(value)) {
      errors[field.field_key] = 'invalid_date';
      continue;
    }
    if (field.type === 'number' && field.validation?.min !== undefined && value < field.validation.min) {
      errors[field.field_key] = 'too_small';
      continue;
    }
    data[field.field_key] = value;
  }
  return { data, errors };
}

export function saveSubmission(userId, form, data) {
  run(
    `INSERT INTO form_submissions(form_id, form_key, form_version, user_id, data) VALUES(?,?,?,?,?)`,
    form.id,
    form.form_key,
    form.version,
    userId,
    JSON.stringify(data)
  );
  for (const [key, value] of Object.entries(data)) {
    const scalar = Array.isArray(value) ? value.join(',') : String(value);
    if (!scalar) continue;
    run(
      `INSERT INTO profile_values(user_id, field_key, value, updated_at) VALUES(?,?,?,datetime('now'))
       ON CONFLICT(user_id, field_key) DO UPDATE SET value=excluded.value, updated_at=datetime('now')`,
      userId,
      key,
      scalar.slice(0, 4000)
    );
  }
}

export function latestSubmission(userId, formKey) {
  const row = get(
    'SELECT * FROM form_submissions WHERE user_id=? AND form_key=? ORDER BY id DESC LIMIT 1',
    userId,
    formKey
  );
  return row ? { ...row, data: parseJson(row.data, {}) } : null;
}

export function submissionForApplication(applicationId) {
  const row = get('SELECT * FROM role_applications WHERE id=?', applicationId);
  if (!row) return null;
  return { ...row, data: parseJson(row.data, {}) };
}
