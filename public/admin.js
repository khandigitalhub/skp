/* SKP Admin Console — control center SPA.
   Everything the site owner needs to run SKP without editing source code.
   No build step, no framework: plain ES module + fetch. */

const API = '/api';

const state = {
  lang: localStorage.getItem('skp.admin.lang') || 'bn',
  me: null,
  csrf: null,
  overview: null,
  section: 'dashboard',
  selectedForm: null,
  selectedTicket: null,
};

/* ------------------------------------------------------------------ utils */

const L = (bn, en) => (state.lang === 'bn' ? bn : en);

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') el.className = value;
      else if (key === 'html') el.innerHTML = value;
      else if (key === 'value') el.value = value;
      else if (key === 'checked') el.checked = Boolean(value);
      else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
      else el.setAttribute(key, value === true ? '' : value);
    }
  }
  for (const kid of kids.flat(4)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

function money(minor) {
  const value = Number(minor || 0) / 100;
  return `৳ ${value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function fmtDate(value) {
  if (!value) return '—';
  const iso = String(value).includes('T') ? value : String(value).replace(' ', 'T') + 'Z';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(state.lang === 'bn' ? 'bn-BD' : 'en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

const ERRORS = {
  csrf_failed: ['নিরাপত্তা টোকেন মেয়াদোত্তীর্ণ — আবার লগইন করুন।', 'Security token expired — please sign in again.'],
  unauthorized: ['অনুমতি নেই — লগইন করুন।', 'Not signed in.'],
  forbidden: ['এই কাজের অনুমতি আপনার নেই।', 'You do not have permission for this action.'],
  not_found: ['রেকর্ড পাওয়া যায়নি।', 'Record not found.'],
  invalid_credentials: ['মোবাইল নম্বর বা পাসওয়ার্ড ভুল।', 'Wrong phone number or password.'],
  account_suspended: ['অ্যাকাউন্ট স্থগিত।', 'Account suspended.'],
  field_required: ['প্রয়োজনীয় ঘর পূরণ করুন।', 'A required field is missing.'],
  empty_payload: ['কোনো তথ্য দেওয়া হয়নি।', 'Nothing to save.'],
  module_exists: ['এই মডিউল আগেই আছে।', 'That module already exists.'],
  form_exists: ['এই ফর্ম আগেই আছে।', 'That form already exists.'],
  field_exists: ['এই ফিল্ড কী আগেই আছে।', 'That field key already exists.'],
  form_not_found: ['ফর্ম পাওয়া যায়নি।', 'Form not found.'],
  field_not_found: ['ফিল্ড পাওয়া যায়নি।', 'Field not found.'],
  reason_required: ['কারণ লিখুন।', 'A reason is required.'],
  ticket_not_found: ['টিকিট পাওয়া যায়নি।', 'Ticket not found.'],
  lead_not_found: ['কনভার্সন পাওয়া যায়নি।', 'Conversion not found.'],
  invalid_json: ['JSON সঠিক নয়।', 'Invalid JSON.'],
  payload_too_large: ['ফাইল খুব বড়।', 'Payload too large.'],
  unsupported_image: ['শুধু PNG/JPEG/WEBP/GIF/SVG ছবি চলবে।', 'Only PNG/JPEG/WEBP/GIF/SVG images are allowed.'],
};

function errorText(err) {
  const code = err?.data?.error || err?.message || 'server_error';
  const pair = ERRORS[code];
  if (pair) return L(pair[0], pair[1]);
  if (err?.status === 403) return L('এই কাজের অনুমতি আপনার নেই।', 'You do not have permission for this action.');
  if (err?.status === 401) return L('আবার লগইন করুন।', 'Please sign in again.');
  return code;
}

function toast(message, kind = 'ok') {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  const node = h('div', { class: `toast ${kind}` }, message);
  root.append(node);
  setTimeout(() => node.remove(), 4200);
}

async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && state.csrf) headers['X-CSRF-Token'] = state.csrf;
  const res = await fetch(API + path, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = {};
  if (text) {
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
  }
  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

/* ------------------------------------------------------------- components */

function pill(status) {
  const label = String(status || '').replace(/_/g, ' ');
  return h('span', { class: `pill ${String(status || '').toLowerCase()}` }, label);
}

function card(title, ...body) {
  const header = Array.isArray(title)
    ? h('header', null, h('h2', null, title[0]), ...(title[1] ? [h('span', { class: 'muted small' }, title[1])] : []), h('span', { class: 'spacer' }), ...title.slice(2))
    : h('header', null, h('h2', null, title));
  return h('section', { class: 'card' }, header, h('div', { class: 'card-body' }, ...body));
}

function stat(label, value, hint) {
  return h('div', { class: 'stat' },
    h('div', { class: 'label' }, label),
    h('div', { class: 'value' }, value),
    hint ? h('div', { class: 'hint' }, hint) : null
  );
}

function empty(message) {
  return h('div', { class: 'empty' }, message || L('কোনো তথ্য নেই।', 'Nothing here yet.'));
}

function loading() {
  return h('div', { class: 'loading' }, L('লোড হচ্ছে…', 'Loading…'));
}

function table(headers, rows) {
  return h('div', { class: 'table-wrap' },
    h('table', null,
      h('thead', null, h('tr', null, ...headers.map((head) => h('th', null, head)))),
      h('tbody', null, ...rows)
    )
  );
}

function errorPanel(err) {
  return h('section', { class: 'card' },
    h('header', null, h('h2', null, L('লোড করা যায়নি', 'Could not load'))),
    h('p', { class: 'muted' }, errorText(err)),
    h('button', { class: 'btn ghost', onclick: () => renderSection() }, L('আবার চেষ্টা করুন', 'Retry'))
  );
}

/* ------------------------------------------------------------------ modal */

function openModal({ title, fields = [], values = {}, submitLabel, onSubmit, extra, wide = false }) {
  const root = document.getElementById('modalRoot');
  const body = h('form', { class: 'modal-body' });
  const controls = new Map();

  for (const field of fields) {
    const control = buildControl(field, values[field.k]);
    controls.set(field.k, control);
    body.append(control.wrap);
  }
  if (extra) body.append(extra);

  const close = () => root.replaceChildren();
  const saveBtn = h('button', { class: 'btn', type: 'submit' }, submitLabel || L('সংরক্ষণ', 'Save'));
  const form = h('form', {
    onsubmit: async (event) => {
      event.preventDefault();
      const payload = {};
      try {
        for (const [key, control] of controls) {
          const value = control.get();
          if (value !== undefined) payload[key] = value;
        }
      } catch (err) {
        toast(err.message, 'err');
        return;
      }
      saveBtn.disabled = true;
      try {
        await onSubmit(payload);
        close();
      } catch (err) {
        toast(errorText(err), 'err');
      } finally {
        saveBtn.disabled = false;
      }
    },
  }, body, h('footer', null,
    h('button', { class: 'btn ghost', type: 'button', onclick: close }, L('বাতিল', 'Cancel')),
    saveBtn
  ));

  const modal = h('div', { class: 'modal', style: wide ? 'width:min(920px,100%)' : null },
    h('header', null, h('h2', null, title), h('span', { class: 'spacer' }),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: close }, '✕')),
    form
  );
  const backdrop = h('div', { class: 'modal-backdrop', onclick: (event) => { if (event.target === backdrop) close(); } }, modal);
  root.replaceChildren(backdrop);
  const first = body.querySelector('input,select,textarea');
  if (first) first.focus();
  return { close };
}

function confirmAction(message, onYes, label) {
  openModal({
    title: L('নিশ্চিত করুন', 'Please confirm'),
    fields: [],
    extra: h('p', null, message),
    submitLabel: label || L('হ্যাঁ, নিশ্চিত', 'Yes, confirm'),
    onSubmit: async () => { await onYes(); },
  });
}

function buildControl(field, initial) {
  const type = field.t || 'text';
  const label = Array.isArray(field.l) ? L(field.l[0], field.l[1]) : field.l || field.k;
  const wrap = h('div', { class: 'field' }, h('label', null, label, field.req ? ' *' : ''));

  if (type === 'bool') {
    const input = h('input', { type: 'checkbox', checked: initial === undefined ? Boolean(field.def) : Boolean(initial) });
    wrap.append(h('label', { class: 'check' }, input, field.help ? (Array.isArray(field.help) ? L(field.help[0], field.help[1]) : field.help) : L('সক্রিয়', 'Enabled')));
    return { wrap, get: () => input.checked };
  }

  if (type === 'select') {
    const select = h('select', null, ...field.opts.map((opt) => {
      const value = Array.isArray(opt) ? opt[0] : opt;
      const text = Array.isArray(opt) ? L(opt[1], opt[2]) : opt;
      return h('option', { value }, text);
    }));
    if (initial !== undefined && initial !== null) select.value = String(initial);
    wrap.append(select);
    return { wrap, get: () => select.value };
  }

  if (type === 'textarea' || type === 'code') {
    const area = h('textarea', { class: type === 'code' ? 'code' : null, rows: type === 'code' ? 8 : 3 });
    area.value = initial === undefined || initial === null ? (type === 'code' ? '{}' : '') : (type === 'code' ? JSON.stringify(initial, null, 2) : String(initial));
    wrap.append(area);
    if (field.help) wrap.append(h('div', { class: 'help' }, Array.isArray(field.help) ? L(field.help[0], field.help[1]) : field.help));
    return {
      wrap,
      get: () => {
        if (type !== 'code') return area.value.trim();
        const raw = area.value.trim();
        if (!raw) return {};
        try { return JSON.parse(raw); } catch { throw new Error(L('JSON সঠিক নয়', 'Invalid JSON')); }
      },
    };
  }

  if (type === 'image') {
    const input = h('input', { type: 'text', value: initial || '', placeholder: '/uploads/…' });
    const file = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
    const preview = h('img', { class: 'thumb lg', alt: '', src: initial || '/assets/logo.svg' });
    const upload = h('button', {
      class: 'btn ghost sm', type: 'button',
      onclick: () => file.click(),
    }, L('আপলোড', 'Upload'));
    file.addEventListener('change', async () => {
      const chosen = file.files?.[0];
      if (!chosen) return;
      try {
        const url = await uploadImage(chosen);
        input.value = url;
        preview.src = url;
        toast(L('ছবি আপলোড হয়েছে', 'Image uploaded'));
      } catch (err) {
        toast(errorText(err), 'err');
      }
    });
    input.addEventListener('input', () => { preview.src = input.value || '/assets/logo.svg'; });
    wrap.append(h('div', { class: 'row' }, preview, h('div', { class: 'stack grow' }, input, upload)), file);
    return { wrap, get: () => input.value.trim() };
  }

  const input = h('input', {
    type: type === 'number' ? 'number' : type === 'password' ? 'password' : type === 'date' ? 'date' : 'text',
    value: initial === undefined || initial === null ? '' : String(initial),
    placeholder: field.ph ? (Array.isArray(field.ph) ? L(field.ph[0], field.ph[1]) : field.ph) : '',
  });
  wrap.append(input);
  if (field.help) wrap.append(h('div', { class: 'help' }, Array.isArray(field.help) ? L(field.help[0], field.help[1]) : field.help));
  return {
    wrap,
    get: () => {
      if (type === 'number') {
        if (input.value === '') return undefined;
        const n = Number(input.value);
        return Number.isFinite(n) ? n : 0;
      }
      return input.value.trim();
    },
  };
}

async function uploadImage(file) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(file);
  });
  const res = await api('/admin/media', { method: 'POST', body: { data_url: dataUrl } });
  return res.media.url;
}

/* ------------------------------------------------------------------- auth */

async function boot() {
  try {
    const me = await api('/auth/me');
    if (!me.user) {
      /* A fresh deployment has no admin yet: show the one-time setup form
         instead of a login form nobody can use. */
      const status = await api('/admin-setup/status').catch(() => ({}));
      return renderLogin(null, Boolean(status.needs_setup));
    }
    state.me = me.user;
    state.csrf = me.csrf;
    await loadOverview();
    renderShell();
  } catch {
    renderLogin();
  }
}

async function loadOverview() {
  state.overview = await api('/admin/overview');
}

function renderLogin(message, needsSetup = false) {
  if (needsSetup) return renderSetup();
  const root = document.getElementById('adminApp');
  const phone = h('input', { type: 'text', inputmode: 'tel', placeholder: '01XXXXXXXXX', autocomplete: 'username' });
  const password = h('input', { type: 'password', placeholder: '••••••••', autocomplete: 'current-password' });
  const button = h('button', { class: 'btn block', type: 'submit' }, L('লগইন', 'Sign in'));

  const form = h('form', {
    class: 'stack',
    onsubmit: async (event) => {
      event.preventDefault();
      button.disabled = true;
      try {
        const res = await api('/auth/login', { method: 'POST', body: { phone: phone.value.trim(), password: password.value } });
        state.me = res.user;
        state.csrf = res.csrf;
        await loadOverview();
        renderShell();
      } catch (err) {
        toast(errorText(err), 'err');
        if (err?.status === 403 && err?.data?.error === 'forbidden') {
          toast(L('এই অ্যাকাউন্টে অ্যাডমিন অনুমতি নেই।', 'This account has no admin permission.'), 'err');
        }
        button.disabled = false;
      }
    },
  },
    h('div', { class: 'field' }, h('label', null, L('মোবাইল নম্বর', 'Mobile number')), phone),
    h('div', { class: 'field' }, h('label', null, L('পাসওয়ার্ড', 'Password')), password),
    button,
    h('button', { class: 'link-btn', type: 'button', onclick: () => renderReset() },
      L('পাসওয়ার্ড ভুলে গেছেন বা সেটআপ অসম্পূর্ণ? নতুন পাসওয়ার্ড সেট করুন',
        'Forgot password or setup incomplete? Set a new password')),
    message ? h('p', { class: 'small muted' }, message) : null
  );

  root.replaceChildren(
    h('div', { class: 'login-wrap' },
      h('div', { class: 'login-card' },
        h('div', { class: 'brand' },
          h('img', { src: '/assets/logo.svg', alt: '' }),
          h('div', null, h('strong', null, 'SKP Admin Console'), h('span', null, 'Together We Grow...'))
        ),
        h('p', { class: 'muted small' },
          L('শুধু অনুমোদিত অ্যাডমিন ও স্টাফ অ্যাকাউন্ট এখানে লগইন করতে পারবে। সব লগইন অডিট লগে সংরক্ষিত হয়।',
            'Only authorised admin and staff accounts can sign in here. Every sign-in is written to the audit log.'))
        , form
      )
    )
  );
}

/* Recovery: the owner proves ownership with the one-time setup secret saved in
   Settings → Environment variables (ADMIN_BOOTSTRAP_SECRET), then sets a fresh
   password. The secret is never stored in code or in the browser. */
function renderReset(message) {
  const root = document.getElementById('adminApp');
  const secret = h('input', { type: 'password', placeholder: '••••••••', autocomplete: 'one-time-code' });
  const phone = h('input', { type: 'text', inputmode: 'tel', placeholder: '01XXXXXXXXX', autocomplete: 'username' });
  const password = h('input', { type: 'password', placeholder: '••••••••', autocomplete: 'new-password' });
  const confirm = h('input', { type: 'password', placeholder: '••••••••', autocomplete: 'new-password' });
  const button = h('button', { class: 'btn block', type: 'submit' }, L('নতুন পাসওয়ার্ড সেট করুন', 'Set new password'));

  const form = h('form', {
    class: 'stack',
    onsubmit: async (event) => {
      event.preventDefault();
      if (password.value !== confirm.value) {
        toast(L('দুটি পাসওয়ার্ড মিলছে না।', 'The two passwords do not match.'), 'err');
        return;
      }
      button.disabled = true;
      try {
        await api('/admin-setup/reset', {
          method: 'POST',
          body: { secret: secret.value.trim(), phone: phone.value.trim(), password: password.value },
        });
        const res = await api('/auth/login', { method: 'POST', body: { phone: phone.value.trim(), password: password.value } });
        state.me = res.user;
        state.csrf = res.csrf;
        await loadOverview();
        renderShell();
        toast(L('অ্যাডমিন পাসওয়ার্ড সেট হয়েছে।', 'Admin password set.'));
      } catch (err) {
        toast(errorText(err), 'err');
        button.disabled = false;
      }
    },
  },
    h('div', { class: 'field' }, h('label', null, L('সেটআপ সিক্রেট (Settings → Env Vars)', 'Setup secret (Settings → Env Vars)')), secret),
    h('div', { class: 'field' }, h('label', null, L('অ্যাডমিন মোবাইল নম্বর', 'Admin mobile number')), phone),
    h('div', { class: 'field' }, h('label', null, L('নতুন পাসওয়ার্ড', 'New password')), password),
    h('div', { class: 'field' }, h('label', null, L('পাসওয়ার্ড আবার', 'Repeat password')), confirm),
    button,
    h('button', { class: 'link-btn', type: 'button', onclick: () => renderLogin() },
      L('লগইনে ফিরে যান', 'Back to sign in')),
    message ? h('p', { class: 'small muted' }, message) : null
  );

  root.replaceChildren(
    h('div', { class: 'login-wrap' },
      h('div', { class: 'login-card' },
        h('div', { class: 'brand' },
          h('img', { src: '/assets/logo.svg', alt: '' }),
          h('div', null, h('strong', null, 'SKP Admin Console'), h('span', null, 'Together We Grow...'))
        ),
        h('p', { class: 'muted small' },
          L('এই ফর্মটি শুধু প্ল্যাটফর্মের মালিকের জন্য। সেটআপ সিক্রেট ছাড়া কেউ পাসওয়ার্ড পরিবর্তন করতে পারবে না।',
            'This form is for the platform owner only. Nobody can change the password without the setup secret.')),
        form
      )
    )
  );
}

/* First-run setup: the very first admin account, created once and then locked. */
function renderSetup() {
  const root = document.getElementById('adminApp');
  const name = h('input', { type: 'text', placeholder: L('আপনার নাম', 'Your name'), autocomplete: 'name' });
  const phone = h('input', { type: 'text', inputmode: 'tel', placeholder: '01XXXXXXXXX', autocomplete: 'username' });
  const password = h('input', { type: 'password', placeholder: '••••••••', autocomplete: 'new-password' });
  const confirm = h('input', { type: 'password', placeholder: '••••••••', autocomplete: 'new-password' });
  const button = h('button', { class: 'btn block', type: 'submit' }, L('অ্যাডমিন অ্যাকাউন্ট তৈরি করুন', 'Create admin account'));

  const form = h('form', {
    class: 'stack',
    onsubmit: async (event) => {
      event.preventDefault();
      if (password.value !== confirm.value) {
        toast(L('দুটি পাসওয়ার্ড মিলছে না।', 'The two passwords do not match.'), 'err');
        return;
      }
      button.disabled = true;
      try {
        await api('/admin-setup', {
          method: 'POST',
          body: { phone: phone.value.trim(), password: password.value, full_name: name.value.trim() },
        });
        const res = await api('/auth/login', { method: 'POST', body: { phone: phone.value.trim(), password: password.value } });
        state.me = res.user;
        state.csrf = res.csrf;
        await loadOverview();
        renderShell();
        toast(L('অ্যাডমিন অ্যাকাউন্ট তৈরি হয়েছে।', 'Admin account created.'));
      } catch (err) {
        toast(errorText(err), 'err');
        button.disabled = false;
      }
    },
  },
    h('div', { class: 'field' }, h('label', null, L('নাম', 'Name')), name),
    h('div', { class: 'field' }, h('label', null, L('মোবাইল নম্বর', 'Mobile number')), phone),
    h('div', { class: 'field' }, h('label', null, L('পাসওয়ার্ড', 'Password')), password),
    h('div', { class: 'field' }, h('label', null, L('পাসওয়ার্ড আবার', 'Repeat password')), confirm),
    button,
    h('button', { class: 'link-btn', type: 'button', onclick: () => renderReset() },
      L('আগের অ্যাডমিন পাসওয়ার্ড রিসেট করুন', 'Reset an existing admin password'))
  );

  root.replaceChildren(
    h('div', { class: 'login-wrap' },
      h('div', { class: 'login-card' },
        h('div', { class: 'brand' },
          h('img', { src: '/assets/logo.svg', alt: '' }),
          h('div', null, h('strong', null, 'SKP Admin Console'), h('span', null, 'Together We Grow...'))
        ),
        h('p', { class: 'muted small' },
          L('প্রথমবার সেটআপ: এখনো কোনো অ্যাডমিন নেই। এই ফর্ম দিয়ে প্রথম (সুপার) অ্যাডমিন অ্যাকাউন্ট তৈরি করুন — অ্যাকাউন্ট তৈরি হওয়ার পর ফর্মটি স্থায়ীভাবে বন্ধ হয়ে যাবে।',
            'First-run setup: no admin exists yet. Create the first (super) admin account here — the form closes permanently once one admin exists.')),
        form
      )
    )
  );
}

/* ------------------------------------------------------------------ shell */
const SECTIONS = [
  {
    group: ['সারসংক্ষেপ', 'Overview'],
    items: [
      { id: 'dashboard', label: ['ড্যাশবোর্ড', 'Dashboard'] },
    ],
  },
  {
    group: ['কনটেন্ট', 'Content'],
    items: [
      { id: 'homepage', label: ['হোমপেজ বিল্ডার', 'Homepage builder'] },
      { id: 'banners', label: ['ব্যানার স্লাইডার', 'Banners & slider'] },
      { id: 'categories', label: ['ক্যাটাগরি', 'Categories'] },
      { id: 'offers', label: ['কুপন ও অফার', 'Coupons & offers'] },
      { id: 'pages', label: ['পলিসি পেজ', 'CMS pages'] },
      { id: 'translations', label: ['ভাষা ও অনুবাদ', 'Translations'] },
      { id: 'media', label: ['মিডিয়া লাইব্রেরি', 'Media library'] },
    ],
  },
  {
    group: ['বাণিজ্য', 'Commerce'],
    items: [
      { id: 'orders', label: ['অর্ডার', 'Orders'] },
      { id: 'listings', label: ['বাই ও সেল মডারেশন', 'Listing moderation'] },
    ],
  },
  {
    group: ['ব্যবহারকারী', 'People'],
    items: [
      { id: 'users', label: ['ইউজার ও রোল', 'Users & roles'] },
      { id: 'applications', label: ['আবেদন অনুমোদন', 'Applications'] },
    ],
  },
  {
    group: ['মার্কেটিং', 'Growth'],
    items: [
      { id: 'campaigns', label: ['CPA ক্যাম্পেইন', 'CPA campaigns'] },
      { id: 'cpa', label: ['কনভার্সন যাচাই', 'Conversion review'] },
      { id: 'ads', label: ['বিজ্ঞাপন', 'Advertisements'] },
    ],
  },
  {
    group: ['অর্থ', 'Finance'],
    items: [
      { id: 'finance', label: ['ওয়ালেট ও উইথড্র', 'Wallet & withdrawals'] },
      { id: 'payment-methods', label: ['পেমেন্ট পদ্ধতি', 'Payment methods'] },
    ],
  },
  {
    group: ['সাপোর্ট', 'Support'],
    items: [
      { id: 'support', label: ['সাপোর্ট টিকিট', 'Support tickets'] },
      { id: 'reports', label: ['রিপোর্ট ও অভিযোগ', 'Reports'] },
    ],
  },
  {
    group: ['সিস্টেম', 'System'],
    items: [
      { id: 'forms', label: ['ডাইনামিক ফর্ম', 'Dynamic forms'] },
      { id: 'modules', label: ['মডিউল ম্যানেজার', 'Module manager'] },
      { id: 'locations', label: ['লোকেশন ম্যানেজমেন্ট', 'Location management'] },
      { id: 'settings', label: ['সাইট সেটিংস', 'Site settings'] },
      { id: 'integrations', label: ['ইন্টিগ্রেশন', 'Integrations'] },
      { id: 'audit', label: ['অডিট লগ', 'Audit log'] },
      { id: 'backup', label: ['ব্যাকআপ ও নির্দেশিকা', 'Backup & guide'] },
    ],
  },
];

function renderShell() {
  const root = document.getElementById('adminApp');
  const nav = h('nav', null);
  for (const group of SECTIONS) {
    nav.append(h('div', { class: 'nav-group' }, L(group.group[0], group.group[1])));
    for (const item of group.items) {
      nav.append(h('button', {
        class: 'nav-item',
        type: 'button',
        'aria-current': item.id === state.section ? 'page' : null,
        onclick: () => navigate(item.id),
      }, L(item.label[0], item.label[1])));
    }
  }

  const langSelect = h('select', { style: 'width:auto' },
    h('option', { value: 'bn' }, 'বাংলা'),
    h('option', { value: 'en' }, 'English')
  );
  langSelect.value = state.lang;
  langSelect.addEventListener('change', () => {
    state.lang = langSelect.value;
    localStorage.setItem('skp.admin.lang', state.lang);
    renderShell();
  });

  root.replaceChildren(
    h('div', { class: 'shell' },
      h('aside', { class: 'sidebar' },
        h('div', { class: 'sidebar-brand' },
          h('img', { src: '/assets/logo.svg', alt: '' }),
          h('div', null, h('b', null, 'SKP Admin'), h('small', null, L('কন্ট্রোল সেন্টার', 'Control center')))
        ),
        nav
      ),
      h('div', { class: 'main' },
        h('header', { class: 'topbar' },
          h('button', { class: 'icon-btn', id: 'navToggle', type: 'button', 'aria-label': 'Menu', onclick: () => document.body.classList.toggle('nav-open') }, '☰'),
          h('div', null,
            h('div', { class: 'page-title' }, L(currentLabel()[0], currentLabel()[1])),
            h('div', { class: 'page-sub' }, state.me?.full_name || state.me?.phone || '')
          ),
          h('span', { class: 'spacer' }),
          h('a', { class: 'btn ghost sm', href: '/', target: '_blank', rel: 'noopener' }, L('সাইট দেখুন', 'View site')),
          langSelect,
          h('button', {
            class: 'icon-btn', type: 'button', 'aria-label': L('লগআউট', 'Sign out'),
            onclick: async () => {
              try { await api('/auth/logout', { method: 'POST', body: {} }); } catch { /* ignore */ }
              state.me = null; state.csrf = null; state.overview = null;
              renderLogin();
            },
          }, '⏻')
        ),
        h('main', { class: 'content', id: 'adminContent' }, loading())
      )
    )
  );
  renderSection();
}

function currentLabel() {
  for (const group of SECTIONS) for (const item of group.items) if (item.id === state.section) return item.label;
  return ['ড্যাশবোর্ড', 'Dashboard'];
}

function navigate(section) {
  state.section = section;
  document.body.classList.remove('nav-open');
  for (const btn of document.querySelectorAll('.nav-item')) {
    const label = btn.textContent;
    btn.removeAttribute('aria-current');
    if (label === L(currentLabel()[0], currentLabel()[1])) btn.setAttribute('aria-current', 'page');
  }
  const title = document.querySelector('.page-title');
  if (title) title.textContent = L(currentLabel()[0], currentLabel()[1]);
  renderSection();
}

async function renderSection() {
  const host = document.getElementById('adminContent');
  if (!host) return;
  host.replaceChildren(loading());
  const renderers = {
    dashboard: renderDashboard,
    homepage: renderHomepage,
    banners: renderBanners,
    categories: renderCategories,
    offers: () => renderResource('offers'),
    pages: () => renderResource('cms-pages'),
    translations: renderTranslations,
    media: renderMedia,
    orders: renderOrders,
    listings: renderListings,
    users: renderUsers,
    applications: renderApplications,
    campaigns: () => renderResource('campaigns'),
    cpa: renderCpaReview,
    ads: () => renderResource('ads'),
    finance: renderFinance,
    'payment-methods': () => renderResource('payment-methods'),
    support: renderSupport,
    reports: renderReports,
    forms: renderForms,
    modules: renderModules,
    settings: renderSettings,
    integrations: renderIntegrations,
    audit: renderAudit,
    backup: renderBackup,
  };
  renderers.locations = renderLocations;
  const render = renderers[state.section] || renderDashboard;
  try {
    const nodes = await render();
    host.replaceChildren(...(Array.isArray(nodes) ? nodes : [nodes]));
  } catch (err) {
    host.replaceChildren(errorPanel(err));
  }
}

/* -------------------------------------------------------------- dashboard */

async function renderDashboard() {
  const data = state.overview || (await loadOverview(), state.overview);
  const counts = data.counts || {};
  const modules = data.modules || [];

  const quick = [
    { id: 'applications', label: ['অনুমোদনের অপেক্ষায় আবেদন', 'Applications awaiting review'], value: counts.pending_applications },
    { id: 'listings', label: ['অনুমোদনের অপেক্ষায় লিস্টিং', 'Listings awaiting review'], value: counts.pending_listings },
    { id: 'finance', label: ['অপেক্ষমাণ উইথড্র', 'Pending withdrawals'], value: counts.pending_withdrawals },
    { id: 'support', label: ['খোলা সাপোর্ট টিকিট', 'Open support tickets'], value: counts.open_tickets },
    { id: 'reports', label: ['খোলা অভিযোগ', 'Open reports'], value: counts.reports },
  ];

  return [
    h('div', { class: 'grid cols-4' },
      stat(L('মোট ব্যবহারকারী', 'Total users'), counts.users ?? 0),
      stat(L('অর্ডার', 'Orders'), counts.orders ?? 0),
      stat(L('সার্ভিস বুকিং', 'Service bookings'), counts.bookings ?? 0),
      stat(L('প্রোডাক্ট', 'Products'), counts.products ?? 0),
      stat(L('সার্ভিস', 'Services'), counts.services ?? 0),
      stat(L('বাই ও সেল লিস্টিং', 'Buy & Sell listings'), counts.listings ?? 0),
      stat(L('CPA ক্লিক', 'CPA clicks'), counts.clicks ?? 0),
      stat(L('CPA লিড', 'CPA leads'), counts.leads ?? 0)
    ),
    card([L('যেগুলো আপনার অপেক্ষায়', 'Waiting for you')],
      h('div', { class: 'grid cols-3' },
        ...quick.map((item) => h('button', {
          class: 'stat', type: 'button', style: 'text-align:left;cursor:pointer',
          onclick: () => navigate(item.id),
        },
          h('div', { class: 'label' }, L(item.label[0], item.label[1])),
          h('div', { class: 'value' }, item.value ?? 0)
        ))
      )
    ),
    card([L('মডিউল অবস্থা', 'Module status'), L('চালু/বন্ধ এক ক্লিকে', 'Toggle in one click')],
      h('div', { class: 'chips' },
        ...modules.map((mod) => h('button', {
          class: 'chip', type: 'button', 'aria-pressed': mod.enabled ? 'true' : 'false',
          onclick: async () => {
            try {
              await api(`/admin/modules/${mod.module_key}`, { method: 'PATCH', body: { enabled: !mod.enabled } });
              await loadOverview();
              toast(L('মডিউল হালনাগাদ হয়েছে', 'Module updated'));
              renderSection();
            } catch (err) { toast(errorText(err), 'err'); }
          },
        }, `${L(mod.label_bn || mod.module_key, mod.label_en || mod.module_key)} · ${mod.enabled ? L('চালু', 'on') : L('বন্ধ', 'off')}`))
      )
    ),
    card([L('ইন্টিগ্রেশন অবস্থা', 'Integration status')],
      h('p', { class: 'muted small' },
        L('যে ইন্টিগ্রেশন কনফিগার করা নেই সেটি মিথ্যা সফলতা দেখানো হয় না — SMS, পেমেন্ট ও ইমেইল সত্যিই সংযুক্ত না হলে নিচে "সংযুক্ত নয়" দেখাবে।',
          'Unconfigured integrations are never faked. If SMS, payments or email are not connected, they show as not configured below.')),
      integrationsList(data.integrations),
      h('div', { class: 'row', style: 'margin-top:.6rem' },
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => navigate('integrations') }, L('ইন্টিগ্রেশন সেট করুন', 'Configure integrations')))
    ),
    card([L('দ্রুত কাজ', 'Quick actions')],
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => navigate('homepage') }, L('হোমপেজ সাজান', 'Edit homepage')),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => navigate('banners') }, L('ব্যানার যোগ করুন', 'Add banner')),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => navigate('forms') }, L('নতুন ফর্ম', 'New form')),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => navigate('settings') }, L('সাইট সেটিংস', 'Site settings'))
      )
    ),
  ];
}

function integrationsList(integrations) {
  if (!integrations) return h('p', { class: 'muted small' }, L('তথ্য নেই', 'No data'));
  const entries = Array.isArray(integrations)
    ? integrations.map((item) => [item.key || item.name, item])
    : Object.entries(integrations);
  if (!entries.length) return h('p', { class: 'muted small' }, L('তথ্য নেই', 'No data'));
  return h('div', { class: 'table-wrap' },
    h('table', null,
      h('thead', null, h('tr', null, h('th', null, L('ইন্টিগ্রেশন', 'Integration')), h('th', null, L('অবস্থা', 'Status')))),
      h('tbody', null, ...entries.map(([key, value]) => {
        const configured = typeof value === 'boolean' ? value : Boolean(value?.configured);
        return h('tr', null,
          h('td', { class: 'mono' }, String(key)),
          h('td', null, h('span', { class: `pill ${configured ? 'active' : 'pending'}` }, configured ? L('সংযুক্ত', 'configured') : L('সংযুক্ত নয়', 'not configured')))
        );
      }))
    )
  );
}

/* --------------------------------------------------------------- settings */

async function renderSettings() {
  const data = await api('/admin/settings');
  const items = data.settings || [];
  const cards = items.map((row) => {
    const area = h('textarea', { class: 'code', rows: 10 });
    area.value = JSON.stringify(row.setting_value ?? {}, null, 2);
    const pub = h('input', { type: 'checkbox', checked: Boolean(row.is_public) });
    return h('section', { class: 'card' },
      h('header', null, h('h2', { class: 'mono' }, row.setting_key),
        h('span', { class: 'spacer' }),
        h('label', { class: 'check' }, pub, L('পাবলিক', 'Public')),
        h('button', {
          class: 'btn sm', type: 'button',
          onclick: async () => {
            let value;
            try { value = JSON.parse(area.value || '{}'); } catch { return toast(L('JSON সঠিক নয়', 'Invalid JSON'), 'err'); }
            try {
              await api(`/admin/settings/${encodeURIComponent(row.setting_key)}`, { method: 'PUT', body: { value, is_public: pub.checked } });
              toast(L('সেটিংস সংরক্ষিত', 'Settings saved'));
              renderSection();
            } catch (err) { toast(errorText(err), 'err'); }
          },
        }, L('সংরক্ষণ', 'Save'))
      ),
      h('p', { class: 'muted small' }, L('JSON আকারে মান সম্পাদনা করুন।', 'Edit the value as JSON.')),
      area
    );
  });

  const addBtn = h('button', {
    class: 'btn ghost', type: 'button',
    onclick: () => openModal({
      title: L('নতুন সেটিংস কী', 'New settings key'),
      fields: [
        { k: 'key', l: ['কী', 'Key'], req: true, ph: ['যেমন site', 'e.g. site'] },
        { k: 'value', l: ['মান (JSON)', 'Value (JSON)'], t: 'code' },
        { k: 'is_public', l: ['পাবলিক', 'Public'], t: 'bool' },
      ],
      onSubmit: async (payload) => {
        await api(`/admin/settings/${encodeURIComponent(payload.key)}`, { method: 'PUT', body: { value: payload.value || {}, is_public: Boolean(payload.is_public) } });
        toast(L('যোগ হয়েছে', 'Added'));
        renderSection();
      },
    }),
  }, L('নতুন কী যোগ করুন', 'Add key'));

  return [
    card([L('সাইট সেটিংস', 'Site settings'), L('নাম, লোগো, রঙ, SEO, যোগাযোগ', 'Name, logo, colours, SEO, contact')], h('p', { class: 'muted small' },
      L('এখানে পরিবর্তন করলে সাইটে সাথে সাথে প্রতিফলিত হয় — কোড এডিট করতে হবে না।', 'Changes here apply to the live site immediately — no code edits needed.'))),
    ...(cards.length ? cards : [card(L('সেটিংস', 'Settings'), empty(L('এখনো কোনো সেটিংস নেই।', 'No settings yet.')))]),
    h('div', { class: 'row' }, addBtn),
    card([L('ডেমো কনটেন্ট', 'Demo content'), L('নমুনা পণ্য, সেবা, লিস্টিং ও ক্যাম্পেইন', 'Sample products, services, listings and campaigns')],
      h('p', { class: 'muted small' },
        L('আসল কনটেন্ট যোগ করার পর এই বাটন দিয়ে ডেমো ডেটা সরিয়ে দিন। অর্ডারে থাকা পণ্য মুছে ফেলা হয় না, শুধু নিষ্ক্রিয় করা হয় যাতে পুরোনো অর্ডার নষ্ট না হয়।',
          'Use this after adding real content. Products referenced by orders are deactivated instead of deleted, so old orders stay intact.')),
      h('button', {
        class: 'btn ghost', type: 'button',
        onclick: async (event) => {
          event.currentTarget.disabled = true;
          try {
            const res = await api('/admin/demo/purge', { method: 'POST', body: {} });
            const count = res.removed ?? res.deleted ?? res.count ?? 0;
            toast(L(`ডেমো ডেটা সরানো হয়েছে: ${count}`, `Demo rows removed: ${count}`));
            renderSection();
          } catch (err) {
            toast(errorText(err), 'err');
            event.currentTarget.disabled = false;
          }
        },
      }, L('ডেমো কনটেন্ট মুছুন', 'Purge demo content'))),
  ];
}

/* --------------------------------------------------------------- homepage */

async function renderHomepage() {
  const data = await api('/admin/homepage-sections');
  const items = data.items || [];

  const move = async (index, delta) => {
    const ids = items.map((row) => row.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    try {
      await api('/admin/homepage-sections/reorder', { method: 'POST', body: { ids } });
      toast(L('ক্রম সংরক্ষিত', 'Order saved'));
      renderSection();
    } catch (err) { toast(errorText(err), 'err'); }
  };

  const rows = items.map((row, index) => h('tr', null,
    h('td', { class: 'nowrap' },
      h('button', { class: 'btn subtle', type: 'button', onclick: () => move(index, -1) }, '↑'),
      h('button', { class: 'btn subtle', type: 'button', onclick: () => move(index, 1) }, '↓')
    ),
    h('td', null, h('div', null, L(row.title_bn || row.section_key, row.title_en || row.section_key)), h('div', { class: 'mono muted small' }, row.section_key)),
    h('td', null, row.layout || '—'),
    h('td', null, row.is_active ? h('span', { class: 'pill active' }, L('দৃশ্যমান', 'visible')) : h('span', { class: 'pill' }, L('লুকানো', 'hidden'))),
    h('td', null, h('div', { class: 'actions' },
      h('button', {
        class: 'btn subtle sm', type: 'button',
        onclick: async () => {
          try {
            await api(`/admin/homepage-sections/${row.id}`, { method: 'PATCH', body: { is_active: !row.is_active } });
            renderSection();
          } catch (err) { toast(errorText(err), 'err'); }
        },
      }, row.is_active ? L('লুকান', 'Hide') : L('দেখান', 'Show')),
      h('button', { class: 'btn subtle sm', type: 'button', onclick: () => editSection(row) }, L('সম্পাদনা', 'Edit')),
      h('button', {
        class: 'btn subtle sm', type: 'button',
        onclick: () => confirmAction(L('এই সেকশন মুছে ফেলবেন?', 'Delete this section?'), async () => {
          await api(`/admin/homepage-sections/${row.id}`, { method: 'DELETE' });
          toast(L('মুছে ফেলা হয়েছে', 'Deleted'));
          renderSection();
        }),
      }, L('মুছুন', 'Delete'))
    ))
  ));

  return [
    card([L('হোমপেজ বিল্ডার', 'Homepage builder'), L('সেকশন যোগ, বিন্যাস, ক্রম ও দৃশ্যমানতা', 'Add, order, layout and visibility')],
      h('p', { class: 'muted small' }, L('মূল পাঁচ ক্যাটাগরি সবসময় একই ক্রমে থাকবে। এরপরের সেকশনগুলো আপনি নিজেই সাজাতে পারবেন।',
        'The five core categories always keep their order. Every section after that is yours to arrange.')),
      items.length ? table([L('ক্রম', 'Order'), L('সেকশন', 'Section'), L('লেআউট', 'Layout'), L('অবস্থা', 'Status'), ''], rows) : empty()
    ),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', onclick: () => editSection(null) }, L('নতুন সেকশন', 'New section')),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => navigate('banners') }, L('ব্যানার ম্যানেজার', 'Banner manager'))
    ),
  ];
}

function editSection(row) {
  const fields = [
    { k: 'section_key', l: ['সেকশন কী', 'Section key'], req: true, ph: ['যেমন popular_services', 'e.g. popular_services'] },
    { k: 'title_bn', l: ['শিরোনাম (বাংলা)', 'Title (Bangla)'] },
    { k: 'title_en', l: ['শিরোনাম (English)', 'Title (English)'] },
    { k: 'subtitle_bn', l: ['উপ-শিরোনাম (বাংলা)', 'Subtitle (Bangla)'] },
    { k: 'subtitle_en', l: ['উপ-শিরোনাম (English)', 'Subtitle (English)'] },
    {
      k: 'layout', l: ['লেআউট', 'Layout'], t: 'select',
      opts: [['grid', 'Grid'], ['carousel', 'Carousel'], ['list', 'List'], ['banner', 'Banner'], ['bento', 'Bento']],
    },
    { k: 'config', l: ['কনফিগ (JSON)', 'Config (JSON)'], t: 'code', help: ['যেমন {"limit": 8, "module": "shopping"}', 'e.g. {"limit": 8, "module": "shopping"}'] },
    { k: 'sort_order', l: ['ক্রম', 'Sort order'], t: 'number' },
    { k: 'is_active', l: ['দৃশ্যমান', 'Visible'], t: 'bool' },
  ];
  openModal({
    title: row ? L('সেকশন সম্পাদনা', 'Edit section') : L('নতুন সেকশন', 'New section'),
    fields,
    values: row || { is_active: true, layout: 'grid', sort_order: 10, config: { limit: 8 } },
    onSubmit: async (payload) => {
      if (row) await api(`/admin/homepage-sections/${row.id}`, { method: 'PATCH', body: payload });
      else await api('/admin/homepage-sections', { method: 'POST', body: payload });
      toast(L('সংরক্ষিত', 'Saved'));
      renderSection();
    },
  });
}

/* ---------------------------------------------------------------- banners */

async function renderBanners() {
  const [banners, groups] = await Promise.all([api('/admin/banners'), api('/admin/banner-groups')]);
  const items = banners.items || [];
  const groupItems = groups.items || [];

  const rows = items.map((row) => h('tr', null,
    h('td', null, row.image_url ? h('img', { class: 'thumb lg', src: row.image_url, alt: row.alt_text || '' }) : h('div', { class: 'thumb' })),
    h('td', null, h('div', null, row.title || '—'), h('div', { class: 'muted small' }, row.subtitle || '')),
    h('td', { class: 'mono small' }, row.group_key || 'home_hero'),
    h('td', { class: 'nowrap small' }, `${row.starts_at || '—'} → ${row.ends_at || '—'}`),
    h('td', null, row.is_active ? h('span', { class: 'pill active' }, L('চালু', 'active')) : h('span', { class: 'pill' }, L('বন্ধ', 'off'))),
    h('td', null, h('div', { class: 'actions' },
      h('button', { class: 'btn subtle sm', type: 'button', onclick: () => editBanner(row) }, L('সম্পাদনা', 'Edit')),
      h('button', {
        class: 'btn subtle sm', type: 'button',
        onclick: () => confirmAction(L('ব্যানার মুছে ফেলবেন?', 'Delete this banner?'), async () => {
          await api(`/admin/banners/${row.id}`, { method: 'DELETE' });
          toast(L('মুছে ফেলা হয়েছে', 'Deleted'));
          renderSection();
        }),
      }, L('মুছুন', 'Delete'))
    ))
  ));

  const groupRows = groupItems.map((row) => h('tr', null,
    h('td', { class: 'mono' }, row.group_key),
    h('td', null, L(row.title_bn, row.title_en)),
    h('td', null, `${row.interval_seconds || 5}s`),
    h('td', null, row.autoplay ? L('স্বয়ংক্রিয়', 'autoplay') : L('ম্যানুয়াল', 'manual')),
    h('td', null, h('div', { class: 'actions' },
      h('button', { class: 'btn subtle sm', type: 'button', onclick: () => editBannerGroup(row) }, L('সম্পাদনা', 'Edit')),
      h('button', {
        class: 'btn subtle sm', type: 'button',
        onclick: () => confirmAction(L('গ্রুপ মুছে ফেলবেন?', 'Delete this group?'), async () => {
          await api(`/admin/banner-groups/${encodeURIComponent(row.group_key)}`, { method: 'DELETE' });
          toast(L('মুছে ফেলা হয়েছে', 'Deleted'));
          renderSection();
        }),
      }, L('মুছুন', 'Delete'))
    ))
  ));

  return [
    card([L('ব্যানার স্লাইডার', 'Banner slider'), L('ছবি, টেক্সট, লিংক, সময়সূচি ও স্লাইডার গতি', 'Images, text, links, schedule and slider speed')],
      items.length ? table([L('ছবি', 'Image'), L('শিরোনাম', 'Title'), L('গ্রুপ', 'Group'), L('সময়সূচি', 'Schedule'), L('অবস্থা', 'Status'), ''], rows) : empty(),
      h('div', { class: 'row', style: 'margin-top:.7rem' },
        h('button', { class: 'btn', type: 'button', onclick: () => editBanner(null) }, L('নতুন ব্যানার', 'New banner')),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => editBannerGroup(null) }, L('নতুন স্লাইডার গ্রুপ', 'New slider group'))
      )
    ),
    card([L('স্লাইডার গ্রুপ', 'Slider groups'), L('ইন্টারভাল ৩/৫/৭/১০/১৫/২০ সেকেন্ড বা কাস্টম', 'Interval 3/5/7/10/15/20 seconds or custom')],
      groupItems.length ? table([L('কী', 'Key'), L('নাম', 'Name'), L('ইন্টারভাল', 'Interval'), L('মোড', 'Mode'), ''], groupRows) : empty()
    ),
  ];
}

/* Category manager: every module's categories, sub-categories, icon, image and
   order are editable here, so new categories never need a code change. */
async function renderCategories() {
  const data = await api('/admin/categories');
  const items = data.items || [];
  const byId = new Map(items.map((row) => [row.id, row]));
  const moduleLabel = { shopping: 'Shopping', service: 'Service', buy_sell: 'Buy & Sell', cpa: 'CPA Marketing', others: 'Others' };

  const rows = items.map((row) => {
    const parent = row.parent_id ? byId.get(row.parent_id) : null;
    return h('tr', null,
      h('td', null,
        h('div', null, L(row.name_bn, row.name_en)),
        h('div', { class: 'muted small mono' }, row.slug || '—')),
      h('td', { class: 'small' }, moduleLabel[row.module_key] || row.module_key || '—'),
      h('td', { class: 'small' }, row.parent_id ? (parent ? L(parent.name_bn, parent.name_en) : row.parent_id) : L('মূল ক্যাটাগরি', 'Root')),
      h('td', { class: 'small' }, row.icon || '—'),
      h('td', { class: 'mono small' }, String(row.sort_order ?? 0)),
      h('td', null, row.is_active ? h('span', { class: 'pill active' }, L('চালু', 'active')) : h('span', { class: 'pill' }, L('বন্ধ', 'off'))),
      h('td', null, h('div', { class: 'actions' },
        h('button', { class: 'btn subtle sm', type: 'button', onclick: () => editResource('categories', row) }, L('সম্পাদনা', 'Edit')),
        h('button', {
          class: 'btn subtle sm', type: 'button',
          onclick: () => confirmAction(L('ক্যাটাগরি মুছে ফেলবেন?', 'Delete this category?'), async () => {
            await api(`/admin/categories/${encodeURIComponent(row.id)}`, { method: 'DELETE' });
            toast(L('মুছে ফেলা হয়েছে', 'Deleted'));
            renderSection();
          }),
        }, L('মুছুন', 'Delete'))
      ))
    );
  });

  return [
    card([L('ক্যাটাগরি', 'Categories'), L('মডিউলভিত্তিক ক্যাটাগরি, সাব-ক্যাটাগরি, আইকন, ছবি ও অবস্থান', 'Categories per module with sub-categories, icons, images and position')],
      items.length
        ? table([L('নাম', 'Name'), L('মডিউল', 'Module'), L('প্যারেন্ট', 'Parent'), L('আইকন', 'Icon'), L('ক্রম', 'Order'), L('অবস্থা', 'Status'), ''], rows)
        : empty(),
      h('div', { class: 'row', style: 'margin-top:.7rem' },
        h('button', { class: 'btn', type: 'button', onclick: () => editResource('categories', null) }, L('নতুন ক্যাটাগরি', 'New category'))
      )
    ),
  ];
}

function editBanner(row) {
  openModal({
    title: row ? L('ব্যানার সম্পাদনা', 'Edit banner') : L('নতুন ব্যানার', 'New banner'),
    wide: true,
    fields: [
      { k: 'group_key', l: ['গ্রুপ কী', 'Group key'], ph: 'home_hero' },
      { k: 'title', l: ['শিরোনাম', 'Title'] },
      { k: 'subtitle', l: ['উপ-শিরোনাম', 'Subtitle'] },
      { k: 'image_url', l: ['ডেস্কটপ ছবি', 'Desktop image'], t: 'image' },
      { k: 'mobile_image_url', l: ['মোবাইল ছবি', 'Mobile image'], t: 'image' },
      { k: 'alt_text', l: ['Alt টেক্সট', 'Alt text'] },
      { k: 'cta_text', l: ['বাটন লেখা', 'Button text'] },
      { k: 'target_url', l: ['গন্তব্য লিংক', 'Destination link'] },
      { k: 'sort_order', l: ['ক্রম', 'Sort order'], t: 'number' },
      { k: 'starts_at', l: ['শুরু (YYYY-MM-DD HH:MM)', 'Starts (YYYY-MM-DD HH:MM)'] },
      { k: 'ends_at', l: ['শেষ (YYYY-MM-DD HH:MM)', 'Ends (YYYY-MM-DD HH:MM)'] },
      { k: 'is_active', l: ['চালু', 'Active'], t: 'bool' },
    ],
    values: row || { group_key: 'home_hero', is_active: true, sort_order: 0 },
    onSubmit: async (payload) => {
      if (row) await api(`/admin/banners/${row.id}`, { method: 'PATCH', body: payload });
      else await api('/admin/banners', { method: 'POST', body: payload });
      toast(L('সংরক্ষিত', 'Saved'));
      renderSection();
    },
  });
}

function editBannerGroup(row) {
  openModal({
    title: row ? L('স্লাইডার গ্রুপ সম্পাদনা', 'Edit slider group') : L('নতুন স্লাইডার গ্রুপ', 'New slider group'),
    fields: [
      { k: 'group_key', l: ['গ্রুপ কী', 'Group key'], req: !row, ph: 'home_hero' },
      { k: 'title_bn', l: ['নাম (বাংলা)', 'Name (Bangla)'], req: true },
      { k: 'title_en', l: ['নাম (English)', 'Name (English)'], req: true },
      { k: 'autoplay', l: ['স্বয়ংক্রিয় স্লাইড', 'Autoplay'], t: 'bool' },
      {
        k: 'interval_seconds', l: ['ইন্টারভাল (সেকেন্ড)', 'Interval (seconds)'], t: 'select',
        opts: [['3', '3s'], ['5', '5s'], ['7', '7s'], ['10', '10s'], ['15', '15s'], ['20', '20s']],
      },
      { k: 'transition', l: ['ট্রানজিশন', 'Transition'], t: 'select', opts: [['slide', 'Slide'], ['fade', 'Fade']] },
      { k: 'show_dots', l: ['ডট দেখান', 'Show dots'], t: 'bool' },
      { k: 'show_arrows', l: ['অ্যারো দেখান', 'Show arrows'], t: 'bool' },
      { k: 'is_active', l: ['চালু', 'Active'], t: 'bool' },
    ],
    values: row || { autoplay: true, interval_seconds: 5, transition: 'slide', show_dots: true, show_arrows: true, is_active: true },
    onSubmit: async (payload) => {
      if (row) await api(`/admin/banner-groups/${encodeURIComponent(row.group_key)}`, { method: 'PATCH', body: payload });
      else await api('/admin/banner-groups', { method: 'POST', body: payload });
      toast(L('সংরক্ষিত', 'Saved'));
      renderSection();
    },
  });
}

/* ------------------------------------------------------- generic resource */

const RESOURCES = {
  categories: {
    path: '/admin/categories',
    title: ['ক্যাটাগরি', 'Categories'],
    note: ['ক্যাটাগরি, সাব-ক্যাটাগরি, আইকন, ছবি ও অবস্থান নিজেই নিয়ন্ত্রণ করুন।', 'Control categories, sub-categories, icons, images and position.'],
    fields: [
      { k: 'module_key', l: ['মডিউল', 'Module'], t: 'select', opts: [['shopping', 'Shopping'], ['service', 'Service'], ['buy_sell', 'Buy & Sell'], ['cpa', 'CPA Marketing'], ['others', 'Others']] },
      { k: 'parent_id', l: ['প্যারেন্ট ক্যাটাগরি আইডি', 'Parent category id'] },
      { k: 'name_bn', l: ['নাম (বাংলা)', 'Name (Bangla)'], req: true },
      { k: 'name_en', l: ['নাম (English)', 'Name (English)'], req: true },
      { k: 'slug', l: ['Slug', 'Slug'] },
      { k: 'icon', l: ['আইকন নাম', 'Icon name'] },
      { k: 'image_url', l: ['ছবি', 'Image'], t: 'image' },
      { k: 'description', l: ['বিবরণ', 'Description'], t: 'textarea' },
      { k: 'sort_order', l: ['ক্রম', 'Sort order'], t: 'number' },
      { k: 'is_active', l: ['সক্রিয়', 'Active'], t: 'bool' },
    ],
    columns: [
      { k: 'name_bn', l: ['নাম', 'Name'], render: (row) => L(row.name_bn || row.name_en, row.name_en || row.name_bn) },
      { k: 'module_key', l: ['মডিউল', 'Module'] },
      { k: 'slug', l: ['Slug', 'Slug'] },
      { k: 'sort_order', l: ['ক্রম', 'Order'] },
      { k: 'is_active', l: ['অবস্থা', 'Status'], render: (row) => (row.is_active ? h('span', { class: 'pill active' }, L('সক্রিয়', 'active')) : h('span', { class: 'pill' }, L('বন্ধ', 'off'))) },
    ],
    defaults: { module_key: 'shopping', is_active: true, sort_order: 0 },
  },
  offers: {
    path: '/admin/offers',
    title: ['কুপন ও অফার', 'Coupons & offers'],
    note: ['কুপন কোড, ছাড়ের ধরন, সর্বনিম্ন অর্ডার ও মেয়াদ নিয়ন্ত্রণ করুন।', 'Manage coupon codes, discount type, minimum order and expiry.'],
    fields: [
      { k: 'code', l: ['কুপন কোড', 'Coupon code'], req: true },
      { k: 'title_bn', l: ['শিরোনাম (বাংলা)', 'Title (Bangla)'], req: true },
      { k: 'title_en', l: ['শিরোনাম (English)', 'Title (English)'], req: true },
      { k: 'description_bn', l: ['বিবরণ (বাংলা)', 'Description (Bangla)'], t: 'textarea' },
      { k: 'description_en', l: ['বিবরণ (English)', 'Description (English)'], t: 'textarea' },
      { k: 'kind', l: ['ধরন', 'Kind'], t: 'select', opts: [['coupon', 'Coupon'], ['special', 'Special offer']] },
      { k: 'discount_type', l: ['ছাড়ের ধরন', 'Discount type'], t: 'select', opts: [['percent', 'Percent'], ['fixed', 'Fixed amount']] },
      { k: 'value', l: ['মান (শতাংশ বা পয়সা)', 'Value (percent or poisha)'], t: 'number', help: ['fixed হলে পয়সায় লিখুন, যেমন ৫০ টাকা = 5000', 'For fixed, enter poisha: ৳50 = 5000'] },
      { k: 'min_order', l: ['সর্বনিম্ন অর্ডার (পয়সা)', 'Minimum order (poisha)'], t: 'number' },
      { k: 'usage_limit', l: ['ব্যবহারের সীমা', 'Usage limit'], t: 'number' },
      { k: 'starts_at', l: ['শুরু', 'Starts'] },
      { k: 'expires_at', l: ['শেষ', 'Expires'] },
      { k: 'is_active', l: ['সক্রিয়', 'Active'], t: 'bool' },
    ],
    columns: [
      { k: 'code', l: ['কোড', 'Code'], render: (row) => h('span', { class: 'mono' }, row.code) },
      { k: 'title_bn', l: ['শিরোনাম', 'Title'], render: (row) => L(row.title_bn, row.title_en) },
      { k: 'discount_type', l: ['ধরন', 'Type'], render: (row) => (row.discount_type === 'percent' ? `${row.value}%` : money(row.value)) },
      { k: 'expires_at', l: ['মেয়াদ', 'Expires'] },
      { k: 'is_active', l: ['অবস্থা', 'Status'], render: (row) => (row.is_active ? h('span', { class: 'pill active' }, L('সক্রিয়', 'active')) : h('span', { class: 'pill' }, L('বন্ধ', 'off'))) },
    ],
    defaults: { kind: 'coupon', discount_type: 'percent', is_active: true, value: 10 },
  },
  'cms-pages': {
    path: '/admin/cms-pages',
    keyColumn: 'slug',
    title: ['পলিসি পেজ', 'CMS pages'],
    note: ['প্রাইভেসি, রিটার্ন, শর্তাবলি — দুই ভাষায় লিখুন।', 'Privacy, returns, terms — write them in both languages.'],
    fields: [
      { k: 'slug', l: ['Slug', 'Slug'], req: true, ph: 'privacy' },
      { k: 'title_bn', l: ['শিরোনাম (বাংলা)', 'Title (Bangla)'], req: true },
      { k: 'title_en', l: ['শিরোনাম (English)', 'Title (English)'], req: true },
      { k: 'body_bn', l: ['বিষয়বস্তু (বাংলা)', 'Body (Bangla)'], t: 'textarea' },
      { k: 'body_en', l: ['বিষয়বস্তু (English)', 'Body (English)'], t: 'textarea' },
      { k: 'is_active', l: ['প্রকাশিত', 'Published'], t: 'bool' },
    ],
    columns: [
      { k: 'slug', l: ['Slug', 'Slug'], render: (row) => h('span', { class: 'mono' }, row.slug) },
      { k: 'title_bn', l: ['শিরোনাম', 'Title'], render: (row) => L(row.title_bn, row.title_en) },
      { k: 'is_active', l: ['অবস্থা', 'Status'], render: (row) => (row.is_active ? h('span', { class: 'pill active' }, L('প্রকাশিত', 'published')) : h('span', { class: 'pill' }, L('খসড়া', 'draft'))) },
    ],
    defaults: { is_active: true },
  },
  campaigns: {
    path: '/admin/campaigns',
    title: ['CPA ক্যাম্পেইন', 'CPA campaigns'],
    note: ['কমিশন শুধু যাচাইকৃত কনভার্সনে যোগ হবে — ক্লিকে স্বয়ংক্রিয় আয় হয় না।', 'Commission is credited only for validated conversions — clicks never earn automatically.'],
    fields: [
      { k: 'title', l: ['ক্যাম্পেইন নাম', 'Campaign title'], req: true },
      { k: 'description', l: ['বিবরণ', 'Description'], t: 'textarea' },
      { k: 'campaign_type', l: ['ধরন', 'Type'], t: 'select', opts: [['lead', 'Lead'], ['sale', 'Sale'], ['install', 'Install'], ['signup', 'Signup']] },
      { k: 'payout_model', l: ['পেআউট মডেল', 'Payout model'], t: 'select', opts: [['cpa', 'CPA'], ['cpl', 'CPL'], ['cps', 'CPS']] },
      { k: 'commission', l: ['কমিশন (পয়সা)', 'Commission (poisha)'], t: 'number' },
      { k: 'budget', l: ['বাজেট (পয়সা)', 'Budget (poisha)'], t: 'number' },
      { k: 'validation_days', l: ['যাচাইয়ের দিন', 'Validation days'], t: 'number' },
      { k: 'countries', l: ['দেশ', 'Countries'], ph: 'BD' },
      { k: 'allowed_traffic', l: ['অনুমোদিত ট্রাফিক', 'Allowed traffic'] },
      { k: 'rules', l: ['নিয়মাবলি', 'Rules'], t: 'textarea' },
      { k: 'status', l: ['অবস্থা', 'Status'], t: 'select', opts: [['draft', 'Draft'], ['active', 'Active'], ['paused', 'Paused'], ['closed', 'Closed']] },
      { k: 'requires_approval', l: ['অনুমোদন প্রয়োজন', 'Requires approval'], t: 'bool' },
      { k: 'starts_at', l: ['শুরু', 'Starts'] },
      { k: 'ends_at', l: ['শেষ', 'Ends'] },
    ],
    columns: [
      { k: 'title', l: ['ক্যাম্পেইন', 'Campaign'] },
      { k: 'payout_model', l: ['মডেল', 'Model'] },
      { k: 'commission', l: ['কমিশন', 'Commission'], render: (row) => money(row.commission) },
      { k: 'validation_days', l: ['যাচাই', 'Validation'], render: (row) => `${row.validation_days || 0}d` },
      { k: 'status', l: ['অবস্থা', 'Status'], render: (row) => pill(row.status) },
    ],
    defaults: { status: 'draft', payout_model: 'cpa', commission: 5000, validation_days: 7, requires_approval: true },
  },
  ads: {
    path: '/admin/ads',
    title: ['বিজ্ঞাপন', 'Advertisements'],
    note: ['বিজ্ঞাপনদাতা, ক্রিয়েটিভ, বাজেট ও সময়সূচি নিয়ন্ত্রণ করুন।', 'Manage advertisers, creatives, budget and schedule.'],
    fields: [
      { k: 'title', l: ['শিরোনাম', 'Title'], req: true },
      { k: 'advertiser_id', l: ['বিজ্ঞাপনদাতা ইউজার আইডি', 'Advertiser user id'] },
      { k: 'creative_url', l: ['ক্রিয়েটিভ', 'Creative'], t: 'image' },
      { k: 'destination_url', l: ['গন্তব্য URL', 'Destination URL'] },
      { k: 'budget', l: ['বাজেট (পয়সা)', 'Budget (poisha)'], t: 'number' },
      { k: 'starts_at', l: ['শুরু', 'Starts'] },
      { k: 'ends_at', l: ['শেষ', 'Ends'] },
      { k: 'status', l: ['অবস্থা', 'Status'], t: 'select', opts: [['draft', 'Draft'], ['pending', 'Pending'], ['active', 'Active'], ['paused', 'Paused'], ['rejected', 'Rejected']] },
    ],
    columns: [
      { k: 'title', l: ['বিজ্ঞাপন', 'Ad'] },
      { k: 'budget', l: ['বাজেট', 'Budget'], render: (row) => money(row.budget) },
      { k: 'ends_at', l: ['শেষ', 'Ends'] },
      { k: 'status', l: ['অবস্থা', 'Status'], render: (row) => pill(row.status) },
    ],
    defaults: { status: 'draft', budget: 0 },
  },
  'payment-methods': {
    path: '/admin/payment-methods',
    keyColumn: 'method_key',
    title: ['পেমেন্ট পদ্ধতি', 'Payment methods'],
    note: ['কোনো গেটওয়ে সত্যিই সংযুক্ত না থাকলে সেটি "সংযুক্ত নয়" হিসেবেই থাকবে।', 'A gateway that is not really connected stays marked as not connected.'],
    fields: [
      { k: 'method_key', l: ['কী', 'Key'], req: true, ph: 'bkash' },
      { k: 'label_bn', l: ['নাম (বাংলা)', 'Label (Bangla)'], req: true },
      { k: 'label_en', l: ['নাম (English)', 'Label (English)'], req: true },
      { k: 'kind', l: ['ধরন', 'Kind'], t: 'select', opts: [['cod', 'Cash on delivery'], ['mobile_banking', 'Mobile banking'], ['card', 'Card'], ['bank', 'Bank transfer']] },
      { k: 'instructions_bn', l: ['নির্দেশনা (বাংলা)', 'Instructions (Bangla)'], t: 'textarea' },
      { k: 'instructions_en', l: ['নির্দেশনা (English)', 'Instructions (English)'], t: 'textarea' },
      { k: 'config', l: ['কনফিগ (JSON)', 'Config (JSON)'], t: 'code' },
      { k: 'sort_order', l: ['ক্রম', 'Sort order'], t: 'number' },
      { k: 'is_active', l: ['চালু', 'Active'], t: 'bool' },
    ],
    columns: [
      { k: 'method_key', l: ['কী', 'Key'], render: (row) => h('span', { class: 'mono' }, row.method_key) },
      { k: 'label_bn', l: ['নাম', 'Label'], render: (row) => L(row.label_bn, row.label_en) },
      { k: 'kind', l: ['ধরন', 'Kind'] },
      { k: 'is_active', l: ['অবস্থা', 'Status'], render: (row) => (row.is_active ? h('span', { class: 'pill active' }, L('চালু', 'active')) : h('span', { class: 'pill' }, L('বন্ধ', 'off'))) },
    ],
    defaults: { is_active: true, sort_order: 0, kind: 'cod' },
  },
};

async function renderResource(key) {
  const spec = RESOURCES[key];
  const data = await api(spec.path);
  const items = data.items || [];
  const keyColumn = spec.keyColumn || 'id';

  const rows = items.map((row) => h('tr', null,
    ...spec.columns.map((column) => h('td', null, column.render ? column.render(row) : (row[column.k] ?? '—'))),
    h('td', null, h('div', { class: 'actions' },
      h('button', { class: 'btn subtle sm', type: 'button', onclick: () => editResource(key, row) }, L('সম্পাদনা', 'Edit')),
      h('button', {
        class: 'btn subtle sm', type: 'button',
        onclick: () => confirmAction(L('মুছে ফেলবেন?', 'Delete this record?'), async () => {
          await api(`${spec.path}/${encodeURIComponent(row[keyColumn])}`, { method: 'DELETE' });
          toast(L('মুছে ফেলা হয়েছে', 'Deleted'));
          renderSection();
        }),
      }, L('মুছুন', 'Delete'))
    ))
  ));

  return [
    card([spec.title, spec.note],
      items.length
        ? table([...spec.columns.map((column) => L(column.l[0], column.l[1])), ''], rows)
        : empty(),
      h('div', { class: 'row', style: 'margin-top:.7rem' },
        h('button', { class: 'btn', type: 'button', onclick: () => editResource(key, null) }, L('নতুন যোগ করুন', 'Add new'))
      )
    ),
  ];
}

function editResource(key, row) {
  const spec = RESOURCES[key];
  const fields = spec.fields.filter((field) => !(row && spec.keyColumn && field.k === spec.keyColumn));
  openModal({
    title: row ? L('সম্পাদনা', 'Edit') : L('নতুন', 'New'),
    wide: spec.fields.length > 8,
    fields,
    values: row || spec.defaults || {},
    onSubmit: async (payload) => {
      if (row) {
        await api(`${spec.path}/${encodeURIComponent(row[spec.keyColumn || 'id'])}`, { method: 'PATCH', body: payload });
      } else {
        await api(spec.path, { method: 'POST', body: payload });
      }
      toast(L('সংরক্ষিত', 'Saved'));
      renderSection();
    },
  });
}

/* ---------------------------------------------------------------- modules */

async function renderModules() {
  const data = await api('/admin/modules');
  const items = data.items || [];
  const rows = items.map((row) => h('tr', null,
    h('td', null, h('div', null, L(row.label_bn, row.label_en)), h('div', { class: 'mono muted small' }, row.module_key)),
    h('td', { class: 'mono small' }, row.route || '—'),
    h('td', null, h('span', { class: `pill ${row.enabled ? 'active' : 'pending'}` }, row.enabled ? L('চালু', 'enabled') : L('বন্ধ', 'disabled'))),
    h('td', null, h('div', { class: 'actions' },
      h('button', {
        class: 'btn subtle sm', type: 'button',
        onclick: async () => {
          try {
            await api(`/admin/modules/${row.module_key}`, { method: 'PATCH', body: { enabled: !row.enabled } });
            await loadOverview();
            renderSection();
          } catch (err) { toast(errorText(err), 'err'); }
        },
      }, row.enabled ? L('বন্ধ করুন', 'Disable') : L('চালু করুন', 'Enable'))
    ))
  ));

  return [
    card([L('মডিউল ম্যানেজার', 'Module manager'), L('Shopping, Service, Buy & Sell, CPA ও ভবিষ্যৎ মডিউল', 'Shopping, Service, Buy & Sell, CPA and future modules')],
      items.length ? table([L('মডিউল', 'Module'), L('রুট', 'Route'), L('অবস্থা', 'Status'), ''], rows) : empty(),
      h('div', { class: 'row', style: 'margin-top:.7rem' },
        h('button', { class: 'btn', type: 'button', onclick: () => newModule() }, L('নতুন মডিউল', 'New module'))
      )
    ),
  ];
}

function newModule() {
  openModal({
    title: L('নতুন মডিউল', 'New module'),
    fields: [
      { k: 'module_key', l: ['মডিউল কী', 'Module key'], req: true, ph: 'jobs' },
      { k: 'label_bn', l: ['নাম (বাংলা)', 'Label (Bangla)'], req: true },
      { k: 'label_en', l: ['নাম (English)', 'Label (English)'], req: true },
      { k: 'route', l: ['রুট', 'Route'], ph: '/m/jobs' },
      { k: 'icon', l: ['আইকন', 'Icon'] },
      { k: 'sort_order', l: ['ক্রম', 'Sort order'], t: 'number' },
      { k: 'config', l: ['কনফিগ (JSON)', 'Config (JSON)'], t: 'code' },
      { k: 'enabled', l: ['এখনই চালু', 'Enable now'], t: 'bool' },
    ],
    values: { sort_order: 50, config: {}, enabled: false },
    onSubmit: async (payload) => {
      await api('/admin/modules', { method: 'POST', body: payload });
      await loadOverview();
      toast(L('মডিউল যোগ হয়েছে', 'Module added'));
      renderSection();
    },
  });
}

/* ------------------------------------------------------------------ users */

async function renderUsers() {
  const query = state.userQuery || '';
  const status = state.userStatus || '';
  const page = state.userPage || 1;
  const search = h('input', { type: 'text', placeholder: L('ফোন, নাম, ইমেইল, কোড', 'Phone, name, email, code'), value: query, style: 'max-width:280px' });
  const statusSelect = h('select', { style: 'width:auto' },
    h('option', { value: '' }, L('সব অবস্থা', 'All statuses')),
    h('option', { value: 'active' }, L('সক্রিয়', 'Active')),
    h('option', { value: 'suspended' }, L('স্থগিত', 'Suspended')),
    h('option', { value: 'pending' }, L('অপেক্ষমাণ', 'Pending'))
  );
  statusSelect.value = status;
  const apply = () => {
    state.userQuery = search.value.trim();
    state.userStatus = statusSelect.value;
    state.userPage = 1;
    renderSection();
  };
  search.addEventListener('keydown', (event) => { if (event.key === 'Enter') apply(); });
  statusSelect.addEventListener('change', apply);

  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (status) params.set('status', status);
  params.set('page', String(page));
  params.set('limit', '20');
  const data = await api(`/admin/users?${params.toString()}`);
  const items = data.items || [];

  const rows = items.map((row) => h('tr', null,
    h('td', null, h('div', null, row.full_name || L('নাম নেই', 'No name')), h('div', { class: 'mono muted small' }, row.user_code || '')),
    h('td', { class: 'mono small' }, row.phone),
    h('td', null, (row.roles || []).length ? h('div', { class: 'chips' }, ...row.roles.map((role) => h('span', { class: 'pill info' }, role))) : '—'),
    h('td', null, row.is_admin ? h('span', { class: 'pill active' }, row.admin_role || 'admin') : '—'),
    h('td', null, pill(row.status)),
    h('td', { class: 'small' }, row.last_login_at ? fmtDate(row.last_login_at) : L('কখনো নয়', 'never')),
    h('td', null, h('div', { class: 'actions' },
      h('button', { class: 'btn subtle sm', type: 'button', onclick: () => editUser(row) }, L('ব্যবস্থাপনা', 'Manage')),
      h('button', { class: 'btn subtle sm', type: 'button', onclick: () => manageRoles(row) }, L('রোল', 'Roles'))
    ))
  ));

  const pager = h('div', { class: 'row', style: 'margin-top:.7rem' },
    h('button', {
      class: 'btn ghost sm', type: 'button', disabled: page <= 1,
      onclick: () => { state.userPage = page - 1; renderSection(); },
    }, L('পূর্ববর্তী', 'Previous')),
    h('span', { class: 'muted small' }, `${L('পৃষ্ঠা', 'Page')} ${data.page || page} / ${data.pages || 1} · ${data.total ?? items.length}`),
    h('button', {
      class: 'btn ghost sm', type: 'button', disabled: page >= (data.pages || 1),
      onclick: () => { state.userPage = page + 1; renderSection(); },
    }, L('পরবর্তী', 'Next'))
  );

  return [
    card([L('ইউজার ও রোল', 'Users & roles')],
      h('div', { class: 'row', style: 'margin-bottom:.7rem' }, search,
        h('button', { class: 'btn sm', type: 'button', onclick: apply }, L('খুঁজুন', 'Search')), statusSelect),
      items.length ? table([L('ইউজার', 'User'), L('মোবাইল', 'Mobile'), L('রোল', 'Roles'), L('অ্যাডমিন', 'Admin'), L('অবস্থা', 'Status'), L('সর্বশেষ লগইন', 'Last login'), ''], rows) : empty(),
      pager
    ),
  ];
}

function editUser(row) {
  openModal({
    title: L('ইউজার ব্যবস্থাপনা', 'Manage user'),
    fields: [
      { k: 'full_name', l: ['পুরো নাম', 'Full name'] },
      { k: 'email', l: ['ইমেইল', 'Email'] },
      { k: 'status', l: ['অবস্থা', 'Status'], t: 'select', opts: [['active', 'Active'], ['suspended', 'Suspended'], ['pending', 'Pending']] },
      { k: 'is_admin', l: ['অ্যাডমিন', 'Admin'], t: 'bool' },
      { k: 'admin_role', l: ['অ্যাডমিন রোল', 'Admin role'], t: 'select', opts: [['owner', 'Owner'], ['admin', 'Admin'], ['moderator', 'Moderator'], ['support', 'Support'], ['finance', 'Finance']] },
      { k: 'new_password', l: ['নতুন পাসওয়ার্ড (ঐচ্ছিক)', 'New password (optional)'], t: 'password', help: ['সেট করলে ইউজারকে পরবর্তী লগইনে পাসওয়ার্ড বদলাতে হবে।', 'The user must change it on next sign-in.'] },
    ],
    values: { full_name: row.full_name || '', email: row.email || '', status: row.status, is_admin: row.is_admin, admin_role: row.admin_role || 'admin' },
    onSubmit: async (payload) => {
      const body = { full_name: payload.full_name, email: payload.email, status: payload.status, is_admin: Boolean(payload.is_admin) };
      if (payload.is_admin) body.admin_role = payload.admin_role || 'admin';
      if (payload.new_password) body.new_password = payload.new_password;
      await api(`/admin/users/${row.id}`, { method: 'PATCH', body });
      toast(L('সংরক্ষিত', 'Saved'));
      renderSection();
    },
  });
}

function manageRoles(row) {
  const current = row.roles || [];
  const all = ['buyer', 'seller', 'service_provider', 'promoter', 'advertiser', 'lister'];
  const box = h('div', { class: 'stack' },
    ...all.map((role) => {
      const granted = current.includes(role);
      return h('div', { class: 'row' },
        h('span', { class: 'mono grow' }, role),
        h('span', { class: `pill ${granted ? 'active' : ''}` }, granted ? L('আছে', 'granted') : L('নেই', 'none')),
        h('button', {
          class: 'btn subtle sm', type: 'button',
          onclick: async () => {
            try {
              if (granted) await api(`/admin/users/${row.id}/roles/${role}`, { method: 'DELETE' });
              else await api(`/admin/users/${row.id}/roles`, { method: 'POST', body: { role_key: role } });
              toast(L('রোল হালনাগাদ', 'Roles updated'));
              renderSection();
            } catch (err) { toast(errorText(err), 'err'); }
          },
        }, granted ? L('বাতিল', 'Revoke') : L('দিন', 'Grant'))
      );
    })
  );
  openModal({
    title: `${L('রোল', 'Roles')} — ${row.phone}`,
    fields: [],
    extra: box,
    submitLabel: L('বন্ধ করুন', 'Close'),
    onSubmit: async () => {},
  });
}

/* ----------------------------------------------------------- applications */

async function renderApplications() {
  const status = state.appStatus || 'pending';
  const chips = ['pending', 'approved', 'rejected'].map((value) => h('button', {
    class: 'chip', type: 'button', 'aria-pressed': status === value ? 'true' : 'false',
    onclick: () => { state.appStatus = value; renderSection(); },
  }, value));
  const data = await api(`/admin/applications?status=${status}`);
  const items = data.items || [];

  const rows = items.map((row) => h('tr', null,
    h('td', null, h('div', null, row.full_name || L('নাম নেই', 'No name')), h('div', { class: 'mono muted small' }, row.phone)),
    h('td', null, h('span', { class: 'pill info' }, row.role_key)),
    h('td', { class: 'small' }, h('div', { class: 'mono' }, JSON.stringify(row.data || {}).slice(0, 220))),
    h('td', null, pill(row.status)),
    h('td', { class: 'small nowrap' }, fmtDate(row.created_at)),
    h('td', null, row.status === 'pending'
      ? h('div', { class: 'actions' },
        h('button', {
          class: 'btn ok sm', type: 'button',
          onclick: () => confirmAction(L('আবেদন অনুমোদন করবেন?', 'Approve this application?'), async () => {
            await api(`/admin/applications/${row.id}/approve`, { method: 'POST', body: {} });
            toast(L('অনুমোদিত', 'Approved'));
            renderSection();
          }),
        }, L('অনুমোদন', 'Approve')),
        h('button', {
          class: 'btn danger sm', type: 'button',
          onclick: () => openModal({
            title: L('প্রত্যাখ্যানের কারণ', 'Rejection reason'),
            fields: [{ k: 'reason', l: ['কারণ', 'Reason'], t: 'textarea' }],
            onSubmit: async (payload) => {
              await api(`/admin/applications/${row.id}/reject`, { method: 'POST', body: { reason: payload.reason } });
              toast(L('প্রত্যাখ্যাত', 'Rejected'));
              renderSection();
            },
          }),
        }, L('প্রত্যাখ্যান', 'Reject'))
      )
      : h('span', { class: 'muted small' }, row.rejection_reason || '—'))
  ));

  return [
    card([L('আবেদন অনুমোদন', 'Role applications'), L('Seller, Provider, Promoter, Advertiser', 'Seller, Provider, Promoter, Advertiser')],
      h('div', { class: 'chips', style: 'margin-bottom:.7rem' }, ...chips),
      items.length ? table([L('আবেদনকারী', 'Applicant'), L('রোল', 'Role'), L('তথ্য', 'Details'), L('অবস্থা', 'Status'), L('তারিখ', 'Date'), ''], rows) : empty(L('এই অবস্থায় কোনো আবেদন নেই।', 'No applications in this state.'))
    ),
  ];
}

/* --------------------------------------------------------------- listings */

async function renderListings() {
  const status = state.listingStatus || 'pending';
  const chips = ['pending', 'active', 'rejected', 'sold'].map((value) => h('button', {
    class: 'chip', type: 'button', 'aria-pressed': status === value ? 'true' : 'false',
    onclick: () => { state.listingStatus = value; renderSection(); },
  }, value));
  const data = await api(`/admin/listings?status=${status}`);
  const items = data.items || [];

  const rows = items.map((row) => h('tr', null,
    h('td', null, row.images?.[0] ? h('img', { class: 'thumb', src: row.images[0], alt: '' }) : h('div', { class: 'thumb' })),
    h('td', null, h('div', null, row.title), h('div', { class: 'muted small' }, `${row.condition || ''} · ${row.location || ''}`)),
    h('td', null, money(row.price)),
    h('td', { class: 'mono small' }, row.phone || '—'),
    h('td', null, pill(row.status)),
    h('td', null, row.status === 'pending'
      ? h('div', { class: 'actions' },
        h('button', {
          class: 'btn ok sm', type: 'button',
          onclick: async () => {
            try {
              await api(`/admin/listings/${row.id}/approve`, { method: 'POST', body: {} });
              toast(L('প্রকাশিত', 'Published'));
              renderSection();
            } catch (err) { toast(errorText(err), 'err'); }
          },
        }, L('অনুমোদন', 'Approve')),
        h('button', {
          class: 'btn danger sm', type: 'button',
          onclick: () => openModal({
            title: L('প্রত্যাখ্যানের কারণ', 'Rejection reason'),
            fields: [{ k: 'reason', l: ['কারণ', 'Reason'], t: 'textarea' }],
            onSubmit: async (payload) => {
              await api(`/admin/listings/${row.id}/reject`, { method: 'POST', body: { reason: payload.reason } });
              toast(L('প্রত্যাখ্যাত', 'Rejected'));
              renderSection();
            },
          }),
        }, L('প্রত্যাখ্যান', 'Reject'))
      )
      : h('span', { class: 'muted small' }, row.rejection_reason || '—'))
  ));

  return [
    card([L('বাই ও সেল মডারেশন', 'Buy & Sell moderation')],
      h('div', { class: 'chips', style: 'margin-bottom:.7rem' }, ...chips),
      items.length ? table([L('ছবি', 'Image'), L('লিস্টিং', 'Listing'), L('দাম', 'Price'), L('ফোন', 'Phone'), L('অবস্থা', 'Status'), ''], rows) : empty()
    ),
  ];
}

/* ----------------------------------------------------------------- orders */

async function renderOrders() {
  const status = state.orderStatus || '';
  const filter = h('select', { style: 'width:auto' },
    h('option', { value: '' }, L('সব অর্ডার', 'All orders')),
    ...['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'refunded', 'returned']
      .map((value) => h('option', { value }, value))
  );
  filter.value = status;
  filter.addEventListener('change', () => { state.orderStatus = filter.value; renderSection(); });

  const data = await api(`/admin/orders?limit=30${status ? `&status=${status}` : ''}`);
  const items = data.items || [];

  const rows = items.map((row) => {
    const select = h('select', { style: 'width:auto' },
      ...['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'refunded', 'returned']
        .map((value) => h('option', { value }, value))
    );
    select.value = row.status;
    select.addEventListener('change', async () => {
      try {
        await api(`/admin/orders/${row.id}/status`, { method: 'POST', body: { status: select.value } });
        toast(L('অর্ডার হালনাগাদ', 'Order updated'));
        renderSection();
      } catch (err) { toast(errorText(err), 'err'); }
    });
    return h('tr', null,
      h('td', { class: 'mono small' }, row.order_number),
      h('td', { class: 'mono small' }, row.buyer_phone),
      h('td', null, (row.items || []).map((item) => h('div', { class: 'small' }, `${item.title || item.product_title || '—'} × ${item.qty}`))),
      h('td', { class: 'nowrap' }, money(row.total)),
      h('td', { class: 'small nowrap' }, fmtDate(row.created_at)),
      h('td', null, select)
    );
  });

  return [
    card([L('অর্ডার', 'Orders')],
      h('div', { class: 'row', style: 'margin-bottom:.7rem' }, filter,
        h('span', { class: 'muted small' }, `${data.total ?? items.length} ${L('অর্ডার', 'orders')}`)),
      items.length ? table([L('অর্ডার নম্বর', 'Order'), L('ক্রেতা', 'Buyer'), L('আইটেম', 'Items'), L('মোট', 'Total'), L('তারিখ', 'Date'), L('অবস্থা', 'Status')], rows) : empty()
    ),
  ];
}

/* ---------------------------------------------------------------- finance */

async function renderFinance() {
  const data = await api('/admin/finance');
  const totals = data.totals || {};
  const withdrawals = data.withdrawals || [];
  const ledger = data.ledger || [];

  const rows = withdrawals.map((row) => h('tr', null,
    h('td', { class: 'mono small' }, row.phone),
    h('td', null, money(row.amount)),
    h('td', null, row.method || '—'),
    h('td', null, pill(row.status)),
    h('td', { class: 'small nowrap' }, fmtDate(row.created_at)),
    h('td', null, row.status === 'pending'
      ? h('div', { class: 'actions' },
        h('button', {
          class: 'btn ok sm', type: 'button',
          onclick: async () => {
            try {
              await api(`/admin/withdrawals/${row.id}/approve`, { method: 'POST', body: {} });
              toast(L('অনুমোদিত', 'Approved'));
              renderSection();
            } catch (err) { toast(errorText(err), 'err'); }
          },
        }, L('অনুমোদন', 'Approve')),
        h('button', {
          class: 'btn sm', type: 'button',
          onclick: () => openModal({
            title: L('পেমেন্ট সম্পন্ন চিহ্নিত করুন', 'Mark as paid'),
            fields: [
              { k: 'reference', l: ['রেফারেন্স / TrxID', 'Reference / TrxID'] },
              { k: 'note', l: ['নোট', 'Note'], t: 'textarea' },
            ],
            onSubmit: async (payload) => {
              await api(`/admin/withdrawals/${row.id}/paid`, { method: 'POST', body: payload });
              toast(L('পেমেন্ট রেকর্ড হয়েছে', 'Payment recorded'));
              renderSection();
            },
          }),
        }, L('পরিশোধিত', 'Paid')),
        h('button', {
          class: 'btn danger sm', type: 'button',
          onclick: () => openModal({
            title: L('উইথড্র প্রত্যাখ্যান', 'Reject withdrawal'),
            fields: [{ k: 'note', l: ['কারণ', 'Reason'], t: 'textarea' }],
            onSubmit: async (payload) => {
              await api(`/admin/withdrawals/${row.id}/reject`, { method: 'POST', body: payload });
              toast(L('প্রত্যাখ্যাত', 'Rejected'));
              renderSection();
            },
          }),
        }, L('প্রত্যাখ্যান', 'Reject'))
      )
      : h('span', { class: 'muted small' }, row.reference || row.note || '—'))
  ));

  const ledgerRows = ledger.slice(0, 60).map((row) => h('tr', null,
    h('td', { class: 'small nowrap' }, fmtDate(row.created_at)),
    h('td', { class: 'mono small' }, row.phone),
    h('td', null, h('span', { class: 'pill info' }, row.entry_type)),
    h('td', null, h('span', { class: `pill ${row.bucket === 'available' ? 'active' : row.bucket === 'pending' ? 'pending' : 'rejected'}` }, row.bucket)),
    h('td', { class: 'right nowrap' }, money(row.amount))
  ));

  return [
    h('div', { class: 'grid cols-3' },
      stat(L('অপেক্ষমাণ উইথড্র', 'Pending withdrawals'), money(totals.pending)),
      stat(L('পরিশোধিত উইথড্র', 'Paid withdrawals'), money(totals.paid)),
      stat(L('যাচাইকৃত কমিশন', 'Validated commission'), money(totals.commissions)),
      stat(L('অপেক্ষমাণ কমিশন', 'Pending commission'), money(totals.pending_commissions)),
      stat(L('মোট বিক্রয়', 'Gross sales'), money(totals.gross_sales)),
      stat(L('প্ল্যাটফর্ম কমিশন', 'Platform commission'), money(totals.platform_commission))
    ),
    card([L('উইথড্র অনুরোধ', 'Withdrawal requests'), L('অনুমোদন → পরিশোধ → রেফারেন্স', 'Approve → pay → reference')],
      withdrawals.length ? table([L('ইউজার', 'User'), L('পরিমাণ', 'Amount'), L('পদ্ধতি', 'Method'), L('অবস্থা', 'Status'), L('তারিখ', 'Date'), ''], rows) : empty()
    ),
    card([L('ওয়ালেট লেজার', 'Wallet ledger'), L('সর্বশেষ ৬০টি এন্ট্রি', 'Latest 60 entries')],
      ledgerRows.length ? table([L('সময়', 'Time'), L('ইউজার', 'User'), L('ধরন', 'Type'), L('বাকেট', 'Bucket'), L('পরিমাণ', 'Amount')], ledgerRows) : empty()
    ),
  ];
}

/* --------------------------------------------------------------- CPA review */

async function renderCpaReview() {
  const data = await api('/admin/cpa/leads');
  const items = data.items || [];
  const clicks = data.clicks || [];

  const rows = items.map((row) => h('tr', null,
    h('td', { class: 'small nowrap' }, fmtDate(row.created_at)),
    h('td', null, row.campaign_title),
    h('td', { class: 'mono small' }, row.promoter_phone),
    h('td', { class: 'mono small' }, row.sub_id || '—'),
    h('td', null, money(row.commission)),
    h('td', null, pill(row.status)),
    h('td', null, row.status === 'pending'
      ? h('div', { class: 'actions' },
        h('button', {
          class: 'btn ok sm', type: 'button',
          onclick: async () => {
            try {
              await api(`/admin/cpa/leads/${row.id}/review`, { method: 'POST', body: { status: 'approved' } });
              toast(L('অনুমোদিত', 'Approved'));
              renderSection();
            } catch (err) { toast(errorText(err), 'err'); }
          },
        }, L('বৈধ', 'Approve')),
        h('button', {
          class: 'btn danger sm', type: 'button',
          onclick: () => openModal({
            title: L('কনভার্সন প্রত্যাখ্যান', 'Reject conversion'),
            fields: [{ k: 'reason', l: ['কারণ', 'Reason'], t: 'textarea', req: true }],
            onSubmit: async (payload) => {
              await api(`/admin/cpa/leads/${row.id}/review`, { method: 'POST', body: { status: 'rejected', reason: payload.reason } });
              toast(L('প্রত্যাখ্যাত', 'Rejected'));
              renderSection();
            },
          }),
        }, L('বাতিল', 'Reject'))
      )
      : h('span', { class: 'muted small' }, row.rejection_reason || '—'))
  ));

  const clickRows = clicks.map((row) => h('tr', null,
    h('td', { class: 'mono small' }, row.campaign_id),
    h('td', null, row.clicks),
    h('td', null, row.suspicious || 0)
  ));

  return [
    card([L('কনভার্সন যাচাই', 'Conversion review'), L('শুধু অনুমোদিত কনভার্সনে কমিশন যোগ হয়', 'Only approved conversions credit commission')],
      items.length ? table([L('সময়', 'Time'), L('ক্যাম্পেইন', 'Campaign'), L('প্রমোটার', 'Promoter'), L('Sub-ID', 'Sub-ID'), L('কমিশন', 'Commission'), L('অবস্থা', 'Status'), ''], rows) : empty()
    ),
    card([L('ক্লিক সারসংক্ষেপ', 'Click summary')],
      clickRows.length ? table([L('ক্যাম্পেইন আইডি', 'Campaign id'), L('ক্লিক', 'Clicks'), L('সন্দেহজনক', 'Suspicious')], clickRows) : empty()
    ),
  ];
}

/* ---------------------------------------------------------------- support */

async function renderSupport() {
  const data = await api('/admin/support');
  const items = data.items || [];
  const selected = state.selectedTicket ? await api(`/admin/support/${state.selectedTicket}`) : null;

  const list = h('div', { class: 'stack' },
    ...(items.length ? items.map((row) => h('button', {
      class: 'list-item', type: 'button', 'aria-current': state.selectedTicket === row.id ? 'true' : null,
      onclick: () => { state.selectedTicket = row.id; renderSection(); },
    },
      h('div', { class: 'grow' },
        h('div', null, row.subject),
        h('div', { class: 'muted small' }, `${row.phone} · ${fmtDate(row.created_at)}`)
      ),
      pill(row.status)
    )) : [empty()])
  );

  const detail = selected
    ? h('div', { class: 'stack' },
      h('div', { class: 'row' },
        h('div', null, h('strong', null, selected.ticket.subject), h('div', { class: 'muted small' }, selected.ticket.phone || '')),
        h('span', { class: 'spacer' }),
        (() => {
          const select = h('select', { style: 'width:auto' },
            ...['open', 'in_progress', 'resolved', 'closed'].map((value) => h('option', { value }, value))
          );
          select.value = selected.ticket.status;
          select.addEventListener('change', async () => {
            try {
              await api(`/admin/support/${selected.ticket.id}/status`, { method: 'POST', body: { status: select.value } });
              toast(L('অবস্থা হালনাগাদ', 'Status updated'));
              renderSection();
            } catch (err) { toast(errorText(err), 'err'); }
          });
          return select;
        })()
      ),
      h('div', { class: 'thread' },
        ...(selected.messages || []).map((message) => h('div', { class: `bubble ${message.is_staff ? 'staff' : ''}` },
          h('div', { class: 'meta' }, `${message.is_staff ? L('স্টাফ', 'Staff') : L('ইউজার', 'User')} · ${fmtDate(message.created_at)}`),
          h('div', null, message.body)
        ))
      ),
      (() => {
        const area = h('textarea', { rows: 3, placeholder: L('উত্তর লিখুন…', 'Write a reply…') });
        return h('div', { class: 'stack' }, area, h('div', { class: 'row' },
          h('button', {
            class: 'btn', type: 'button',
            onclick: async () => {
              if (!area.value.trim()) return toast(L('উত্তর লিখুন', 'Write a reply'), 'err');
              try {
                await api(`/admin/support/${selected.ticket.id}/reply`, { method: 'POST', body: { body: area.value.trim() } });
                toast(L('উত্তর পাঠানো হয়েছে', 'Reply sent'));
                area.value = '';
                renderSection();
              } catch (err) { toast(errorText(err), 'err'); }
            },
          }, L('উত্তর পাঠান', 'Send reply'))
        ));
      })()
    )
    : h('div', { class: 'empty' }, L('বাম দিক থেকে একটি টিকিট বেছে নিন।', 'Pick a ticket on the left.'));

  return [
    card([L('সাপোর্ট টিকিট', 'Support tickets')],
      h('div', { class: 'split' }, list, detail)
    ),
  ];
}

/* ---------------------------------------------------------------- reports */

async function renderReports() {
  const data = await api('/admin/reports');
  const items = data.items || [];
  const rows = items.map((row) => h('tr', null,
    h('td', { class: 'small nowrap' }, fmtDate(row.created_at)),
    h('td', null, row.target_type),
    h('td', { class: 'mono small' }, row.target_id),
    h('td', null, row.reason),
    h('td', { class: 'mono small' }, row.reporter_phone),
    h('td', null, pill(row.status)),
    h('td', null, row.status === 'open'
      ? h('button', {
        class: 'btn ok sm', type: 'button',
        onclick: async () => {
          try {
            await api(`/admin/reports/${row.id}/resolve`, { method: 'POST', body: {} });
            toast(L('সমাধান হয়েছে', 'Resolved'));
            renderSection();
          } catch (err) { toast(errorText(err), 'err'); }
        },
      }, L('সমাধান', 'Resolve'))
      : '—')
  ));
  return [card([L('রিপোর্ট ও অভিযোগ', 'Reports')], items.length ? table([L('সময়', 'Time'), L('ধরন', 'Target'), L('আইডি', 'ID'), L('কারণ', 'Reason'), L('রিপোর্টার', 'Reporter'), L('অবস্থা', 'Status'), ''], rows) : empty())];
}

/* ---------------------------------------------------------------- forms */

async function renderForms() {
  const data = await api('/admin/forms');
  const forms = data.items || [];
  const selected = forms.find((form) => form.id === state.selectedForm) || forms[0] || null;

  const list = h('div', { class: 'stack' },
    ...(forms.length ? forms.map((form) => h('button', {
      class: 'list-item', type: 'button', 'aria-current': selected && selected.id === form.id ? 'true' : null,
      onclick: () => { state.selectedForm = form.id; renderSection(); },
    },
      h('div', { class: 'grow' },
        h('div', null, L(form.title_bn, form.title_en)),
        h('div', { class: 'muted small' }, `${form.form_key} · ${form.fields.length} ${L('ফিল্ড', 'fields')}`)
      ),
      form.is_active ? h('span', { class: 'pill active' }, L('চালু', 'on')) : h('span', { class: 'pill' }, L('বন্ধ', 'off'))
    )) : [empty(L('কোনো ফর্ম নেই।', 'No forms yet.'))])
  );

  const detail = selected ? formDetail(selected) : h('div', { class: 'empty' }, L('একটি ফর্ম বেছে নিন।', 'Select a form.'));

  return [
    card([L('ডাইনামিক ফর্ম বিল্ডার', 'Dynamic form builder'), L('পুরোনো সাবমিশন নষ্ট হয় না', 'Existing submissions are preserved')],
      h('p', { class: 'muted small' },
        L('ফিল্ড যোগ/বদল করলে ফর্মের ভার্সন বাড়ে এবং আগের জমা দেওয়া তথ্য অপরিবর্তিত থাকে।',
          'Adding or editing fields bumps the form version and never destroys previously submitted data.')),
      h('div', { class: 'split' }, list, detail),
      h('div', { class: 'row', style: 'margin-top:.7rem' },
        h('button', { class: 'btn', type: 'button', onclick: newForm }, L('নতুন ফর্ম', 'New form')))
    ),
  ];
}

function formDetail(form) {
  const fieldRows = (form.fields || []).map((field) => h('tr', null,
    h('td', { class: 'mono small' }, field.field_key),
    h('td', null, L(field.label_bn, field.label_en)),
    h('td', null, field.type),
    h('td', null, field.is_required ? L('আবশ্যক', 'required') : L('ঐচ্ছিক', 'optional')),
    h('td', null, field.visibility || 'always'),
    h('td', null, field.step || 1),
    h('td', null, h('div', { class: 'actions' },
      h('button', { class: 'btn subtle sm', type: 'button', onclick: () => editField(form, field) }, L('সম্পাদনা', 'Edit')),
      h('button', {
        class: 'btn subtle sm', type: 'button',
        onclick: () => confirmAction(L('ফিল্ড মুছে ফেলবেন? পুরোনো তথ্য সংরক্ষিত থাকবে।', 'Delete this field? Existing data stays intact.'), async () => {
          await api(`/admin/form-fields/${field.id}`, { method: 'DELETE' });
          toast(L('মুছে ফেলা হয়েছে', 'Deleted'));
          renderSection();
        }),
      }, L('মুছুন', 'Delete'))
    ))
  ));

  const metaBtn = h('button', {
    class: 'btn ghost sm', type: 'button',
    onclick: () => openModal({
      title: L('ফর্ম সেটিংস', 'Form settings'),
      fields: [
        { k: 'title_bn', l: ['শিরোনাম (বাংলা)', 'Title (Bangla)'], req: true },
        { k: 'title_en', l: ['শিরোনাম (English)', 'Title (English)'], req: true },
        { k: 'description_bn', l: ['বিবরণ (বাংলা)', 'Description (Bangla)'], t: 'textarea' },
        { k: 'description_en', l: ['বিবরণ (English)', 'Description (English)'], t: 'textarea' },
        { k: 'is_active', l: ['চালু', 'Active'], t: 'bool' },
        { k: 'publish', l: ['ভার্সন প্রকাশ করুন', 'Publish new version'], t: 'bool' },
      ],
      values: form,
      onSubmit: async (payload) => {
        await api(`/admin/forms/${form.id}`, { method: 'PATCH', body: payload });
        toast(L('সংরক্ষিত', 'Saved'));
        renderSection();
      },
    }),
  }, L('ফর্ম সেটিংস', 'Form settings'));

  const submissionsBtn = h('button', {
    class: 'btn ghost sm', type: 'button',
    onclick: async () => {
      try {
        const data = await api(`/admin/forms/${form.id}/submissions?limit=50`);
        const rows = (data.items || []).map((row) => h('tr', null,
          h('td', { class: 'mono small' }, row.phone),
          h('td', null, row.full_name || '—'),
          h('td', null, pill(row.status || 'saved')),
          h('td', { class: 'small nowrap' }, fmtDate(row.created_at)),
          h('td', { class: 'mono small' }, JSON.stringify(row.data || {}).slice(0, 240))
        ));
        openModal({
          title: `${L('সাবমিশন', 'Submissions')} — ${L(form.title_bn, form.title_en)}`,
          fields: [],
          wide: true,
          extra: rows.length
            ? table([L('মোবাইল', 'Phone'), L('নাম', 'Name'), L('অবস্থা', 'Status'), L('সময়', 'Time'), L('তথ্য', 'Data')], rows)
            : empty(),
          submitLabel: L('বন্ধ করুন', 'Close'),
          onSubmit: async () => {},
        });
      } catch (err) { toast(errorText(err), 'err'); }
    },
  }, L('সাবমিশন দেখুন', 'View submissions'));

  return h('div', { class: 'stack' },
    h('div', { class: 'row' },
      h('div', null, h('strong', null, L(form.title_bn, form.title_en)),
        h('div', { class: 'muted small' }, `${form.form_key} · v${form.version} · ${form.submissions ?? 0} ${L('সাবমিশন', 'submissions')}`)),
      h('span', { class: 'spacer' }),
      metaBtn, submissionsBtn
    ),
    (form.fields || []).length
      ? table([L('কী', 'Key'), L('লেবেল', 'Label'), L('ধরন', 'Type'), L('আবশ্যক', 'Required'), L('দৃশ্যমানতা', 'Visibility'), L('ধাপ', 'Step'), ''], fieldRows)
      : empty(L('এই ফর্মে এখনো ফিল্ড নেই।', 'This form has no fields yet.')),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', onclick: () => editField(form, null) }, L('ফিল্ড যোগ করুন', 'Add field')))
  );
}

function newForm() {
  openModal({
    title: L('নতুন ফর্ম', 'New form'),
    fields: [
      { k: 'form_key', l: ['ফর্ম কী', 'Form key'], req: true, ph: 'seller_application' },
      { k: 'module_key', l: ['মডিউল', 'Module'], t: 'select', opts: [['shopping', 'Shopping'], ['service', 'Service'], ['buy_sell', 'Buy & Sell'], ['cpa', 'CPA'], ['others', 'Others']] },
      { k: 'stage', l: ['ধাপ', 'Stage'], t: 'select', opts: [['first_use', 'First use'], ['application', 'Application'], ['checkout', 'Checkout'], ['profile', 'Profile']] },
      { k: 'role_key', l: ['রোল কী', 'Role key'], t: 'select', opts: [['buyer', 'Buyer'], ['seller', 'Seller'], ['service_provider', 'Service provider'], ['promoter', 'Promoter'], ['advertiser', 'Advertiser'], ['lister', 'Lister']] },
      { k: 'title_bn', l: ['শিরোনাম (বাংলা)', 'Title (Bangla)'], req: true },
      { k: 'title_en', l: ['শিরোনাম (English)', 'Title (English)'], req: true },
      { k: 'description_bn', l: ['বিবরণ (বাংলা)', 'Description (Bangla)'], t: 'textarea' },
      { k: 'description_en', l: ['বিবরণ (English)', 'Description (English)'], t: 'textarea' },
    ],
    values: { module_key: 'shopping', stage: 'first_use', role_key: 'buyer' },
    onSubmit: async (payload) => {
      const res = await api('/admin/forms', { method: 'POST', body: payload });
      state.selectedForm = res.form?.id || null;
      toast(L('ফর্ম তৈরি হয়েছে', 'Form created'));
      renderSection();
    },
  });
}

const FIELD_TYPES = ['text', 'number', 'email', 'phone', 'date', 'dropdown', 'multiselect', 'radio', 'checkbox', 'image', 'file', 'url', 'address', 'textarea'];

function editField(form, field) {
  openModal({
    title: field ? L('ফিল্ড সম্পাদনা', 'Edit field') : L('নতুন ফিল্ড', 'New field'),
    wide: true,
    fields: [
      { k: 'field_key', l: ['ফিল্ড কী', 'Field key'], req: !field, ph: 'shop_name' },
      { k: 'type', l: ['ধরন', 'Type'], t: 'select', opts: FIELD_TYPES.map((value) => [value, value]) },
      { k: 'label_bn', l: ['বাংলা নাম', 'Bangla label'], req: true },
      { k: 'label_en', l: ['English নাম', 'English label'], req: true },
      { k: 'placeholder_bn', l: ['প্লেসহোল্ডার (বাংলা)', 'Placeholder (Bangla)'] },
      { k: 'placeholder_en', l: ['প্লেসহোল্ডার (English)', 'Placeholder (English)'] },
      { k: 'help_bn', l: ['সহায়ক লেখা (বাংলা)', 'Help text (Bangla)'] },
      { k: 'help_en', l: ['সহায়ক লেখা (English)', 'Help text (English)'] },
      { k: 'options', l: ['অপশন (এক লাইনে একটি)', 'Options (one per line)'], t: 'textarea', help: ['dropdown/radio/multiselect এর জন্য', 'for dropdown/radio/multiselect'] },
      { k: 'validation', l: ['ভ্যালিডেশন (JSON)', 'Validation (JSON)'], t: 'code' },
      { k: 'conditional', l: ['কন্ডিশনাল লজিক (JSON)', 'Conditional logic (JSON)'], t: 'code', help: ['যেমন {"field":"role","equals":"seller"}', 'e.g. {"field":"role","equals":"seller"}'] },
      { k: 'visibility', l: ['দৃশ্যমানতা', 'Visibility'], t: 'select', opts: [['always', 'Always'], ['first_time', 'First time'], ['returning', 'Returning']] },
      { k: 'step', l: ['ধাপ', 'Step'], t: 'number' },
      { k: 'sort_order', l: ['ক্রম', 'Sort order'], t: 'number' },
      { k: 'is_required', l: ['আবশ্যক', 'Required'], t: 'bool' },
      { k: 'is_active', l: ['সক্রিয়', 'Active'], t: 'bool' },
    ],
    values: field
      ? { ...field, options: (field.options || []).map((opt) => (typeof opt === 'string' ? opt : opt.value || opt.label || '')).join('\n') }
      : { type: 'text', visibility: 'always', step: 1, is_active: true, is_required: false, validation: {}, conditional: {} },
    onSubmit: async (payload) => {
      const body = { ...payload };
      body.options = String(payload.options || '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [value, label] = line.split('|').map((part) => part.trim());
          return label ? { value, label_en: label, label_bn: label } : { value, label_en: value, label_bn: value };
        });
      if (field) {
        delete body.field_key;
        await api(`/admin/form-fields/${field.id}`, { method: 'PATCH', body });
      } else {
        await api(`/admin/forms/${form.id}/fields`, { method: 'POST', body });
      }
      toast(L('সংরক্ষিত', 'Saved'));
      renderSection();
    },
  });
}

/* ----------------------------------------------------------- translations */

async function renderTranslations() {
  const data = await api('/admin/translations');
  const items = data.items || [];
  const query = (state.transQuery || '').toLowerCase();
  const filtered = query
    ? items.filter((row) => row.key.toLowerCase().includes(query) || String(row.bn || '').toLowerCase().includes(query) || String(row.en || '').toLowerCase().includes(query))
    : items;

  const search = h('input', { type: 'text', placeholder: L('কী বা লেখা খুঁজুন', 'Search key or text'), value: state.transQuery || '', style: 'max-width:280px' });
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { state.transQuery = search.value; renderSection(); }
  });

  const rows = filtered.slice(0, 200).map((row) => {
    const en = h('input', { type: 'text', value: row.en || '' });
    const bn = h('input', { type: 'text', value: row.bn || '' });
    return h('tr', null,
      h('td', { class: 'mono small' }, row.key),
      h('td', null, en),
      h('td', null, bn),
      h('td', null, h('button', {
        class: 'btn subtle sm', type: 'button',
        onclick: async () => {
          try {
            await api(`/admin/translations/${encodeURIComponent(row.key)}`, { method: 'PUT', body: { en: en.value, bn: bn.value } });
            toast(L('অনুবাদ সংরক্ষিত', 'Translation saved'));
          } catch (err) { toast(errorText(err), 'err'); }
        },
      }, L('সংরক্ষণ', 'Save')))
    );
  });

  return [
    card([L('ভাষা ও অনুবাদ', 'Language & translations'), L('বাংলা ও ইংরেজি সব লেখা', 'Every string in Bangla and English')],
      h('div', { class: 'row', style: 'margin-bottom:.7rem' }, search,
        h('button', { class: 'btn sm', type: 'button', onclick: () => { state.transQuery = search.value; renderSection(); } }, L('খুঁজুন', 'Search')),
        h('span', { class: 'muted small' }, `${filtered.length} ${L('এন্ট্রি', 'entries')}`)),
      rows.length ? table([L('কী', 'Key'), 'English', 'বাংলা', ''], rows) : empty()
    ),
  ];
}

/* ------------------------------------------------------------------ media */

async function renderMedia() {
  const data = await api('/admin/media');
  const items = data.items || [];
  const file = h('input', { type: 'file', accept: 'image/*' });
  const upload = h('button', {
    class: 'btn', type: 'button',
    onclick: async () => {
      const chosen = file.files?.[0];
      if (!chosen) return toast(L('ছবি বেছে নিন', 'Choose an image'), 'err');
      try {
        const url = await uploadImage(chosen);
        toast(`${L('আপলোড হয়েছে', 'Uploaded')}: ${url}`);
        renderSection();
      } catch (err) { toast(errorText(err), 'err'); }
    },
  }, L('আপলোড', 'Upload'));

  return [
    card([L('মিডিয়া লাইব্রেরি', 'Media library'), L('ব্যানার, ক্যাটাগরি ও প্রোডাক্ট ছবি', 'Banner, category and product images')],
      h('div', { class: 'row' }, file, upload,
        h('span', { class: 'muted small' }, L('সর্বোচ্চ ৪ MB · PNG/JPEG/WEBP/GIF/SVG', 'Up to 4 MB · PNG/JPEG/WEBP/GIF/SVG'))),
      items.length
        ? h('div', { class: 'media-grid', style: 'margin-top:.8rem' },
          ...items.map((row) => h('figure', null,
            h('img', { src: row.url, alt: '', loading: 'lazy' }),
            h('figcaption', null,
              h('div', { class: 'mono' }, row.url.split('/').pop()),
              h('button', {
                class: 'btn subtle sm', type: 'button',
                onclick: () => { navigator.clipboard?.writeText(row.url).then(() => toast(L('কপি হয়েছে', 'Copied'))); },
              }, L('URL কপি', 'Copy URL'))
            )
          ))
        )
        : empty(L('এখনো কোনো ছবি আপলোড হয়নি।', 'No images uploaded yet.'))
    ),
  ];
}

/* ----------------------------------------------------------- integrations */

async function renderIntegrations() {
  const data = await api('/admin/integrations');
  const required = data.required || [];
  const status = data.status || {};

  const cards = required.map((item) => {
    const input = h('input', { type: 'password', placeholder: L('মান লিখুন', 'Enter value'), autocomplete: 'off' });
    const configured = status?.[item.key]?.configured ?? status?.[item.key] ?? false;
    return h('section', { class: 'card' },
      h('header', null, h('h2', null, item.label),
        h('span', { class: 'spacer' }),
        h('span', { class: `pill ${configured ? 'active' : 'pending'}` }, configured ? L('সংযুক্ত', 'configured') : L('সংযুক্ত নয়', 'not configured'))),
      h('div', { class: 'field' },
        h('label', null, item.key),
        input,
        h('div', { class: 'help' }, L('মান সংরক্ষণ করা হলে সার্ভারে এনক্রিপ্টেড অবস্থায় রাখা হয় এবং ব্রাউজারে আর দেখানো হয় না।',
          'Values are stored server-side and never returned to the browser again.'))
      ),
      h('div', { class: 'row', style: 'margin-top:.6rem' },
        h('button', {
          class: 'btn', type: 'button',
          onclick: async () => {
            if (!input.value.trim()) return toast(L('মান লিখুন', 'Enter a value'), 'err');
            try {
              await api(`/admin/integrations/${item.key}`, { method: 'PUT', body: { value: input.value.trim() } });
              input.value = '';
              toast(L('সংরক্ষিত', 'Saved'));
              renderSection();
            } catch (err) { toast(errorText(err), 'err'); }
          },
        }, L('সংরক্ষণ', 'Save')))
    );
  });

  return [
    card([L('ইন্টিগ্রেশন কী', 'Integration keys'), L('SMS, পেমেন্ট গেটওয়ে, ইমেইল', 'SMS, payment gateway, email')],
      h('p', { class: 'muted small' },
        L('কোনো কী সেট না থাকলে সংশ্লিষ্ট ফিচার কাজ করছে বলে দেখানো হয় না — বাস্তব সংযোগ ছাড়া SMS বা পেমেন্ট সফল দেখানো হয় না।',
          'Until a key is configured the related feature is never reported as working — no fake SMS or payment success.'))
    ),
    ...cards,
    card([L('সংযোগ পরীক্ষা', 'Connection status')], integrationsList(data.status)),
  ];
}

/* ------------------------------------------------------------------ audit */

async function renderAudit() {
  const page = state.auditPage || 1;
  const data = await api(`/admin/audit?page=${page}&limit=50`);
  const items = data.items || [];
  const rows = items.map((row) => h('tr', null,
    h('td', { class: 'small nowrap' }, fmtDate(row.created_at)),
    h('td', null, h('span', { class: 'pill info' }, row.action)),
    h('td', { class: 'mono small' }, `${row.entity_type || ''}:${row.entity_id || ''}`),
    h('td', { class: 'mono small' }, row.actor_phone || row.actor_id || '—'),
    h('td', { class: 'mono small' }, row.ip || '—')
  ));
  return [
    card([L('অডিট লগ', 'Audit log'), L('প্রতিটি গুরুত্বপূর্ণ কাজ রেকর্ড হয়', 'Every sensitive action is recorded')],
      items.length ? table([L('সময়', 'Time'), L('কাজ', 'Action'), L('টার্গেট', 'Target'), L('কর্তা', 'Actor'), L('IP', 'IP')], rows) : empty(),
      h('div', { class: 'row', style: 'margin-top:.7rem' },
        h('button', { class: 'btn ghost sm', type: 'button', disabled: page <= 1, onclick: () => { state.auditPage = page - 1; renderSection(); } }, L('পূর্ববর্তী', 'Previous')),
        h('span', { class: 'muted small' }, `${L('পৃষ্ঠা', 'Page')} ${data.page || page} / ${data.pages || 1}`),
        h('button', { class: 'btn ghost sm', type: 'button', disabled: page >= (data.pages || 1), onclick: () => { state.auditPage = page + 1; renderSection(); } }, L('পরবর্তী', 'Next')))
    ),
  ];
}

/* --------------------------------------------------------- backup & guide */

function renderBackup() {
  const download = h('button', {
    class: 'btn', type: 'button',
    onclick: async () => {
      try {
        const res = await fetch(`${API}/admin/export`, { credentials: 'same-origin' });
        if (!res.ok) throw new Error('export_failed');
        const blob = await res.blob();
        const link = h('a', { href: URL.createObjectURL(blob), download: `skp-backup-${new Date().toISOString().slice(0, 10)}.json` });
        document.body.append(link);
        link.click();
        link.remove();
        toast(L('ব্যাকআপ ডাউনলোড হয়েছে', 'Backup downloaded'));
      } catch (err) {
        toast(errorText(err), 'err');
      }
    },
  }, L('সম্পূর্ণ ব্যাকআপ ডাউনলোড (JSON)', 'Download full backup (JSON)'));

  return [
    card([L('ব্যাকআপ', 'Backup')],
      h('p', { class: 'muted small' },
        L('ব্যাকআপে সব ব্যবসায়িক ডেটা থাকে; ব্যবহারকারীর পাসওয়ার্ড হ্যাশ কখনোই অন্তর্ভুক্ত হয় না। ফাইলটি নিরাপদ স্থানে রাখুন।',
          'The backup contains business data only — password hashes are never included. Keep the file somewhere safe.')),
      download
    ),
    card([L('অ্যাডমিন ব্যবহার নির্দেশিকা (বাংলা)', 'Admin guide (Bangla)')],
      h('ol', { class: 'help-list' },
        h('li', null, 'ড্যাশবোর্ডে অপেক্ষমাণ আবেদন, লিস্টিং, উইথড্র ও টিকিট এক নজরে দেখুন।'),
        h('li', null, 'হোমপেজ বিল্ডার থেকে সেকশন যোগ/লুকান/ক্রম বদল করুন — পাঁচটি মূল ক্যাটাগরি সবসময় আগে থাকবে।'),
        h('li', null, 'ব্যানার স্লাইডারে ছবি আপলোড করে টেক্সট, বাটন ও লিংক দিন; স্লাইডার গতি ৩–২০ সেকেন্ডে ঠিক করুন।'),
        h('li', null, 'ক্যাটাগরি ম্যানেজারে নতুন ক্যাটাগরি বা সাব-ক্যাটাগরি যোগ করুন, আইকন ও ছবি বদলান।'),
        h('li', null, 'ডাইনামিক ফর্মে নতুন ফিল্ড যোগ করুন (টেক্সট, ড্রপডাউন, ছবি ইত্যাদি); পুরোনো সাবমিশন অটুট থাকবে।'),
        h('li', null, 'আবেদন অনুমোদন করলেই ব্যবহারকারী Seller/Provider/Promoter রোল পায় — আলাদা কোডিং লাগে না।'),
        h('li', null, 'ফাইন্যান্সে উইথড্র অনুমোদন করে TrxID দিয়ে "পরিশোধিত" চিহ্নিত করুন; লেজারে সব এন্ট্রি থাকবে।'),
        h('li', null, 'CPA কনভার্সন যাচাই ছাড়া কোনো কমিশন ব্যবহারযোগ্য হয় না; প্রত্যাখ্যানের কারণ লিখুন।'),
        h('li', null, 'ভাষা ও অনুবাদ থেকে যেকোনো লেখা বাংলা/ইংরেজি বদলান — সাথে সাথে সাইটে প্রতিফলিত হবে।'),
        h('li', null, 'ইন্টিগ্রেশনে SMS/পেমেন্ট/ইমেইল কী দিলে তবেই সংশ্লিষ্ট ফিচার সক্রিয় হবে; আগে নয়।'),
        h('li', null, 'প্রতিটি পরিবর্তন অডিট লগে সংরক্ষিত হয়, তাই কে কী বদলেছে তা জানা যায়।'),
        h('li', null, 'নিয়মিত ব্যাকআপ ডাউনলোড করে সংরক্ষণ করুন।')
      )
    ),
  ];
}

/* ------------------------------------------------------------------- boot */

boot();

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') document.getElementById('modalRoot')?.replaceChildren();
});

/* ------------------------------------------------------- location manager */
/* Divisions, districts, upazilas/thanas and areas are data, not code: an admin
   adds, renames, reorders and disables them here. The server rejects a wrong
   parent level or a cycle, so the homepage picker always stays consistent. */
const LOC_TYPES = ['country', 'division', 'district', 'upazila', 'union', 'area'];
const LOC_TYPE_LABEL = {
  country: ['দেশ', 'Country'],
  division: ['বিভাগ', 'Division'],
  district: ['জেলা', 'District'],
  upazila: ['উপজেলা / থানা', 'Upazila / Thana'],
  union: ['ইউনিয়ন', 'Union'],
  area: ['এলাকা', 'Area'],
};
const LOC_PARENT_OF = { country: null, division: 'country', district: 'division', upazila: 'district', union: 'upazila', area: 'upazila' };

async function renderLocations() {
  const filter = state.locFilter || {};
  const params = new URLSearchParams({ limit: '100' });
  if (filter.q) params.set('q', filter.q);
  if (filter.type) params.set('type', filter.type);
  if (filter.is_active === '0' || filter.is_active === '1') params.set('is_active', filter.is_active);
  const data = await api(`/admin/locations?${params.toString()}`);
  const items = data.items || [];

  const search = h('input', { type: 'search', placeholder: L('এলাকা বা জেলার নাম…', 'Search an area or district…'), value: filter.q || '' });
  const typeSelect = h('select', null, h('option', { value: '' }, L('সব স্তর', 'All levels')),
    ...LOC_TYPES.map((type) => h('option', { value: type }, L(...LOC_TYPE_LABEL[type]))));
  typeSelect.value = filter.type || '';
  const activeSelect = h('select', null,
    h('option', { value: '' }, L('সব', 'All')),
    h('option', { value: '1' }, L('চালু', 'Active')),
    h('option', { value: '0' }, L('বন্ধ', 'Disabled')));
  activeSelect.value = filter.is_active || '';

  const applyFilter = () => {
    state.locFilter = { q: search.value.trim(), type: typeSelect.value, is_active: activeSelect.value };
    renderSection();
  };
  search.addEventListener('keydown', (event) => { if (event.key === 'Enter') applyFilter(); });

  const rows = items.map((row) => h('tr', null,
    h('td', null,
      h('div', null, L(row.name_bn, row.name_en)),
      h('div', { class: 'muted small mono' }, row.slug || row.code || '—')),
    h('td', { class: 'small' }, L(...(LOC_TYPE_LABEL[row.type] || [row.type, row.type]))),
    h('td', { class: 'small' }, row.parent_id ? `${row.parent_label || ''}` : L('মূল', 'Root')),
    h('td', { class: 'small' }, row.path_bn || '—'),
    h('td', { class: 'mono small' }, `${row.sort_order ?? 0} · ${row.child_count || 0}`),
    h('td', null, row.is_active
      ? h('span', { class: 'pill active' }, L('চালু', 'active'))
      : h('span', { class: 'pill' }, L('বন্ধ', 'off'))),
    h('td', null, h('div', { class: 'actions' },
      h('button', { class: 'btn subtle sm', type: 'button', onclick: () => locationEditor(row) }, L('সম্পাদনা', 'Edit')),
      h('button', {
        class: 'btn subtle sm', type: 'button',
        onclick: async () => {
          await api(`/admin/locations/${encodeURIComponent(row.id)}`, { method: 'PATCH', body: { is_active: row.is_active ? 0 : 1 } });
          toast(L('অবস্থা পরিবর্তন হয়েছে', 'Status updated'));
          renderSection();
        },
      }, row.is_active ? L('বন্ধ করুন', 'Disable') : L('চালু করুন', 'Enable')),
      h('button', {
        class: 'btn subtle sm', type: 'button',
        onclick: () => confirmAction(L('এই এলাকাটি মুছে ফেলবেন?', 'Delete this location?'), async () => {
          try {
            await api(`/admin/locations/${encodeURIComponent(row.id)}`, { method: 'DELETE' });
            toast(L('মুছে ফেলা হয়েছে', 'Deleted'));
            renderSection();
          } catch (error) {
            toast(error.data?.error === 'has_children'
              ? L('আগে এর অধীনস্থ এলাকা সরান', 'Remove its child locations first')
              : L('মুছে ফেলা যায়নি', 'Could not delete'), 'error');
          }
        }),
      }, L('মুছুন', 'Delete'))
    ))
  ));

  return [
    card([L('লোকেশন ম্যানেজমেন্ট', 'Location management'),
      L('বিভাগ, জেলা, উপজেলা/থানা ও এলাকা যোগ, সম্পাদনা, ক্রম ও চালু/বন্ধ', 'Add, edit, reorder and enable divisions, districts, upazilas and areas')],
      h('div', { class: 'row', style: 'gap:.4rem;flex-wrap:wrap;margin-bottom:.7rem' }, search, typeSelect, activeSelect,
        h('button', { class: 'btn subtle sm', type: 'button', onclick: applyFilter }, L('খুঁজুন', 'Search'))),
      items.length
        ? table([L('নাম', 'Name'), L('স্তর', 'Level'), L('প্যারেন্ট', 'Parent'), L('পূর্ণ পথ', 'Full path'), L('ক্রম · সন্তান', 'Order · children'), L('অবস্থা', 'Status'), ''], rows)
        : empty(L('কোনো এলাকা পাওয়া যায়নি', 'No location found')),
      h('div', { class: 'row', style: 'margin-top:.7rem;gap:.4rem;flex-wrap:wrap' },
        h('button', { class: 'btn', type: 'button', onclick: () => locationEditor(null) }, L('নতুন এলাকা যোগ করুন', 'Add a location')),
        h('button', { class: 'btn subtle', type: 'button', onclick: () => { state.locFilter = {}; renderSection(); } }, L('ফিল্টার মুছুন', 'Clear filters')))
    ),
  ];
}

function locationEditor(row) {
  const editing = Boolean(row && row.id);
  const current = row || { type: 'division', parent_id: null, is_active: 1, sort_order: 0 };
  let parentOptions = [];

  const typeSelect = h('select', null, ...LOC_TYPES.map((type) => h('option', { value: type }, L(...LOC_TYPE_LABEL[type]))));
  typeSelect.value = current.type;
  const parentSelect = h('select', null);
  const nameBn = h('input', { value: current.name_bn || '', required: true });
  const nameEn = h('input', { value: current.name_en || '', required: true });
  const codeInput = h('input', { value: current.code || '' });
  const latInput = h('input', { type: 'number', step: 'any', value: current.lat ?? '' });
  const lngInput = h('input', { type: 'number', step: 'any', value: current.lng ?? '' });
  const sortInput = h('input', { type: 'number', value: current.sort_order ?? 0 });
  const activeInput = h('input', { type: 'checkbox' });
  activeInput.checked = Boolean(current.is_active);

  const fillParents = async () => {
    const need = LOC_PARENT_OF[typeSelect.value];
    if (!need) {
      parentSelect.disabled = true;
      parentSelect.replaceChildren(h('option', { value: '' }, L('প্রযোজ্য নয়', 'Not applicable')));
      return;
    }
    parentSelect.disabled = false;
    const data = await api(`/admin/locations?type=${need}&limit=100`);
    parentOptions = (data.items || []).filter((item) => item.id !== current.id);
    parentSelect.replaceChildren(h('option', { value: '' }, L('প্যারেন্ট নির্বাচন করুন', 'Select parent')),
      ...parentOptions.map((item) => h('option', { value: item.id }, `${item.name_bn} — ${item.name_en}`)));
    if (current.parent_id) parentSelect.value = current.parent_id;
  };
  typeSelect.addEventListener('change', () => { current.parent_id = null; fillParents(); });

  const overlay = h('div', { style: 'position:fixed;inset:0;background:rgba(9,20,38,.45);display:grid;place-items:center;padding:1rem;z-index:120' });
  const panel = h('div', {
    style: 'background:#fff;border-radius:16px;padding:1rem;width:min(560px,100%);max-height:90vh;overflow:auto;box-shadow:0 20px 60px rgba(9,20,38,.3)',
    role: 'dialog', 'aria-modal': 'true',
  });
  const close = () => overlay.remove();
  const save = h('button', { class: 'btn', type: 'button' }, editing ? L('আপডেট করুন', 'Update') : L('যোগ করুন', 'Add'));

  save.addEventListener('click', async () => {
    const body = {
      type: typeSelect.value,
      parent_id: parentSelect.disabled ? null : parentSelect.value || null,
      name_bn: nameBn.value.trim(),
      name_en: nameEn.value.trim(),
      code: codeInput.value.trim(),
      lat: latInput.value,
      lng: lngInput.value,
      sort_order: Number(sortInput.value) || 0,
      is_active: activeInput.checked,
    };
    if (!body.name_bn || !body.name_en) { toast(L('বাংলা ও ইংরেজি নাম দিন', 'Both names are required'), 'error'); return; }
    try {
      if (editing) await api(`/admin/locations/${encodeURIComponent(current.id)}`, { method: 'PATCH', body });
      else await api('/admin/locations', { method: 'POST', body });
      toast(L('সংরক্ষণ হয়েছে', 'Saved'));
      close();
      renderSection();
    } catch (error) {
      const map = {
        parent_type_mismatch: L('প্যারেন্টের স্তর মিলছে না', 'Parent level does not match'),
        parent_required: L('প্যারেন্ট নির্বাচন করুন', 'Select a parent'),
        parent_cycle: L('নিজের অধীনে সরানো যাবে না', 'Cannot move under itself'),
        parent_not_found: L('প্যারেন্ট পাওয়া যায়নি', 'Parent not found'),
      };
      toast(map[error.data?.error] || L('সংরক্ষণ ব্যর্থ হয়েছে', 'Could not save'), 'error');
    }
  });

  panel.append(
    h('div', { class: 'row', style: 'justify-content:space-between;align-items:center;margin-bottom:.6rem' },
      h('h3', { style: 'margin:0' }, editing ? L('এলাকা সম্পাদনা', 'Edit location') : L('নতুন এলাকা', 'New location')),
      h('button', { class: 'btn subtle sm', type: 'button', onclick: close }, '✕')),
    h('div', { class: 'form-grid', style: 'display:grid;gap:.6rem' },
      h('label', { class: 'field' }, h('span', null, L('স্তর', 'Level')), typeSelect),
      h('label', { class: 'field' }, h('span', null, L('প্যারেন্ট', 'Parent')), parentSelect),
      h('label', { class: 'field' }, h('span', null, L('নাম (বাংলা)', 'Name (Bangla)')), nameBn),
      h('label', { class: 'field' }, h('span', null, L('Name (English)', 'Name (English)')), nameEn),
      h('label', { class: 'field' }, h('span', null, L('কোড', 'Code')), codeInput),
      h('label', { class: 'field' }, h('span', null, L('ক্রম', 'Order')), sortInput),
      h('label', { class: 'field' }, h('span', null, L('Latitude', 'Latitude')), latInput),
      h('label', { class: 'field' }, h('span', null, L('Longitude', 'Longitude')), lngInput),
      h('label', { class: 'field row', style: 'align-items:center;gap:.4rem' }, activeInput, h('span', null, L('চালু', 'Active')))
    ),
    h('div', { class: 'row', style: 'margin-top:.8rem;gap:.4rem' },
      save, h('button', { class: 'btn subtle', type: 'button', onclick: close }, L('বাতিল', 'Cancel')))
  );
  overlay.append(panel);
  overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
  document.body.append(overlay);
  fillParents().catch(() => {});
}
