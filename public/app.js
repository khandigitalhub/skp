/* SKP — Shahin Khan Platform
   Storefront SPA. Vanilla ES modules, no build step.
   All money values are minor units (poisha) and formatted on render. */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const S = {
  lang: 'bn',
  settings: {},
  modules: {},
  modulesList: [],
  categories: {},
  banners: [],
  sections: [],
  paymentMethods: [],
  translations: {},
  user: null,
  csrf: null,
  roles: [],
  onboarding: {},
  wallet: null,
  unread: 0,
  booted: false,
  timers: [],
  homeCache: null,
  location: { id: null, label: '', chain: [], lat: null, lng: null },
};

const MODULE_ROUTE = {
  shopping: '/shopping',
  service: '/services',
  buy_sell: '/buy-sell',
  cpa: '/cpa',
  others: '/others',
};
const MODULE_ICON = { shopping: '🛍️', service: '🛠️', buy_sell: '🏷️', cpa: '📈', others: '✨' };

const DICT = {
  bn: {
    home: 'হোম', search: 'খুঁজুন', searchPlaceholder: 'পণ্য, সেবা বা লিস্টিং খুঁজুন…', allAreas: 'সব এলাকা',
    categories: 'ক্যাটাগরি', viewAll: 'সব দেখুন', loading: 'লোড হচ্ছে…', retry: 'আবার চেষ্টা করুন',
    login: 'লগইন', register: 'রেজিস্ট্রেশন', logout: 'লগআউট', phone: 'মোবাইল নম্বর', password: 'পাসওয়ার্ড',
    confirmPassword: 'পাসওয়ার্ড নিশ্চিত করুন', loginNeeded: 'এটি ব্যবহার করতে অনুগ্রহ করে লগইন করুন।',
    addToCart: 'কার্টে যোগ করুন', added: 'কার্টে যোগ হয়েছে', buyNow: 'এখনই কিনুন', outOfStock: 'স্টক নেই',
    cart: 'কার্ট', cartEmpty: 'আপনার কার্ট খালি', continueShopping: 'কেনাকাটা চালিয়ে যান',
    subtotal: 'সাবটোটাল', delivery: 'ডেলিভারি', discount: 'ডিসকাউন্ট', total: 'সর্বমোট',
    checkout: 'চেকআউট', placeOrder: 'অর্ডার নিশ্চিত করুন', coupon: 'কুপন কোড', apply: 'প্রয়োগ',
    quantity: 'পরিমাণ', remove: 'সরান', orderPlaced: 'অর্ডার সফলভাবে সম্পন্ন হয়েছে',
    myOrders: 'আমার অর্ডার', wallet: 'ওয়ালেট', myOffer: 'আমার অফার', more: 'আরও',
    noOrders: 'এখনো কোনো অর্ডার নেই', order: 'অর্ডার', status: 'স্ট্যাটাস', date: 'তারিখ',
    cancelOrder: 'অর্ডার বাতিল', requestRefund: 'রিফান্ড অনুরোধ', writeReview: 'রিভিউ দিন',
    services: 'সেবা', bookNow: 'বুক করুন', bookingDate: 'তারিখ ও সময়', address: 'ঠিকানা',
    description: 'বিবরণ', bookings: 'বুকিং', buySell: 'কিনুন ও বিক্রি করুন', sellItem: 'বিক্রি করুন',
    condition: 'অবস্থা', price: 'দাম', location: 'এলাকা', negotiable: 'দরদাম সম্ভব',
    cpa: 'সিপিএ মার্কেটিং', campaigns: 'ক্যাম্পেইন', joinCampaign: 'ক্যাম্পেইনে যোগ দিন', myLinks: 'আমার লিংক',
    clicks: 'ক্লিক', validConversions: 'বৈধ কনভার্সন', pending: 'অপেক্ষমাণ', approved: 'অনুমোদিত',
    available: 'উপলব্ধ', withdraw: 'উইথড্র', withdrawRequest: 'উইথড্র অনুরোধ', amount: 'পরিমাণ',
    notifications: 'নোটিফিকেশন', noNotifications: 'কোনো নোটিফিকেশন নেই', support: 'সাপোর্ট',
    newTicket: 'নতুন টিকিট', subject: 'বিষয়', message: 'বার্তা', send: 'পাঠান',
    account: 'আমার অ্যাকাউন্ট', profile: 'প্রোফাইল', name: 'নাম', email: 'ইমেইল', save: 'সংরক্ষণ করুন',
    saved: 'সংরক্ষণ হয়েছে', language: 'ভাষা', fullName: 'পূর্ণ নাম', addressBook: 'ঠিকানা বহি',
    addAddress: 'ঠিকানা যোগ করুন', paymentMethod: 'পেমেন্ট পদ্ধতি', orderNote: 'অর্ডার নোট (ঐচ্ছিক)',
    select: 'নির্বাচন করুন', required: 'এই তথ্যটি প্রয়োজন', emptyList: 'এখানে এখনো কিছু নেই',
    noProductsYet: 'এখনো কোনো পণ্য যোগ করা হয়নি। অ্যাডমিন প্যানেল থেকে পণ্য যোগ করুন।',
    noOffersYet: 'এখনো কোনো অফার প্রকাশিত হয়নি।',
    noServicesYet: 'এখনো কোনো সেবা যোগ করা হয়নি।',
    noShopsYet: 'এখনো কোনো দোকান যোগ করা হয়নি।',
    browseShop: 'শপিং দেখুন', browseServices: 'সেবা দেখুন',
    installNow: 'ইনস্টল করুন', installLater: 'পরে',
    seller: 'সেলার ড্যাশবোর্ড', provider: 'প্রোভাইডার ড্যাশবোর্ড', shop: 'দোকান', revenue: 'আয়',
    products: 'পণ্য', addProduct: 'পণ্য যোগ করুন', myListings: 'আমার লিস্টিং', myServices: 'আমার সেবা',
    loading_failed: 'লোড করা যায়নি', networkError: 'নেটওয়ার্ক সমস্যা হয়েছে', close: 'বন্ধ',
    submit: 'জমা দিন', pendingReview: 'অনুমোদনের অপেক্ষায়', edit: 'সম্পাদনা', all: 'সব',
    popularServices: 'জনপ্রিয় সেবা', hotOffers: 'হট অফার', specialOffers: 'বিশেষ অফার',
    featuredBusiness: 'ফিচার্ড ব্যবসা', slimAd: 'বিজ্ঞাপন', cpaPromotions: 'সিপিএ সুযোগ',
    signInTitle: 'আপনার অ্যাকাউন্টে প্রবেশ করুন', registerTitle: 'নতুন অ্যাকাউন্ট খুলুন',
    registerNote: 'শুধু মোবাইল নম্বর ও পাসওয়ার্ড দিয়েই শুরু করুন। বাকি তথ্য প্রয়োজন হলেই চাইব।',
    noAccount: 'অ্যাকাউন্ট নেই?', haveAccount: 'আগেই অ্যাকাউন্ট আছে?', viewDetails: 'বিস্তারিত',
    walletBalance: 'ওয়ালেট ব্যালেন্স', transactions: 'লেনদেন', withdrawals: 'উইথড্র',
    minWithdrawal: 'সর্বনিম্ন উইথড্র', noData: 'কোনো তথ্য নেই', filters: 'ফিল্টার', sort: 'সাজান',
    newest: 'নতুন আগে', priceLow: 'কম দাম আগে', priceHigh: 'বেশি দাম আগে', results: 'ফলাফল',
    yourOrder: 'আপনার অর্ডার', items: 'আইটেম', trackOrder: 'অর্ডার ট্র্যাক', timeline: 'অগ্রগতি',
    phoneInvalid: 'সঠিক মোবাইল নম্বর দিন', passwordShort: 'পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে',
    demoContent: 'ডেমো কনটেন্ট', postedBy: 'পোস্ট করেছেন', reportListing: 'রিপোর্ট করুন',
    sold: 'বিক্রি হয়েছে', available_now: 'উপলব্ধ', savedAddress: 'সংরক্ষিত ঠিকানা',
    deliveryAddress: 'ডেলিভারি ঠিকানা', useAddress: 'এই ঠিকানা ব্যবহার করুন', noAddressYet: 'এখনো ঠিকানা যোগ করা হয়নি',
    addNow: 'এখনই যোগ করুন', step: 'ধাপ', formSaved: 'তথ্য সংরক্ষণ হয়েছে', errors: 'কিছু তথ্য ঠিক করুন',
    trackingLink: 'ট্র্যাকিং লিংক', copy: 'কপি', copied: 'কপি হয়েছে', commission: 'কমিশন',
    markAllRead: 'সব পড়া হিসেবে চিহ্নিত করুন', open: 'খুলুন', closed: 'বন্ধ', replied: 'উত্তর দেওয়া হয়েছে',
    chooseLanguage: 'ভাষা নির্বাচন করুন', others: 'অন্যান্য', policies: 'নীতিমালা', about: 'আমাদের সম্পর্কে',
    changePassword: 'পাসওয়ার্ড পরিবর্তন', currentPassword: 'বর্তমান পাসওয়ার্ড', newPassword: 'নতুন পাসওয়ার্ড',
    sessions: 'সক্রিয় সেশন', logoutAll: 'সব সেশন বন্ধ করুন', reviews: 'রিভিউ', noReviews: 'এখনো কোনো রিভিউ নেই',
    bookingRequested: 'বুকিং অনুরোধ পাঠানো হয়েছে', requestSent: 'অনুরোধ পাঠানো হয়েছে',
    listingSubmitted: 'লিস্টিং জমা হয়েছে', campaignJoined: 'ক্যাম্পেইনে যোগ দেওয়া হয়েছে',
    ticketCreated: 'টিকিট তৈরি হয়েছে', withdrawalRequested: 'উইথড্র অনুরোধ জমা হয়েছে',
    insufficient: 'পর্যাপ্ত ব্যালেন্স নেই', amountInvalid: 'সঠিক পরিমাণ দিন',
    chooseArea: 'এলাকা নির্বাচন করুন', searchArea: 'এলাকা বা জেলার নাম খুঁজুন…', useMyLocation: 'আমার বর্তমান অবস্থান শনাক্ত করুন',
    locating: 'অবস্থান খোঁজা হচ্ছে…', gpsDenied: 'GPS অনুমতি পাওয়া যায়নি। ম্যানুয়ালি বিভাগ, জেলা, উপজেলা ও এলাকা নির্বাচন করুন।',
    gpsUnsupported: 'এই ব্রাউজারে GPS সমর্থিত নয়।', selectThisArea: 'এই এলাকা নির্বাচন করুন',
    areaSelected: 'এলাকা নির্বাচিত হয়েছে', nearbyFound: 'কাছের এলাকা পাওয়া গেছে',
    gpsNote: 'GPS শুধু আপনার অনুমতি নিয়ে ব্যবহৃত হয়, কোথাও প্রকাশ্যে দেখানো হয় না।',
    noAreaResults: 'এই এলাকায় এখনো ফলাফল নেই', widerArea: 'বৃহত্তর এলাকার ফলাফল দেখুন',
    clearArea: 'সব এলাকা', areaFilter: 'এলাকা', changeArea: 'এলাকা বদলান',
    divisionLabel: 'বিভাগ', districtLabel: 'জেলা', upazilaLabel: 'উপজেলা / থানা', areaLabel: 'এলাকা / ইউনিয়ন',
  },
  en: {
    home: 'Home', search: 'Search', searchPlaceholder: 'Search products, services or listings…', allAreas: 'All areas',
    categories: 'Categories', viewAll: 'View all', loading: 'Loading…', retry: 'Try again',
    login: 'Login', register: 'Register', logout: 'Logout', phone: 'Mobile number', password: 'Password',
    confirmPassword: 'Confirm password', loginNeeded: 'Please login to continue.',
    addToCart: 'Add to cart', added: 'Added to cart', buyNow: 'Buy now', outOfStock: 'Out of stock',
    cart: 'Cart', cartEmpty: 'Your cart is empty', continueShopping: 'Continue shopping',
    subtotal: 'Subtotal', delivery: 'Delivery', discount: 'Discount', total: 'Total',
    checkout: 'Checkout', placeOrder: 'Place order', coupon: 'Coupon code', apply: 'Apply',
    quantity: 'Quantity', remove: 'Remove', orderPlaced: 'Order placed successfully',
    myOrders: 'My Orders', wallet: 'Wallet', myOffer: 'My Offer', more: 'More',
    noOrders: 'No orders yet', order: 'Order', status: 'Status', date: 'Date',
    cancelOrder: 'Cancel order', requestRefund: 'Request refund', writeReview: 'Write review',
    services: 'Services', bookNow: 'Book now', bookingDate: 'Date & time', address: 'Address',
    description: 'Description', bookings: 'Bookings', buySell: 'Buy & Sell', sellItem: 'Sell an item',
    condition: 'Condition', price: 'Price', location: 'Location', negotiable: 'Negotiable',
    cpa: 'CPA Marketing', campaigns: 'Campaigns', joinCampaign: 'Join campaign', myLinks: 'My links',
    clicks: 'Clicks', validConversions: 'Valid conversions', pending: 'Pending', approved: 'Approved',
    available: 'Available', withdraw: 'Withdraw', withdrawRequest: 'Withdrawal request', amount: 'Amount',
    notifications: 'Notifications', noNotifications: 'No notifications', support: 'Support',
    newTicket: 'New ticket', subject: 'Subject', message: 'Message', send: 'Send',
    account: 'My account', profile: 'Profile', name: 'Name', email: 'Email', save: 'Save',
    saved: 'Saved', language: 'Language', fullName: 'Full name', addressBook: 'Address book',
    addAddress: 'Add address', paymentMethod: 'Payment method', orderNote: 'Order note (optional)',
    select: 'Select', required: 'This field is required', emptyList: 'Nothing here yet',
    noProductsYet: 'No products yet. Add products from the admin panel.',
    noOffersYet: 'No offers are published yet.',
    noServicesYet: 'No services have been added yet.',
    noShopsYet: 'No businesses have been added yet.',
    browseShop: 'Browse shopping', browseServices: 'Browse services',
    installNow: 'Install', installLater: 'Later',
    seller: 'Seller dashboard', provider: 'Provider dashboard', shop: 'Shop', revenue: 'Revenue',
    products: 'Products', addProduct: 'Add product', myListings: 'My listings', myServices: 'My services',
    loading_failed: 'Could not load', networkError: 'Network problem', close: 'Close',
    submit: 'Submit', pendingReview: 'Pending review', edit: 'Edit', all: 'All',
    popularServices: 'Popular services', hotOffers: 'Hot offers', specialOffers: 'Special offers',
    featuredBusiness: 'Featured businesses', slimAd: 'Advertisement', cpaPromotions: 'CPA opportunities',
    signInTitle: 'Sign in to your account', registerTitle: 'Create a new account',
    registerNote: 'Start with just your mobile number and password. We ask for more only when needed.',
    noAccount: 'No account?', haveAccount: 'Already have an account?', viewDetails: 'Details',
    walletBalance: 'Wallet balance', transactions: 'Transactions', withdrawals: 'Withdrawals',
    minWithdrawal: 'Minimum withdrawal', noData: 'No data', filters: 'Filters', sort: 'Sort',
    newest: 'Newest', priceLow: 'Price: low to high', priceHigh: 'Price: high to low', results: 'Results',
    yourOrder: 'Your order', items: 'Items', trackOrder: 'Track order', timeline: 'Timeline',
    phoneInvalid: 'Enter a valid mobile number', passwordShort: 'Password must be at least 8 characters',
    demoContent: 'Demo content', postedBy: 'Posted by', reportListing: 'Report',
    sold: 'Sold', available_now: 'Available', savedAddress: 'Saved address',
    deliveryAddress: 'Delivery address', useAddress: 'Use this address', noAddressYet: 'No address yet',
    addNow: 'Add now', step: 'Step', formSaved: 'Information saved', errors: 'Please fix the fields',
    trackingLink: 'Tracking link', copy: 'Copy', copied: 'Copied', commission: 'Commission',
    markAllRead: 'Mark all read', open: 'Open', closed: 'Closed', replied: 'Replied',
    chooseLanguage: 'Choose language', others: 'Others', policies: 'Policies', about: 'About us',
    changePassword: 'Change password', currentPassword: 'Current password', newPassword: 'New password',
    sessions: 'Active sessions', logoutAll: 'Log out all sessions', reviews: 'Reviews', noReviews: 'No reviews yet',
    bookingRequested: 'Booking request sent', requestSent: 'Request sent',
    listingSubmitted: 'Listing submitted', campaignJoined: 'Joined the campaign',
    ticketCreated: 'Ticket created', withdrawalRequested: 'Withdrawal requested',
    insufficient: 'Insufficient balance', amountInvalid: 'Enter a valid amount',
    chooseArea: 'Choose your area', searchArea: 'Search a district or area…', useMyLocation: 'Detect my current location',
    locating: 'Locating…', gpsDenied: 'Location permission was not granted. Pick division, district, upazila and area manually.',
    gpsUnsupported: 'GPS is not available in this browser.', selectThisArea: 'Select this area',
    areaSelected: 'Area selected', nearbyFound: 'Nearby area found',
    gpsNote: 'GPS is used only with your permission and is never shown publicly.',
    noAreaResults: 'No results in this area yet', widerArea: 'Show results from a wider area',
    clearArea: 'All areas', areaFilter: 'Area', changeArea: 'Change area',
    divisionLabel: 'Division', districtLabel: 'District', upazilaLabel: 'Upazila / Thana', areaLabel: 'Area / Union',
  },
};

const STATUS_LABEL = {
  pending: ['অপেক্ষমাণ', 'Pending'], confirmed: ['নিশ্চিত', 'Confirmed'], processing: ['প্রস্তুত হচ্ছে', 'Processing'],
  shipped: ['পাঠানো হয়েছে', 'Shipped'], delivered: ['ডেলিভার হয়েছে', 'Delivered'],
  refund_requested: ['রিফান্ড অনুরোধ', 'Refund requested'], refunded: ['রিফান্ড হয়েছে', 'Refunded'],
  cancelled: ['বাতিল', 'Cancelled'], requested: ['অনুরোধ', 'Requested'], accepted: ['গৃহীত', 'Accepted'],
  in_progress: ['চলমান', 'In progress'], completed: ['সম্পন্ন', 'Completed'], disputed: ['বিরোধ', 'Disputed'],
  active: ['সক্রিয়', 'Active'], suspended: ['স্থগিত', 'Suspended'], rejected: ['প্রত্যাখ্যাত', 'Rejected'],
  awaiting_verification: ['যাচাইয়ের অপেক্ষায়', 'Awaiting verification'], paid: ['পরিশোধিত', 'Paid'],
};

/* ------------------------------------------------------------------ utils */

function t(key, vars) {
  const fromServer = S.translations?.[key];
  let out = (fromServer && (fromServer[S.lang] || fromServer[S.lang === 'bn' ? 'en' : 'bn'])) || DICT[S.lang]?.[key] || DICT.en[key] || key;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replace(`{${k}}`, v);
  return out;
}

function L(row, base, fallback = '') {
  if (!row) return fallback;
  return row[`${base}_${S.lang}`] || row[`${base}_en`] || row[base] || fallback;
}

function statusLabel(status) {
  const pair = STATUS_LABEL[status];
  if (!pair) return String(status || '').replace(/_/g, ' ');
  return S.lang === 'bn' ? pair[0] : pair[1];
}

function money(minor, opts = {}) {
  const value = Number(minor || 0) / 100;
  const text = value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return (S.lang === 'bn' ? '৳' : 'BDT ') + text;
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDate(value, withTime = false) {
  if (!value) return '';
  const iso = String(value).includes('T') ? value : String(value).replace(' ', 'T') + 'Z';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(value);
  const opts = { day: '2-digit', month: 'short', year: 'numeric' };
  if (withTime) { opts.hour = '2-digit'; opts.minute = '2-digit'; }
  return date.toLocaleDateString(S.lang === 'bn' ? 'bn-BD' : 'en-GB', opts);
}

function toast(message, kind = '') {
  const root = $('#toastRoot');
  if (!root) return;
  const node = document.createElement('div');
  node.className = `toast ${kind}`;
  node.textContent = message;
  root.appendChild(node);
  setTimeout(() => node.remove(), 3600);
}

function skeleton(rows = 3) {
  return `<div class="skeleton-wrap">${Array.from({ length: rows }, () => '<div class="skeleton h-20"></div>').join('')}</div>`;
}

function emptyState(emoji, text, action = '') {
  return `<div class="empty"><span class="emoji">${emoji}</span><p>${esc(text)}</p>${action}</div>`;
}

function errorBox(error) {
  return `<div class="card"><div class="notice danger">${esc(error.message || t('loading_failed'))}</div>
    <button class="btn btn-ghost btn-block" data-retry>${t('retry')}</button></div>`;
}

function clearTimers() {
  S.timers.forEach((id) => clearInterval(id));
  S.timers = [];
}

function badge(status) {
  const cls = ['ok', 'warn', 'danger', 'gold', 'grey'].find((k) => STATUS_LABEL[status] && k === status) || '';
  return `<span class="pill ${cls}">${esc(statusLabel(status))}</span>`;
}

function stars(rating) {
  const n = Math.round(Number(rating) || 0);
  return `<span class="stars">${'★'.repeat(Math.max(0, Math.min(5, n)))}${'☆'.repeat(Math.max(0, 5 - n))}</span>`;
}

/* -------------------------------------------------------------------- api */

class ApiError extends Error {
  constructor(status, data) {
    const code = data?.error || `http_${status}`;
    super(code);
    this.status = status;
    this.code = code;
    this.data = data || {};
  }
}

async function api(path, options = {}) {
  const { method = 'GET', body, headers = {} } = options;
  const requestHeaders = { accept: 'application/json', ...headers };
  if (body !== undefined) requestHeaders['content-type'] = 'application/json';
  if (S.csrf) requestHeaders['x-csrf-token'] = S.csrf;
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, { error: 'network_error' });
  }
  let data = null;
  try { data = await response.json(); } catch { data = null; }
  if (data?.csrf) S.csrf = data.csrf;
  if (!response.ok) throw new ApiError(response.status, data || {});
  return data || {};
}

function errorText(error) {
  if (!error) return t('loading_failed');
  if (error.status === 0) return t('networkError');
  if (error.code === 'csrf_failed') return S.lang === 'bn' ? 'সেশন মেয়াদোত্তীর্ণ। পেজ রিলোড করুন।' : 'Session expired. Reload the page.';
  if (error.code === 'rate_limited') return S.lang === 'bn' ? 'অনেকবার চেষ্টা হয়েছে, একটু পরে আবার চেষ্টা করুন।' : 'Too many attempts, try again later.';
  const map = {
    address_required: ['ডেলিভারি ঠিকানা প্রয়োজন।', 'A delivery address is required.'],
    cart_empty: ['কার্ট খালি।', 'Your cart is empty.'],
    insufficient_stock: ['স্টক যথেষ্ট নয়।', 'Not enough stock.'],
    payment_gateway_not_configured: ['পেমেন্ট গেটওয়ে এখনো সংযুক্ত হয়নি।', 'The payment gateway is not connected yet.'],
    coupon_invalid: ['কুপন কোড সঠিক নয়।', 'Invalid coupon code.'],
    already_reviewed: ['আপনি ইতিমধ্যে রিভিউ দিয়েছেন।', 'You already reviewed this.'],
    onboarding_required: ['প্রয়োজনীয় তথ্য যোগ করুন।', 'Please complete the required information.'],
    duplicate_conversion: ['এই কনভার্সন আগেই রেকর্ড হয়েছে।', 'This conversion was already recorded.'],
    forbidden: ['এই কাজটি করার অনুমতি নেই।', 'You are not allowed to do that.'],
    auth_required: ['অনুগ্রহ করে লগইন করুন।', 'Please sign in.'],
    validation_failed: ['কিছু তথ্য সঠিক নয়।', 'Some fields need attention.'],
  };
  const pair = map[error.code];
  if (pair) return S.lang === 'bn' ? pair[0] : pair[1];
  if (error.data?.message) return error.data.message;
  return error.code.replace(/_/g, ' ');
}

/* ------------------------------------------------------------------ modal */

function openModal({ title, body, footer = '', onMount }) {
  const root = $('#modalRoot');
  root.hidden = false;
  root.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal-head"><h3>${esc(title)}</h3>
      <button class="icon-btn" data-modal-close aria-label="${t('close')}">
        <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
    <div class="modal-body">${body}</div>
    ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
  </div>`;
  const close = () => { root.hidden = true; root.innerHTML = ''; };
  root.addEventListener('click', (event) => {
    if (event.target === root || event.target.closest('[data-modal-close]')) close();
  });
  onMount?.(root.querySelector('.modal'), close);
  return close;
}

/* --------------------------------------------------------------- session */

function applyUser(data) {
  if (data?.csrf) S.csrf = data.csrf;
  if (data?.user) S.user = data.user;
  if (data?.roles) S.roles = data.roles;
  if (data?.onboarding) S.onboarding = data.onboarding;
  if (data?.wallet) S.wallet = data.wallet;
  if (typeof data?.unread === 'number') S.unread = data.unread;
}

async function loadBootstrap() {
  const data = await api('/bootstrap');
  S.settings = data.settings || {};
  S.modules = data.modules || {};
  /* The API groups banners per placement (hero / slim_ad / featured); the
     renderer works with flat lists, so unwrap each group's items once here. */
  const bannerGroups = data.banners && !Array.isArray(data.banners) ? data.banners : { hero: data.banners };
  const groupItems = (group) => asArray(group);
  S.bannerGroups = {
    hero: groupItems(bannerGroups.hero),
    slim_ad: groupItems(bannerGroups.slim_ad),
    featured: groupItems(bannerGroups.featured),
  };
  S.banners = S.bannerGroups.hero;
  S.sections = asArray(data.sections);
  S.categories = data.categories || {};
  S.paymentMethods = data.payment_methods || [];
  S.translations = data.translations || {};
  S.modulesList = Object.keys(MODULE_ROUTE)
    .filter((key) => S.modules[key] !== false)
    .map((key) => ({ module_key: key, route: MODULE_ROUTE[key], icon: MODULE_ICON[key], enabled: true }));
  S.lang = data.lang || S.settings?.locale?.default_language || localStorage.getItem('skp_lang') || 'bn';
  applyBrand();
}

async function loadMe() {
  try {
    const data = await api('/auth/me');
    applyUser(data);
  } catch (error) {
    if (error.status !== 401) throw error;
    S.user = null;
    S.roles = [];
  }
}

function applyBrand() {
  const brand = S.settings.brand || {};
  document.documentElement.lang = S.lang;
  if (brand.primary_color) document.documentElement.style.setProperty('--blue-800', brand.primary_color);
  if (brand.accent_color) document.documentElement.style.setProperty('--gold', brand.accent_color);
  document.title = `${brand.short_name || 'SKP'} — ${L(brand, 'tagline') || 'Together We Grow...'}`;
  const nameEl = $('#brandName');
  const tagEl = $('#brandTagline');
  const logo = $('#brandLogo');
  if (nameEl) nameEl.textContent = brand.short_name || 'SKP';
  if (tagEl) tagEl.textContent = L(brand, 'tagline') || 'Together We Grow...';
  if (logo && brand.logo_url) logo.src = brand.logo_url;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && brand.primary_color) meta.setAttribute('content', brand.primary_color);
  if (brand.primary_color) document.documentElement.style.setProperty('--blue-900', brand.primary_color);
  if (S.settings.locale?.supported) {
    $('#langSelect').value = S.lang;
  }
  $('#searchInput').placeholder = t('searchPlaceholder');
  refreshLocationUi();
  $('#searchForm .btn').textContent = t('search');
  $$('#bottomNav a span').forEach((span, index) => {
    const keys = ['myOrders', 'wallet', 'home', 'myOffer', 'more'];
    span.textContent = t(keys[index]);
  });
  const navLabels = document.querySelectorAll('#bottomNav a');
  if (navLabels.length === 5) {
    navLabels[0].setAttribute('aria-label', t('myOrders'));
  }
  document.body.dataset.lang = S.lang;
}

/* ----------------------------------------------------------------- router */

function navigate(path, { replace = false } = {}) {
  if (replace) history.replaceState({}, '', path);
  else history.pushState({}, '', path);
  render();
}

function currentPath() {
  return location.pathname.replace(/\/+$/, '') || '/';
}

function query(name) {
  return new URLSearchParams(location.search).get(name) || '';
}

const ROUTES = [
  { re: /^\/$/, view: homeView, nav: 'home' },
  { re: /^\/login$/, view: loginView },
  { re: /^\/register$/, view: registerView },
  { re: /^\/shopping$/, view: shoppingView, nav: 'home' },
  { re: /^\/search$/, view: shoppingView, nav: 'home' },
  { re: /^\/product\/([^/]+)$/, view: productView, nav: 'home' },
  { re: /^\/cart$/, view: cartView },
  { re: /^\/checkout$/, view: checkoutView },
  { re: /^\/orders$/, view: ordersView, nav: 'orders' },
  { re: /^\/orders\/([^/]+)$/, view: orderView, nav: 'orders' },
  { re: /^\/services$/, view: servicesView, nav: 'home' },
  { re: /^\/services\/([^/]+)$/, view: serviceView, nav: 'home' },
  { re: /^\/provider$/, view: providerView, nav: 'more' },
  { re: /^\/bookings$/, view: bookingsView, nav: 'orders' },
  { re: /^\/buy-sell$/, view: listingsView, nav: 'home' },
  { re: /^\/buy-sell\/([^/]+)$/, view: listingView, nav: 'home' },
  { re: /^\/sell$/, view: sellView, nav: 'more' },
  { re: /^\/cpa$/, view: cpaView, nav: 'more' },
  { re: /^\/campaigns\/([^/]+)$/, view: campaignView, nav: 'more' },
  { re: /^\/wallet$/, view: walletView, nav: 'wallet' },
  { re: /^\/my-offer$/, view: myOfferView, nav: 'offer' },
  { re: /^\/more$/, view: moreView, nav: 'more' },
  { re: /^\/others$/, view: moreView, nav: 'home' },
  { re: /^\/account$/, view: accountView, nav: 'more' },
  { re: /^\/notifications$/, view: notificationsView, nav: 'more' },
  { re: /^\/support$/, view: supportView, nav: 'more' },
  { re: /^\/support\/([^/]+)$/, view: ticketView, nav: 'more' },
  { re: /^\/seller$/, view: sellerView, nav: 'more' },
  { re: /^\/pages\/([^/]+)$/, view: pageView, nav: 'more' },
];

function matchRoute(path) {
  for (const route of ROUTES) {
    const m = path.match(route.re);
    if (m) return { route, params: m.slice(1) };
  }
  return null;
}

let renderToken = 0;

async function render() {
  clearTimers();
  const token = ++renderToken;
  const path = currentPath();
  const main = $('#app');
  const matched = matchRoute(path);
  const navKey = matched?.route.nav;
  $$('#bottomNav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === navKey));
  if (!matched) {
    main.innerHTML = emptyState('🧭', S.lang === 'bn' ? 'পেজটি পাওয়া যায়নি' : 'Page not found',
      `<a class="btn btn-primary mt" href="/" data-link>${t('home')}</a>`);
    return;
  }
  main.innerHTML = skeleton(3);
  let result;
  try {
    result = await matched.route.view(matched.params);
  } catch (error) {
    if (token !== renderToken) return;
    main.innerHTML = errorBox(error);
    const retry = main.querySelector('[data-retry]');
    if (retry) retry.addEventListener('click', () => render());
    return;
  }
  if (token !== renderToken) return;
  if (!result) return;
  main.innerHTML = result.html;
  result.mount?.(main);
  $('#appHeader').classList.toggle('hidden', Boolean(result.hideHeader));
  document.body.classList.toggle('no-nav', Boolean(result.hideNav));
  $('#bottomNav').classList.toggle('hidden', Boolean(result.hideNav));
  if (result.title) document.title = `${result.title} — ${S.settings.brand?.short_name || 'SKP'}`;
  window.scrollTo({ top: 0, behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
  updateBadge();
  main.focus({ preventScroll: true });
}

function updateBadge() {
  const badgeEl = $('#notifBadge');
  if (!badgeEl) return;
  badgeEl.hidden = !(S.unread > 0);
  badgeEl.textContent = S.unread > 99 ? '99+' : String(S.unread);
}

function requireLogin() {
  if (S.user) return true;
  toast(t('loginNeeded'));
  navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
  return false;
}

/* --------------------------------------------------------------- fragments */

/* The API may legitimately answer with an array, a placement group object
   ({ group_key, items: [] }), a paged envelope ({ items }) or null when the
   Admin has not configured anything yet. Every list consumer goes through
   asArray() so a shape change can never break rendering again. */
function asArray(value) {
  if (Array.isArray(value)) return value.filter((item) => item && typeof item === 'object');
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value.items)) return asArray(value.items);
  if (Array.isArray(value.data)) return asArray(value.data);
  if (Array.isArray(value.rows)) return asArray(value.rows);
  const nested = Object.values(value).filter((item) => Array.isArray(item));
  if (nested.length) return nested.flat().filter((item) => item && typeof item === 'object');
  return typeof value.id === 'string' ? [value] : [];
}

/* --------------------------------------------------------------- location */

/* The chosen area is a user preference, not a public fact: it lives in
   localStorage, is mirrored to the profile only when logged in, and is passed
   to list endpoints as ?location=. */
const LOC_STORE = 'skp_location';
const LOC_LEAF = ['area', 'union', 'ward'];
const LOC_ICON = { country: '🌏', division: '🏙️', district: '🏢', upazila: '🏘️', area: '📍', union: '📍', ward: '📍' };

function locationLabelText() {
  if (!S.location?.id) return t('allAreas');
  return S.location.label || t('allAreas');
}

function refreshLocationUi() {
  const label = $('#locationLabel');
  if (label) label.textContent = locationLabelText();
  const button = $('#locationSelect');
  if (button) {
    button.classList.toggle('has-location', Boolean(S.location?.id));
    button.title = S.location?.id ? `${t('areaFilter')}: ${locationLabelText()}` : t('allAreas');
  }
}

function locationChainLabel(chain) {
  const list = asArray(chain);
  return list.length ? L(list[list.length - 1], 'name') : '';
}

function activeLocationId() {
  return query('location') || S.location?.id || '';
}

function withLocation(params) {
  const id = activeLocationId();
  if (id) params.set('location', id);
  return params;
}

function loadLocationPref() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOC_STORE) || 'null');
    if (saved && typeof saved === 'object' && saved.id) {
      S.location = { id: saved.id, label: saved.label || '', chain: asArray(saved.chain), lat: null, lng: null };
    }
  } catch { /* storage disabled — fall back to the profile */ }
  if (!S.location.id && S.user?.location_id) {
    S.location = { id: S.user.location_id, label: S.user.location_label || '', chain: [], lat: null, lng: null };
  }
  const fromUrl = query('location');
  if (fromUrl && fromUrl !== S.location.id) {
    S.location = { id: fromUrl, label: '', chain: [], lat: null, lng: null };
    api(`/locations/path?id=${encodeURIComponent(fromUrl)}&lang=${S.lang}`)
      .then((data) => {
        S.location.chain = asArray(data.chain);
        S.location.label = locationChainLabel(S.location.chain) || fromUrl;
        refreshLocationUi();
      })
      .catch(() => {});
  }
  refreshLocationUi();
}

async function setLocation(pick, { silent = false } = {}) {
  if (!pick || !pick.id) {
    S.location = { id: null, label: '', chain: [], lat: null, lng: null };
  } else {
    let chain = asArray(pick.chain);
    if (!chain.length) {
      try {
        const data = await api(`/locations/path?id=${encodeURIComponent(pick.id)}&lang=${S.lang}`);
        chain = asArray(data.chain);
      } catch { chain = []; }
    }
    S.location = {
      id: pick.id,
      label: pick.label || locationChainLabel(chain) || L(pick, 'name') || '',
      chain,
      lat: pick.lat ?? null,
      lng: pick.lng ?? null,
    };
  }
  try {
    localStorage.setItem(LOC_STORE, JSON.stringify({ id: S.location.id, label: S.location.label, chain: S.location.chain }));
  } catch { /* storage disabled */ }
  refreshLocationUi();
  if (S.user) {
    api('/locations/select', {
      method: 'POST',
      body: { location_id: S.location.id, lat: S.location.lat, lng: S.location.lng },
    }).catch(() => {});
  }
  if (silent) return;
  const url = new URL(location.href);
  if (S.location.id) url.searchParams.set('location', S.location.id);
  else url.searchParams.delete('location');
  navigate(url.pathname + url.search, { replace: true });
}

function areaChip() {
  if (!S.location?.id) return '';
  return `<div class="row between area-bar">
      <span class="small"><strong>${esc(t('areaFilter'))}:</strong> ${esc(locationLabelText())}</span>
      <button class="btn btn-ghost btn-sm" type="button" data-open-area>${esc(t('changeArea'))}</button>
    </div>`;
}

async function openLocationPicker(opts = {}) {
  const onPick = typeof opts?.onPick === 'function' ? opts.onPick : null;
  let trail = [];
  let currentItems = [];
  let suggestion = null;
  let busy = false;

  const close = openModal({
    title: t('chooseArea'),
    body: `<div class="loc-picker">
        <div class="field"><input type="search" id="locSearchInput" autocomplete="off"
          placeholder="${esc(t('searchArea'))}" aria-label="${esc(t('searchArea'))}" /></div>
        <div class="loc-crumbs" id="locCrumbs"></div>
        <div class="loc-list" id="locList">${skeleton(3)}</div>
        <div id="locGpsBox"></div>
        <div class="row" style="gap:.4rem;margin-top:.6rem;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" type="button" data-loc-all>${esc(t('clearArea'))}</button>
          <button class="btn btn-ghost btn-sm" type="button" data-loc-gps>📍 ${esc(t('useMyLocation'))}</button>
        </div>
        <p class="small muted" style="margin:.5rem 0 0">${esc(t('gpsNote'))}</p>
      </div>`,
    onMount(modal, closeModal) {
      const list = modal.querySelector('#locList');
      const crumbs = modal.querySelector('#locCrumbs');
      const gpsBox = modal.querySelector('#locGpsBox');
      const searchInput = modal.querySelector('#locSearchInput');
      let searchTimer = null;

      const drawCrumbs = () => {
        const parts = [`<button type="button" data-crumb="-1">${esc(t('clearArea'))}</button>`]
          .concat(trail.map((node, i) => `<button type="button" data-crumb="${i}">${esc(node.name)}</button>`));
        crumbs.innerHTML = parts.join('<span class="sep">›</span>');
      };

      const rowHtml = (item, index) => `<button class="loc-row" type="button" data-loc="${index}">
          <span class="loc-ico">${LOC_ICON[item.type] || '📍'}</span>
          <span class="grow"><strong>${esc(L(item, 'name'))}</strong>
            <small class="muted">${esc(L(item, 'name_en') || item.name_en || '')}</small></span>
          <span class="loc-chev">›</span></button>`;

      const renderLevel = async () => {
        drawCrumbs();
        list.innerHTML = skeleton(3);
        try {
          const parent = trail.length ? trail[trail.length - 1] : null;
          const data = await api(`/locations/children${parent ? `?parent_id=${encodeURIComponent(parent.id)}` : ''}`);
          let items = asArray(data.items);
          /* A single root country (Bangladesh) opens itself automatically. */
          if (!parent && items.length === 1 && items[0].type === 'country') {
            trail = [{ id: items[0].id, name: L(items[0], 'name'), type: items[0].type }];
            return renderLevel();
          }
          currentItems = items;
          const pickParent = parent && parent.type !== 'country'
            ? `<button class="loc-row select-row" type="button" data-pick-parent>
                 <span class="loc-ico">✓</span>
                 <span class="grow"><strong>${esc(t('selectThisArea'))}</strong>
                   <small class="muted">${esc(parent.name)}</small></span></button>`
            : '';
          list.innerHTML = items.length
            ? pickParent + items.map(rowHtml).join('')
            : pickParent || emptyState('📍', t('emptyList'));
        } catch (error) {
          list.innerHTML = `<div class="notice danger small">${esc(errorText(error))}</div>`;
        }
      };

      const choose = async (pick) => {
        if (busy) return;
        if (onPick) {
          onPick(pick);
          closeModal();
          return;
        }
        busy = true;
        try {
          await setLocation(pick, { silent: true });
          toast(t('areaSelected'), 'ok');
          closeModal();
          const url = new URL(location.href);
          if (S.location.id) url.searchParams.set('location', S.location.id);
          else url.searchParams.delete('location');
          navigate(url.pathname + url.search, { replace: true });
        } finally {
          busy = false;
        }
      };

      const runGps = () => {
        if (!navigator.geolocation) { toast(t('gpsUnsupported'), 'err'); return; }
        gpsBox.innerHTML = `<div class="notice small">${esc(t('locating'))}</div>`;
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            try {
              const { latitude, longitude } = position.coords;
              const data = await api(`/locations/nearby?lat=${latitude}&lng=${longitude}`);
              const found = data.suggestion;
              if (!found) { gpsBox.innerHTML = `<div class="notice small">${esc(t('emptyList'))}</div>`; return; }
              suggestion = { ...found, lat: latitude, lng: longitude };
              gpsBox.innerHTML = `<div class="loc-suggest">
                  <strong>${esc(t('nearbyFound'))}</strong>
                  <p class="small muted">${esc(found.label || locationChainLabel(found.chain))}${found.distance_km != null ? ` · ${esc(String(found.distance_km))} km` : ''}</p>
                  <button class="btn btn-primary btn-sm" type="button" data-loc-confirm>${esc(t('selectThisArea'))}</button>
                </div>`;
            } catch (error) {
              gpsBox.innerHTML = `<div class="notice danger small">${esc(errorText(error))}</div>`;
            }
          },
          () => { gpsBox.innerHTML = `<div class="notice small">${esc(t('gpsDenied'))}</div>`; },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
        );
      };

      modal.addEventListener('click', (event) => {
        const pick = event.target.closest('[data-pick]');
        if (pick) { choose(currentItems[Number(pick.dataset.pick)]); return; }
        const row = event.target.closest('[data-loc]');
        if (row) {
          const item = currentItems[Number(row.dataset.loc)];
          if (!item) return;
          if (LOC_LEAF.includes(item.type)) { choose(item); return; }
          trail = [...trail, { id: item.id, name: L(item, 'name'), type: item.type }];
          searchInput.value = '';
          renderLevel();
          return;
        }
        if (event.target.closest('[data-pick-parent]')) {
          const parent = trail[trail.length - 1];
          if (parent) choose(parent);
          return;
        }
        const crumb = event.target.closest('[data-crumb]');
        if (crumb) {
          const level = Number(crumb.dataset.crumb);
          trail = level < 0 ? [] : trail.slice(0, level + 1);
          searchInput.value = '';
          renderLevel();
          return;
        }
        if (event.target.closest('[data-loc-all]')) { choose(null); return; }
        if (event.target.closest('[data-loc-gps]')) { runGps(); return; }
        if (event.target.closest('[data-loc-confirm]') && suggestion) { choose(suggestion); }
      });

      searchInput.addEventListener('input', () => {
        clearTimeout(searchTimer);
        const term = searchInput.value.trim();
        if (term.length < 2) { renderLevel(); return; }
        searchTimer = setTimeout(async () => {
          list.innerHTML = skeleton(2);
          try {
            const data = await api(`/locations/search?q=${encodeURIComponent(term)}&limit=20`);
            currentItems = asArray(data.items);
            list.innerHTML = currentItems.length
              ? currentItems.map((item, i) => `<button class="loc-row" type="button" data-pick="${i}">
                   <span class="loc-ico">${LOC_ICON[item.type] || '📍'}</span>
                   <span class="grow"><strong>${esc(item.label || L(item, 'name'))}</strong>
                     <small class="muted">${esc(L(item, 'name_en') || item.type || '')}</small></span></button>`).join('')
              : emptyState('🔍', t('emptyList'));
          } catch (error) {
            list.innerHTML = `<div class="notice danger small">${esc(errorText(error))}</div>`;
          }
        }, 260);
      });

      renderLevel();
    },
  });
  return close;
}

function heroHtml(banners) {
  const list = asArray(banners).filter((b) => b && b.is_active !== 0);
  if (!list.length) {
    return `<section class="section"><div class="hero"><div class="hero-empty">
      <div><h2>${esc(L(S.settings.brand, 'tagline') || 'Together We Grow...')}</h2>
      <p>${esc(L(S.settings.seo, 'description') || '')}</p></div></div></div></section>`;
  }
  const slides = list.map((banner) => `
    <div class="hero-slide">
      <img src="${esc(banner.image_url || '/assets/banner-hero.svg')}" alt="${esc(L(banner, 'title'))}" ${banner.image_url ? '' : 'data-fallback'}/>
      <div class="hero-copy">
        <h2>${esc(L(banner, 'title'))}</h2>
        ${L(banner, 'subtitle') ? `<p>${esc(L(banner, 'subtitle'))}</p>` : ''}
        ${(banner.target_url || banner.link_url) ? `<a class="btn btn-gold btn-sm" href="${esc(banner.target_url || banner.link_url)}" data-link>${esc(banner.cta_text || L(banner, 'button') || t('viewDetails'))}</a>` : ''}
      </div>
    </div>`).join('');
  const dots = list.map((_, i) => `<button data-dot="${i}" aria-label="slide ${i + 1}"></button>`).join('');
  return `<section class="section"><div class="hero" data-hero>
    <div class="hero-track">${slides}</div>
    <div class="hero-dots">${dots}</div></div></section>`;
}

function mountHero(root, interval) {
  const hero = root.querySelector('[data-hero]');
  if (!hero) return;
  const track = hero.querySelector('.hero-track');
  const dots = Array.from(hero.querySelectorAll('[data-dot]'));
  const count = track.children.length;
  if (count < 2) { dots.forEach((d) => d.remove()); return; }
  let index = 0;
  const go = (next) => {
    index = (next + count) % count;
    track.style.transform = `translateX(-${index * 100}%)`;
    dots.forEach((dot, i) => dot.classList.toggle('on', i === index));
  };
  go(0);
  dots.forEach((dot) => dot.addEventListener('click', () => go(Number(dot.dataset.dot))));
  const ms = Math.max(3000, Number(interval) || 5000);
  S.timers.push(setInterval(() => go(index + 1), ms));
}

function moduleCard(mod) {
  const key = mod.module_key;
  const enabled = mod.enabled !== false && mod.enabled !== 0;
  const route = MODULE_ROUTE[key] || mod.route || '/more';
  return `<a class="cat ${enabled ? '' : 'is-off'}" href="${esc(route)}" data-link>
    <span class="cat-ico">${esc(mod.icon || MODULE_ICON[key] || '•')}</span>
    <span>${esc(L(mod, 'label') || key)}</span>
  </a>`;
}

function productCard(product, badgeText) {
  const price = product.sale_price ?? product.price;
  const isDemo = product.is_demo === 1;
  return `<a class="product-card" href="/product/${product.id}" data-link>
    <div class="thumb">
      <img src="${esc(product.image_url || '/assets/placeholder.svg')}" alt="${esc(product.title)}" loading="lazy" />
      ${badgeText ? `<span class="pill gold badge-float">${esc(badgeText)}</span>` : isDemo ? `<span class="pill grey badge-float">${t('demoContent')}</span>` : ''}
    </div>
    <div class="body">
      <h3>${esc(product.title)}</h3>
      <span class="price">${money(price)}${product.sale_price ? `<s>${money(product.price)}</s>` : ''}</span>
      <small class="muted">${product.rating ? `${stars(product.rating)} ${Number(product.rating).toFixed(1)}` : ''}${product.sold_count ? ` · ${product.sold_count} ${t('sold')}` : ''}</small>
    </div></a>`;
}

function serviceCard(service) {
  return `<a class="svc-card" href="/services/${service.id}" data-link>
    <img src="${esc(service.image_url || '/assets/service.svg')}" alt="" loading="lazy" />
    <div class="grow">
      <strong class="nowrap">${esc(service.title)}</strong>
      <small>${esc(L(service, 'category') || service.category_en || '')}</small>
      <div class="row between"><span class="price">${money(service.starting_price)}</span>
      ${service.rating ? `<small class="muted">★ ${Number(service.rating).toFixed(1)}</small>` : ''}</div>
    </div></a>`;
}

function listingCard(listing) {
  const images = Array.isArray(listing.images) ? listing.images : [];
  return `<a class="product-card" href="/buy-sell/${listing.id}" data-link>
    <div class="thumb"><img src="${esc(images[0] || listing.image_url || '/assets/listing.svg')}" alt="${esc(listing.title)}" loading="lazy" />
      <span class="pill ${listing.status === 'active' ? 'ok' : 'warn'} badge-float">${esc(statusLabel(listing.status))}</span></div>
    <div class="body"><h3>${esc(listing.title)}</h3>
      <span class="price">${money(listing.asking_price)}</span>
      <small class="muted nowrap">${esc(listing.location || '')} · ${esc(listing.condition || '')}</small></div></a>`;
}

/* A section without content still shows a friendly next step instead of
   disappearing and making the homepage look broken. */
function emptySection(title, emoji, text, href, cta) {
  return `<section class="section">
    <div class="section-head"><div><h2>${esc(title)}</h2></div></div>
    <div class="empty">${emoji ? `<span class="emoji">${emoji}</span>` : ''}<p>${esc(text)}</p>
    ${href && cta ? `<a class="btn btn-ghost btn-sm mt" href="${esc(href)}" data-link>${esc(cta)}</a>` : ''}</div></section>`;
}

/* Banners may arrive as an array, a single object, or nothing at all.
   Anything unusable is skipped so one bad row cannot break the page. */
function bannerStrip(banners, fallbackImage = '/assets/banner-slim.svg') {
  const list = asArray(banners).filter((b) => b && typeof b === 'object' && b.is_active !== 0 && (b.image_url || L(b, 'title')));
  if (!list.length) return '';
  return list.map((b) => {
    const href = b.target_url || b.link_url || '';
    const img = `<img src="${esc(b.image_url || fallbackImage)}" alt="${esc(L(b, 'title'))}" style="border-radius:14px;margin-bottom:.5rem;width:100%;display:block" loading="lazy" />`;
    return href ? `<a href="${esc(href)}" data-link>${img}</a>` : img;
  }).join('');
}

function sectionHtml(section) {
  const title = L(section, 'title');
  const subtitle = L(section, 'subtitle');
  const items = asArray(section.items);
  const key = section.section_key;
  const head = (extra = '') => `<div class="section-head"><div><h2>${esc(title)}</h2>
    ${subtitle ? `<small class="muted">${esc(subtitle)}</small>` : ''}</div>${extra}</div>`;

  if (key === 'slim_ad') {
    const own = asArray(section.banners);
    const source = own.length ? own : asArray(S.bannerGroups?.slim_ad);
    const banners = source.filter((b) => b && b.is_active !== 0);
    if (!banners.length) return '';
    return `<section class="section">${banners.map((b) => `
      <a href="${esc(b.link_url || '#')}" data-link><img src="${esc(b.image_url || '/assets/banner-slim.svg')}" alt="${esc(L(b, 'title'))}" style="border-radius:14px;margin-bottom:.5rem;width:100%" /></a>`).join('')}</section>`;
  }
  if (key === 'special_offers' || key === 'hot_products') {
    const strip = key === 'special_offers' ? bannerStrip(asArray(section.banners)) : '';
    if (!items.length) {
      if (strip) return `<section class="section">${head()}<div>${strip}</div></section>`;
      return key === 'special_offers'
        ? emptySection(title, '🎁', t('noOffersYet'), '/shopping', t('browseShop'))
        : emptySection(title, '🛍️', t('noProductsYet'), '/shopping', t('browseShop'));
    }
    const link = key === 'special_offers' ? '/shopping?sort=price' : '/shopping?sort=popular';
    return `<section class="section">${head(`<a href="${link}" data-link>${t('viewAll')}</a>`)}
      ${strip ? `<div>${strip}</div>` : ''}
      <div class="grid two">${items.slice(0, 6).map((p) => productCard(p, key === 'special_offers' ? `-${Math.round(100 - ((p.sale_price || 0) / (p.price || 1)) * 100)}%` : '')).join('')}</div></section>`;
  }
  if (key === 'popular_services') {
    if (!items.length) return emptySection(title, '🛠️', t('noServicesYet'), '/services', t('browseServices'));
    return `<section class="section">${head(`<a href="/services" data-link>${t('viewAll')}</a>`)}
      <div class="grid two">${items.slice(0, 6).map(serviceCard).join('')}</div></section>`;
  }
  if (key === 'featured_businesses') {
    const strip = bannerStrip(asArray(section.banners));
    if (!items.length) {
      if (strip) return `<section class="section">${head()}<div>${strip}</div></section>`;
      return emptySection(title, '🏬', t('noShopsYet'), '/shopping', t('browseShop'));
    }
    return `<section class="section">${head()}${strip ? `<div>${strip}</div>` : ''}<div class="rail wide">${items.slice(0, 8).map((shop) => `
      <a class="card" href="/shopping?shop=${shop.id}" data-link style="display:block">
        <img src="${esc(shop.cover_url || '/assets/shop.svg')}" alt="" style="border-radius:10px;aspect-ratio:16/9;object-fit:cover" loading="lazy" />
        <strong style="display:block;margin-top:.4rem;font-size:.85rem">${esc(shop.name)}</strong>
        <small class="muted">${shop.product_count || 0} ${t('products')}</small>
      </a>`).join('')}</div></section>`;
  }
  if (key === 'cpa_promotions') {
    if (!items.length) return '';
    return `<section class="section">${head(`<a href="/cpa" data-link>${t('viewAll')}</a>`)}
      <div class="stack-list">${items.slice(0, 4).map((c) => `
        <a class="card row between" href="/campaigns/${c.id}" data-link>
          <div class="grow"><strong class="nowrap">${esc(c.title)}</strong>
          <small class="muted">${esc(c.payout_model === 'percent' ? `${c.commission}%` : money(c.commission))} ${t('commission')}</small></div>
          <span class="pill gold">${t('joinCampaign')}</span></a>`).join('')}</div></section>`;
  }
  if (!items.length) return '';
  return `<section class="section">${head()}<div class="grid two">${items.slice(0, 4).map(productCard).join('')}</div></section>`;
}

function mountProductActions(root) {
  root.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-add-cart]');
    if (!button) return;
    event.preventDefault();
    if (!requireLogin()) return;
    const productId = button.dataset.addCart;
    const qtyInput = root.querySelector('[data-qty-input]');
    const qty = qtyInput ? Math.max(1, Number(qtyInput.value) || 1) : 1;
    button.disabled = true;
    try {
      await api('/shop/cart/items', { method: 'POST', body: { product_id: productId, qty } });
      toast(t('added'), 'ok');
    } catch (error) {
      toast(errorText(error), 'err');
    } finally {
      button.disabled = false;
    }
  });
}

/* ------------------------------------------------------ install promotion */
/* Admin-controlled install sheet. It never invents installs or rewards: the
   button only fires the real browser prompt when Chrome offers it, otherwise
   it opens the configured link or shows manual instructions. */
function mountInstallPopup() {
  const cfg = S.settings?.install_popup;
  if (!cfg || typeof cfg !== 'object' || !cfg.enabled) return;
  if (document.body.dataset.installShown === '1') return;
  const repeatHours = Math.max(0, Number(cfg.repeat_after_hours) || 24);
  const lastSeen = Number(localStorage.getItem('skp_install_at') || 0);
  if (repeatHours > 0 && lastSeen && Date.now() - lastSeen < repeatHours * 3600 * 1000) return;
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
  });
  const delay = Math.max(1, Number(cfg.delay_seconds) || 3) * 1000;
  S.timers.push(setTimeout(() => {
    document.body.dataset.installShown = '1';
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (standalone) return;
    const title = L(cfg, 'title');
    const body = L(cfg, 'body');
    const note = Number(cfg.reward_coins) > 0 ? L(cfg, 'reward_note') : '';
    const sheet = document.createElement('div');
    sheet.className = 'install-pop';
    sheet.innerHTML = `<div class="install-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      ${cfg.image_url ? `<img src="${esc(cfg.image_url)}" alt="" />` : ''}
      <div class="grow">
        <strong>${esc(title)}</strong>
        <p class="small muted">${esc(body)}</p>
        ${note ? `<p class="small"><span class="pill gold">🪙</span> ${esc(note)}</p>` : ''}
        <div class="row gap-sm mt">
          <button class="btn btn-primary btn-sm" type="button" data-install>${esc(t('installNow'))}</button>
          <button class="btn btn-ghost btn-sm" type="button" data-install-close>${esc(t('installLater'))}</button>
        </div>
      </div></div>`;
    const close = () => {
      sheet.remove();
      localStorage.setItem('skp_install_at', String(Date.now()));
    };
    sheet.querySelector('[data-install-close]').addEventListener('click', close);
    sheet.querySelector('[data-install]').addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice.catch(() => null);
        deferredPrompt = null;
        if (choice && choice.outcome === 'accepted') {
          toast(S.lang === 'bn' ? 'ইনস্টল অনুরোধ পাঠানো হয়েছে।' : 'Install request sent.');
        }
        close();
        return;
      }
      if (cfg.install_url) {
        window.open(cfg.install_url, '_blank', 'noopener');
        close();
        return;
      }
      sheet.querySelector('.grow').insertAdjacentHTML('beforeend', `<p class="small muted">${esc(
        S.lang === 'bn'
          ? 'Chrome মেনু (⋮) → “Add to Home screen” চাপুন।'
          : 'Use the Chrome menu (⋮) → “Add to Home screen”.'
      )}</p>`);
    });
    document.body.appendChild(sheet);
    const visible = Number(cfg.visible_seconds) || 0;
    if (visible > 0) S.timers.push(setTimeout(close, visible * 1000));
  }, delay));
}

/* --------------------------------------------------------------- home view */

async function homeView() {
  /* The homepage must render even when /home is slow, broken or answers with an
     unexpected shape: fall back to the bootstrap payload, then to an empty
     homepage. A single bad section is skipped, never the whole page. */
  let sections = [];
  let homePayload = null;
  let homeError = null;
  try {
    const homeParams = new URLSearchParams();
    const homeLocation = activeLocationId();
    if (homeLocation) homeParams.set('location', homeLocation);
    const data = await api(`/home${homeParams.toString() ? `?${homeParams.toString()}` : ''}`);
    homePayload = data && typeof data === 'object' ? data : null;
    sections = asArray(data.sections);
  } catch (error) {
    homeError = error;
    sections = asArray(S.sections);
  }
  const heroSection = sections.find((s) => s && s.section_key === 'hero_slider');
  const heroBanners = asArray(heroSection?.banners);
  const banners = heroBanners.length
    ? heroBanners
    : asArray(homePayload?.banners?.hero ?? S.bannerGroups?.hero ?? S.banners);
  const catSection = sections.find((s) => s && s.section_key === 'main_categories');
  const catModules = asArray(catSection?.modules);
  const modules = (catModules.length ? catModules : asArray(S.modulesList)).filter((m) => m && m.enabled !== false && m.enabled !== 0);
  const interval = Number(heroSection?.config?.interval_seconds || heroSection?.config?.interval || 5000);

  let html = '';
  try {
    html = heroHtml(banners);
  } catch (error) {
    console.warn('[SKP] hero render failed', error);
    html = heroHtml([]);
  }
  if (homeError) {
    html += `<section class="section"><div class="card small muted">${esc(t('homePartial'))}</div></section>`;
  }
  html += areaChip();
  html += `<section class="section"><div class="section-head"><h2>${t('categories')}</h2></div>
    <div class="cat-grid">${modules.map(moduleCard).join('')}</div></section>`;
  for (const section of sections) {
    if (!section || section.section_key === 'hero_slider' || section.section_key === 'main_categories') continue;
    try {
      html += sectionHtml(section);
    } catch (error) {
      console.warn('[SKP] section render failed', section.section_key, error);
    }
  }
  html += `<section class="section"><div class="card center">
      <strong>${esc(S.settings.brand?.full_name || 'Shahin Khan Platform')}</strong>
      <p class="small muted">${esc(L(S.settings.brand, 'tagline') || 'Together We Grow...')}</p>
      <div class="chip-row" style="justify-content:center">
        <a class="chip" href="/pages/about" data-link>${t('about')}</a>
        <a class="chip" href="/pages/privacy" data-link>Privacy</a>
        <a class="chip" href="/pages/terms" data-link>Terms</a>
        <a class="chip" href="/support" data-link>${t('support')}</a>
      </div></div></section>`;

  return {
    html,
    mount(root) {
      mountHero(root, interval);
      mountProductActions(root);
      mountInstallPopup();
      root.addEventListener('click', (event) => {
        const add = event.target.closest('[data-quick-add]');
        if (add) { event.preventDefault(); }
      });
    },
  };
}

/* ----------------------------------------------------------- shopping view */

async function shoppingView() {
  const q = query('q');
  const category = query('category');
  const sort = query('sort') || 'newest';
  const page = Math.max(1, Number(query('page')) || 1);
  const params = new URLSearchParams({ limit: '12', page: String(page) });
  if (q) params.set('q', q);
  if (category) params.set('category', category);
  if (sort) params.set('sort', sort);
  withLocation(params);
  const data = await api(`/products?${params.toString()}`);
  const cats = await shoppingCategories();

  const chips = [`<a class="chip ${!category ? 'on' : ''}" href="/shopping" data-link>${t('all')}</a>`]
    .concat(cats.map((c) => `<a class="chip ${category === c.id ? 'on' : ''}" href="/shopping?category=${c.id}" data-link>${esc(L(c, 'name'))}</a>`))
    .join('');

  const sorts = [
    ['newest', t('newest')], ['price_asc', t('priceLow')], ['price_desc', t('priceHigh')],
  ].map(([key, label]) => `<a class="chip ${sort === key ? 'on' : ''}" href="/shopping?${new URLSearchParams({ ...(q ? { q } : {}), ...(category ? { category } : {}), sort: key }).toString()}" data-link>${label}</a>`).join('');

  const located = Boolean(activeLocationId());
  const body = data.items?.length
    ? `<div class="grid two">${data.items.map((p) => productCard(p)).join('')}</div>`
    : emptyState('🔍', located ? t('noAreaResults') : t('emptyList'),
        located ? `<button class="btn btn-ghost mt" type="button" data-clear-area>${t('widerArea')}</button>` : '');

  const pages = Number(data.pages) || 1;
  const pager = pages > 1 ? `<div class="row" style="justify-content:center;margin-top:1rem">
      ${page > 1 ? `<a class="btn btn-ghost btn-sm" href="?${new URLSearchParams({ ...(q ? { q } : {}), ...(category ? { category } : {}), sort, page: String(page - 1) })}" data-link>‹</a>` : ''}
      <span class="small muted">${page} / ${pages}</span>
      ${page < pages ? `<a class="btn btn-ghost btn-sm" href="?${new URLSearchParams({ ...(q ? { q } : {}), ...(category ? { category } : {}), sort, page: String(page + 1) })}" data-link>›</a>` : ''}
    </div>` : '';

  return {
    title: q ? `${q}` : t('products'),
    html: `<div class="section-head"><h1>${q ? esc(q) : t('products')}</h1><span class="small muted">${data.total || 0} ${t('results')}</span></div>
      ${areaChip()}
      <div class="chip-row mb">${chips}</div>
      <div class="chip-row mb">${sorts}</div>
      ${body}${pager}`,
    mount: mountProductActions,
  };
}

let categoryCache = null;
async function shoppingCategories() {
  if (categoryCache) return categoryCache;
  const data = await api('/home');
  const section = (data.sections || []).find((s) => s.section_key === 'main_categories');
  const tree = section?.categories?.shopping || [];
  categoryCache = Array.isArray(tree) ? tree : [];
  return categoryCache;
}

/* ------------------------------------------------------------ product view */

async function productView([id]) {
  const data = await api(`/products/${id}`);
  const product = data.product;
  const variants = data.variants || [];
  const reviews = data.reviews || [];
  const images = (product.images?.length ? product.images : [product.image_url]).filter(Boolean);
  const price = product.sale_price ?? product.price;
  const out = Number(product.stock_qty) <= 0;
  const variantHtml = variants.length ? `<div class="field"><label>${S.lang === 'bn' ? 'ভ্যারিয়েন্ট' : 'Variant'}</label>
      <select data-variant>${variants.map((v) => `<option value="${v.id}">${esc(v.name)} — ${money(v.price)}</option>`).join('')}</select></div>` : '';
  const gallery = images.length > 1 ? `<div class="rail" style="margin-top:.5rem">${images.map((src) => `
      <img src="${esc(src)}" alt="" style="flex:0 0 64px;height:64px;border-radius:10px;object-fit:cover;border:1px solid var(--line)" />`).join('')}</div>` : '';

  return {
    title: product.title,
    html: `<div class="grid two" style="align-items:start">
      <div class="card flush"><img src="${esc(images[0] || '/assets/placeholder.svg')}" alt="${esc(product.title)}" style="aspect-ratio:1/1;object-fit:cover;width:100%" />${gallery}</div>
      <div>
        <div class="row between"><span class="pill ${product.is_demo ? 'grey' : 'ok'}">${product.is_demo ? t('demoContent') : esc(L(product, 'status') || statusLabel(product.status))}</span>
          ${product.rating ? `<span class="small">${stars(product.rating)} ${Number(product.rating).toFixed(1)} (${product.rating_count || 0})</span>` : ''}</div>
        <h1 class="mt">${esc(product.title)}</h1>
        <div class="row" style="gap:.5rem"><span class="price" style="font-size:1.4rem">${money(price)}</span>
          ${product.sale_price ? `<s class="muted">${money(product.price)}</s>` : ''}</div>
        <p class="muted small">${esc(product.description || '')}</p>
        ${product.brand ? `<div class="kv"><span>${S.lang === 'bn' ? 'ব্র্যান্ড' : 'Brand'}</span><strong>${esc(product.brand)}</strong></div>` : ''}
        <div class="kv"><span>${S.lang === 'bn' ? 'স্টক' : 'Stock'}</span><strong>${out ? t('outOfStock') : product.stock_qty}</strong></div>
        ${variantHtml}
        <div class="field"><label>${t('quantity')}</label>
          <input type="number" min="1" max="${Math.max(1, Number(product.stock_qty) || 1)}" value="1" data-qty-input /></div>
        <div class="form-actions">
          <button class="btn btn-primary" data-add-cart="${product.id}" ${out ? 'disabled' : ''}>${t('addToCart')}</button>
          <a class="btn btn-gold" href="/cart" data-link>${t('cart')}</a>
        </div>
        <div class="notice mt small">${esc(L(S.settings.contact, 'support_hours') || '')}</div>
      </div></div>
      <section class="section mt">
        <div class="section-head"><h2>${t('reviews')}</h2><span class="small muted">${reviews.length}</span></div>
        ${reviews.length ? `<div class="stack-list">${reviews.map((r) => `<div class="card">
            <div class="row between"><strong class="small">${esc(r.reviewer_name || 'Customer')}</strong><span class="small">${stars(r.rating)}</span></div>
            <p class="small muted" style="margin:.3rem 0 0">${esc(r.comment || '')}</p></div>`).join('')}</div>`
          : `<div class="card">${emptyState('⭐', t('noReviews'))}
              ${S.user ? `<button class="btn btn-ghost btn-block" data-review="${product.id}">${t('writeReview')}</button>` : ''}</div>`}
      </section>`,
    mount(root) {
      mountProductActions(root);
      const reviewBtn = root.querySelector('[data-review]');
      if (reviewBtn) reviewBtn.addEventListener('click', () => reviewModal('product', product.id));
      const variant = root.querySelector('[data-variant]');
      if (variant) {
        variant.addEventListener('change', () => {
          const chosen = variants.find((v) => v.id === variant.value);
          if (chosen) root.querySelector('[data-add-cart]')?.setAttribute('data-add-cart', product.id);
        });
      }
    },
  };
}

function reviewModal(targetType, targetId) {
  openModal({
    title: t('writeReview'),
    body: `<form id="reviewForm">
      <div class="field"><label>${S.lang === 'bn' ? 'রেটিং' : 'Rating'}</label>
        <select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${'★'.repeat(n)}</option>`).join('')}</select></div>
      <div class="field"><label>${t('message')}</label><textarea name="comment" maxlength="1000"></textarea></div>
      <button class="btn btn-primary btn-block" type="submit">${t('submit')}</button></form>`,
    onMount(modal, close) {
      modal.querySelector('#reviewForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.target;
        try {
          await api('/shop/reviews', {
            method: 'POST',
            body: {
              target_type: targetType,
              target_id: targetId,
              rating: Number(form.rating.value),
              comment: form.comment.value,
            },
          });
          close();
          toast(t('saved'), 'ok');
          render();
        } catch (error) { toast(errorText(error), 'err'); }
      });
    },
  });
}

/* --------------------------------------------------------------- cart view */

async function cartView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const cart = await api('/shop/cart');
  if (!cart.items?.length) {
    return { title: t('cart'), html: `<div class="card">${emptyState('🛒', t('cartEmpty'),
      `<a class="btn btn-primary" href="/shopping" data-link>${t('continueShopping')}</a>`)}</div>` };
  }
  const items = cart.items.map((item) => `<div class="list-item">
      <img class="thumb-sm" src="${esc(item.image_url || '/assets/placeholder.svg')}" alt="" />
      <div class="grow">
        <strong class="small nowrap">${esc(item.title)}</strong>
        <div class="small muted">${money(item.unit_price)} × ${item.qty}</div>
        <div class="row" style="gap:.3rem;margin-top:.25rem">
          <button class="btn btn-ghost btn-sm" data-qty="${item.id}" data-delta="-1">−</button>
          <span class="small">${item.qty}</span>
          <button class="btn btn-ghost btn-sm" data-qty="${item.id}" data-delta="1">+</button>
          <button class="btn btn-ghost btn-sm" data-remove="${item.id}">${t('remove')}</button>
        </div>
      </div>
      <strong class="small">${money(item.subtotal)}</strong></div>`).join('');

  return {
    title: t('cart'),
    html: `<h1>${t('cart')}</h1>
      <div class="card flush">${items}</div>
      <div class="card mt">
        <div class="kv"><span>${t('subtotal')}</span><strong>${money(cart.subtotal)}</strong></div>
        <div class="kv"><span>${t('delivery')}</span><strong>${money(cart.delivery_fee)}</strong></div>
        <div class="kv total-row"><span>${t('total')}</span><strong>${money(cart.total)}</strong></div>
        <a class="btn btn-primary btn-block mt" href="/checkout" data-link>${t('checkout')}</a>
        <a class="btn btn-ghost btn-block mt" href="/shopping" data-link>${t('continueShopping')}</a>
      </div>`,
    mount(root) {
      root.addEventListener('click', async (event) => {
        const qtyBtn = event.target.closest('[data-qty]');
        const removeBtn = event.target.closest('[data-remove]');
        if (!qtyBtn && !removeBtn) return;
        try {
          if (qtyBtn) {
            const row = qtyBtn.closest('.list-item');
            const current = Number(row.querySelectorAll('.small')[1]?.textContent || 1);
            const next = Math.max(0, current + Number(qtyBtn.dataset.delta));
            await api(`/shop/cart/items/${qtyBtn.dataset.qty}`, { method: 'PATCH', body: { qty: next } });
          } else {
            await api(`/shop/cart/items/${removeBtn.dataset.remove}`, { method: 'DELETE' });
          }
          render();
        } catch (error) { toast(errorText(error), 'err'); }
      });
    },
  };
}

/* ----------------------------------------------------------- checkout view */

async function checkoutView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const preview = await api('/shop/orders/preview', { method: 'POST', body: {} });
  if (!preview.items?.length) {
    return { title: t('checkout'), html: `<div class="card">${emptyState('🛒', t('cartEmpty'),
      `<a class="btn btn-primary" href="/shopping" data-link>${t('continueShopping')}</a>`)}</div>` };
  }
  const methods = S.paymentMethods.length ? S.paymentMethods : [];
  const methodHtml = methods.length ? methods.map((m, i) => `
      <label class="check"><input type="radio" name="payment_method" value="${esc(m.method_key)}" ${i === 0 ? 'checked' : ''} />
        <span>${esc(L(m, 'label') || m.method_key)}${m.kind === 'manual' ? `<small class="muted"> · ${S.lang === 'bn' ? 'ম্যানুয়াল যাচাই' : 'manual verification'}</small>` : ''}</span></label>`).join('')
    : `<div class="notice warn">${S.lang === 'bn' ? 'কোনো পেমেন্ট পদ্ধতি চালু নেই। অ্যাডমিন প্যানেল থেকে যোগ করুন।' : 'No payment method is enabled. Add one from the admin panel.'}</div>`;

  return {
    title: t('checkout'),
    html: `<h1>${t('checkout')}</h1>
      <div class="card">
        <h3>${t('deliveryAddress')}</h3>
        <div id="addressSlot">${addressPreviewHtml()}</div>
        <button class="btn btn-ghost btn-sm mt" data-edit-address>${t('addAddress')}</button>
      </div>
      <div class="card">
        <h3>${t('paymentMethod')}</h3>
        <form id="checkoutForm">
          <div class="col">${methodHtml}</div>
          <div class="field mt"><label>${t('coupon')}</label>
            <div class="row"><input name="coupon_code" placeholder="SKP10" class="grow" />
              <button class="btn btn-ghost btn-sm" type="button" data-apply-coupon>${t('apply')}</button></div></div>
          <div class="field"><label>${t('orderNote')}</label><textarea name="note" maxlength="500"></textarea></div>
          <div class="kv"><span>${t('subtotal')}</span><strong>${money(preview.subtotal)}</strong></div>
          <div class="kv"><span>${t('delivery')}</span><strong>${money(preview.delivery_fee)}</strong></div>
          <div class="kv" id="discountRow"><span>${t('discount')}</span><strong>${money(preview.discount || 0)}</strong></div>
          <div class="kv total-row"><span>${t('total')}</span><strong id="grandTotal">${money(preview.total)}</strong></div>
          <button class="btn btn-primary btn-block mt" type="submit" ${methods.length ? '' : 'disabled'}>${t('placeOrder')}</button>
        </form>
      </div>`,
    mount(root) {
      const form = root.querySelector('#checkoutForm');
      root.querySelector('[data-edit-address]')?.addEventListener('click', () => addressModal(() => render()));
      root.querySelector('[data-apply-coupon]')?.addEventListener('click', async () => {
        try {
          const result = await api('/shop/orders/preview', { method: 'POST', body: { coupon_code: form.coupon_code.value.trim() } });
          root.querySelector('#grandTotal').textContent = money(result.total);
          root.querySelector('#discountRow strong').textContent = money(result.discount || 0);
          toast(t('saved'), 'ok');
        } catch (error) { toast(errorText(error), 'err'); }
      });
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        try {
          const chosen = form.querySelector('input[name="payment_method"]:checked');
          const result = await api('/shop/orders', {
            method: 'POST',
            body: {
              payment_method: chosen?.value,
              coupon_code: form.coupon_code.value.trim() || undefined,
              note: form.note.value.trim() || undefined,
            },
          });
          toast(t('orderPlaced'), 'ok');
          navigate(`/orders/${result.order.id}`);
        } catch (error) {
          if (error.code === 'address_required' || error.code === 'onboarding_required') {
            addressModal(() => render());
            toast(S.lang === 'bn' ? 'প্রথমে ডেলিভারি ঠিকানা যোগ করুন।' : 'Add a delivery address first.', 'err');
          } else {
            toast(errorText(error), 'err');
          }
          submit.disabled = false;
        }
      });
    },
  };
}

/* A location field inside any form: the picker writes the chosen id into a
   hidden input, so the same markup works for addresses, listings and services. */
function locationFieldHtml(label) {
  const has = Boolean(S.location?.id);
  return `<div class="field" data-locfield>
    <label>${esc(label || t('areaFilter'))}</label>
    <button class="btn btn-ghost btn-block loc-pick" type="button" data-locfield-pick>
      <span data-locfield-label>${esc(has ? locationLabelText() : t('chooseArea'))}</span>
    </button>
    <input type="hidden" name="location_id" value="${esc(S.location?.id || '')}" />
  </div>`;
}

function addressPreviewHtml() {
  const latest = S.onboarding?.address;
  if (!latest) {
    return `<div class="notice warn">${t('noAddressYet')}</div>`;
  }
  const data = latest.data || latest;
  return `<div class="small">
    <strong>${esc(data.recipient || '')}</strong> · ${esc(data.phone || '')}<br/>
    ${esc([data.street, data.area, data.thana, data.district, data.division].filter(Boolean).join(', '))}</div>`;
}

async function addressModal(onSaved) {
  const data = await api('/onboarding/forms/address');
  const fields = (data.form.fields || []).filter((f) => f.is_active !== 0);
  const values = data.values || {};
  openModal({
    title: t('deliveryAddress'),
    body: `<form id="addressForm" novalidate>${fields.map((f) => fieldHtml(f, values[f.field_key])).join('')}
      ${locationFieldHtml(t('deliveryAddress'))}
      <button class="btn btn-primary btn-block" type="submit">${t('save')}</button></form>`,
    onMount(modal, close) {
      bindForm(modal.querySelector('#addressForm'), 'address', (result) => {
        close();
        toast(t('formSaved'), 'ok');
        if (result?.onboarding) S.onboarding = result.onboarding;
        onSaved?.();
      });
    },
  });
}

/* --------------------------------------------------------------- orders */

async function ordersView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const data = await api('/shop/orders?limit=20');
  const items = data.items || [];
  return {
    title: t('myOrders'),
    html: `<h1>${t('myOrders')}</h1>
      ${items.length ? `<div class="stack-list">${items.map((order) => `
        <a class="card" href="/orders/${order.id}" data-link>
          <div class="row between"><strong class="small">${esc(order.order_number)}</strong>${badge(order.status)}</div>
          <div class="row between mt"><small class="muted">${fmtDate(order.created_at)} · ${order.item_count || 0} ${t('items')}</small>
            <strong>${money(order.total)}</strong></div>
        </a>`).join('')}</div>` : `<div class="card">${emptyState('📦', t('noOrders'),
        `<a class="btn btn-primary" href="/shopping" data-link>${t('continueShopping')}</a>`)}</div>`}`,
  };
}

async function orderView([id]) {
  if (!requireLogin()) return { html: skeleton(2) };
  const data = await api(`/shop/orders/${id}`);
  const order = data.order;
  const items = data.items || [];
  const events = data.events || [];
  const address = order.address_snapshot || {};
  const actions = [];
  if (['pending', 'confirmed'].includes(order.status) && data.role === 'buyer') {
    actions.push(`<button class="btn btn-danger btn-sm" data-status="cancelled">${t('cancelOrder')}</button>`);
  }
  if (order.status === 'delivered' && data.role === 'buyer') {
    actions.push(`<button class="btn btn-ghost btn-sm" data-status="refund_requested">${t('requestRefund')}</button>`);
    actions.push(`<button class="btn btn-ghost btn-sm" data-review-order>${t('writeReview')}</button>`);
  }
  if (data.role === 'seller' || data.role === 'admin') {
    const flow = { pending: ['confirmed', 'cancelled'], confirmed: ['processing', 'cancelled'], processing: ['shipped', 'cancelled'], shipped: ['delivered'] }[order.status] || [];
    flow.forEach((next) => actions.push(`<button class="btn btn-ghost btn-sm" data-status="${next}">${statusLabel(next)}</button>`));
  }

  return {
    title: order.order_number,
    html: `<div class="row between"><h1 style="margin:0">${esc(order.order_number)}</h1>${badge(order.status)}</div>
      <div class="card mt">
        <h3>${t('items')}</h3>
        ${items.map((item) => `<div class="list-item" style="padding-left:0;padding-right:0">
          <img class="thumb-sm" src="${esc(item.image_url || '/assets/placeholder.svg')}" alt="" />
          <div class="grow"><strong class="small nowrap">${esc(item.title)}</strong>
            <div class="small muted">${money(item.unit_price)} × ${item.qty}</div></div>
          <strong class="small">${money(item.subtotal)}</strong></div>`).join('')}
        <div class="kv"><span>${t('subtotal')}</span><strong>${money(order.subtotal)}</strong></div>
        <div class="kv"><span>${t('delivery')}</span><strong>${money(order.delivery_fee)}</strong></div>
        ${order.discount ? `<div class="kv"><span>${t('discount')}</span><strong>− ${money(order.discount)}</strong></div>` : ''}
        <div class="kv total-row"><span>${t('total')}</span><strong>${money(order.total)}</strong></div>
      </div>
      <div class="card">
        <h3>${t('deliveryAddress')}</h3>
        <div class="small">${esc(address.recipient || '')} · ${esc(address.phone || '')}<br/>
          ${esc([address.street, address.area, address.thana, address.district, address.division].filter(Boolean).join(', '))}</div>
        <div class="kv mt"><span>${t('paymentMethod')}</span><strong>${esc(order.payment_method || '')}</strong></div>
        <div class="kv"><span>${t('status')}</span><strong>${esc(statusLabel(order.payment_status))}</strong></div>
      </div>
      <div class="card">
        <h3>${t('timeline')}</h3>
        <div class="stack-list">${events.map((event) => `<div class="row between small">
          <span>${esc(statusLabel(event.status))}${event.note ? ` · ${esc(event.note)}` : ''}</span>
          <span class="muted tiny">${fmtDate(event.created_at, true)}</span></div>`).join('')}</div>
      </div>
      ${actions.length ? `<div class="card"><div class="row wrap">${actions.join('')}</div></div>` : ''}`,
    mount(root) {
      root.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-status]');
        const review = event.target.closest('[data-review-order]');
        if (review) {
          items[0] && reviewModal('product', items[0].product_id);
          return;
        }
        if (!button) return;
        try {
          await api(`/shop/orders/${order.id}/status`, { method: 'POST', body: { status: button.dataset.status } });
          toast(t('saved'), 'ok');
          render();
        } catch (error) { toast(errorText(error), 'err'); }
      });
    },
  };
}

/* --------------------------------------------------------------- services */

async function servicesView() {
  const q = query('q');
  const params = new URLSearchParams({ limit: '12' });
  if (q) params.set('q', q);
  withLocation(params);
  const data = await api(`/services?${params.toString()}`);
  const items = data.items || [];
  return {
    title: t('services'),
    html: `<div class="section-head"><h1>${t('services')}</h1><span class="small muted">${data.total || 0}</span></div>
      ${areaChip()}
      ${items.length ? `<div class="grid two">${items.map(serviceCard).join('')}</div>`
        : `<div class="card">${emptyState('🛠️', activeLocationId() ? t('noAreaResults') : t('emptyList'),
            activeLocationId() ? `<button class="btn btn-ghost mt" type="button" data-clear-area>${t('widerArea')}</button>` : '')}</div>`}
      <div class="card mt"><h3>${S.lang === 'bn' ? 'সেবা প্রদান করতে চান?' : 'Want to offer a service?'}</h3>
        <p class="small muted">${S.lang === 'bn' ? 'প্রোভাইডার হিসেবে আবেদন করুন এবং আপনার সেবা যোগ করুন।' : 'Apply as a provider and publish your services.'}</p>
        <a class="btn btn-primary btn-sm" href="/provider" data-link>${t('provider')}</a></div>`,
  };
}

async function serviceView([id]) {
  const data = await api(`/services/${id}`);
  const service = data.service;
  const provider = data.provider || {};
  const reviews = data.reviews || [];
  return {
    title: service.title,
    html: `<div class="card">
        <div class="row between"><span class="pill">${esc(L(service, 'category') || '')}</span>
          ${service.rating ? `<span class="small">${stars(service.rating)} ${Number(service.rating).toFixed(1)}</span>` : ''}</div>
        <h1 class="mt">${esc(service.title)}</h1>
        <div class="price" style="font-size:1.3rem">${money(service.starting_price)} <small class="muted">/ ${esc(service.price_unit || 'job')}</small></div>
        <p class="muted small">${esc(service.description || '')}</p>
        <div class="kv"><span>${S.lang === 'bn' ? 'প্রোভাইডার' : 'Provider'}</span><strong>${esc(provider.full_name || '')}</strong></div>
        <div class="kv"><span>${S.lang === 'bn' ? 'এলাকা' : 'Service area'}</span><strong>${esc(service.service_area || '')}</strong></div>
      </div>
      <div class="card">
        <h3>${t('bookNow')}</h3>
        <form id="bookingForm">
          <div class="field"><label>${t('bookingDate')} <span class="req">*</span></label>
            <input type="datetime-local" name="requested_at" required /></div>
          <div class="field"><label>${t('address')} <span class="req">*</span></label>
            <textarea name="address" required maxlength="400"></textarea></div>
          <div class="field"><label>${t('description')}</label><textarea name="description" maxlength="1000"></textarea></div>
          ${locationFieldHtml(S.lang === 'bn' ? 'সেবার এলাকা' : 'Service area')}
          <button class="btn btn-primary btn-block" type="submit">${t('bookNow')}</button>
        </form>
      </div>
      <div class="card"><h3>${t('reviews')}</h3>
        ${reviews.length ? reviews.map((r) => `<div class="kv"><span>${stars(r.rating)} ${esc(r.comment || '')}</span><small class="muted">${esc(r.reviewer_name || '')}</small></div>`).join('') : `<p class="small muted">${t('noReviews')}</p>`}
      </div>`,
    mount(root) {
      root.querySelector('#bookingForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!requireLogin()) return;
        const form = event.target;
        try {
          await api('/mkt/bookings', {
            method: 'POST',
            body: {
              service_id: service.id,
              requested_at: form.requested_at.value,
              address: form.address.value.trim(),
              location_id: form.location_id?.value || null,
              description: form.description.value.trim(),
            },
          });
          toast(t('bookingRequested'), 'ok');
          navigate('/bookings');
        } catch (error) { toast(errorText(error), 'err'); }
      });
    },
  };
}

async function providerView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const data = await api('/mkt/provider/summary');
  const services = data.services || [];
  return {
    title: t('provider'),
    html: `<h1>${t('provider')}</h1>
      <div class="stat-grid">
        <div class="stat"><small>${t('myServices')}</small><strong>${services.length}</strong></div>
        <div class="stat"><small>${t('bookings')}</small><strong>${data.stats?.total || 0}</strong></div>
        <div class="stat"><small>${t('pending')}</small><strong>${data.stats?.pending || 0}</strong></div>
        <div class="stat"><small>${t('completed')}</small><strong>${data.stats?.completed || 0}</strong></div>
      </div>
      <div class="card mt"><h3>${t('addProduct').replace(t('products'), t('services'))}</h3>
        <form id="serviceForm">
          <div class="field"><label>${t('name')} <span class="req">*</span></label><input name="title" required maxlength="160" /></div>
          <div class="field"><label>${t('price')} <span class="req">*</span></label><input name="starting_price" type="number" min="0" step="1" required /></div>
          <div class="field"><label>${S.lang === 'bn' ? 'মূল্য একক' : 'Price unit'}</label>
            <select name="price_unit"><option value="job">job</option><option value="hour">hour</option><option value="day">day</option><option value="visit">visit</option></select></div>
          <div class="field"><label>${S.lang === 'bn' ? 'ক্যাটাগরি আইডি' : 'Category ID'}</label><input name="category_id" /></div>
          <div class="field"><label>${S.lang === 'bn' ? 'এলাকা' : 'Service area'}</label><input name="service_area" /></div>
          ${locationFieldHtml(S.lang === 'bn' ? 'সেবা এলাকা' : 'Service area')}
          <div class="field"><label>${t('description')}</label><textarea name="description"></textarea></div>
          <button class="btn btn-primary btn-block" type="submit">${t('save')}</button>
        </form></div>
      <div class="card"><h3>${t('myServices')}</h3>
        ${services.length ? services.map((s) => `<div class="list-item"><div class="grow"><strong class="small">${esc(s.title)}</strong>
          <div class="small muted">${money(s.starting_price)} · ${esc(s.status)}</div></div>${badge(s.status)}</div>`).join('')
          : `<p class="small muted">${t('emptyList')}</p>`}</div>`,
    mount(root) {
      root.querySelector('#serviceForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.target;
        try {
          await api('/mkt/provider/services', {
            method: 'POST',
            body: {
              title: form.title.value.trim(),
              starting_price: Math.round(Number(form.starting_price.value || 0) * 100),
              price_unit: form.price_unit.value,
              category_id: form.category_id.value.trim() || undefined,
              service_area: form.service_area.value.trim(),
              location_id: form.location_id?.value || null,
              description: form.description.value.trim(),
            },
          });
          toast(t('saved'), 'ok');
          render();
        } catch (error) {
          if (error.code === 'onboarding_required') {
            onboardingModal(error.data?.form_key || 'provider_application', () => render());
          } else toast(errorText(error), 'err');
        }
      });
    },
  };
}

async function bookingsView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const asProvider = query('as') === 'provider';
  const data = await api(`/mkt/bookings${asProvider ? '?as=provider' : ''}`);
  const items = data.items || [];
  return {
    title: t('bookings'),
    html: `<div class="row between"><h1>${t('bookings')}</h1>
        <a class="btn btn-ghost btn-sm" href="/bookings${asProvider ? '' : '?as=provider'}" data-link>
          ${asProvider ? (S.lang === 'bn' ? 'গ্রাহক হিসেবে' : 'As customer') : (S.lang === 'bn' ? 'প্রোভাইডার হিসেবে' : 'As provider')}</a></div>
      ${items.length ? `<div class="stack-list">${items.map((b) => `<div class="card">
        <div class="row between"><strong class="small">${esc(b.booking_no)}</strong>${badge(b.status)}</div>
        <div class="small muted mt">${esc(b.service_title || '')} · ${esc(b.counterpart_name || '')}</div>
        <div class="row between mt"><small class="muted">${fmtDate(b.requested_at, true)}</small><strong>${money(b.final_price || b.quoted_price)}</strong></div>
        <div class="row wrap mt">
          ${(asProvider && b.status === 'requested') ? `<button class="btn btn-ghost btn-sm" data-booking="${b.id}" data-next="accepted">${statusLabel('accepted')}</button>` : ''}
          ${(asProvider && b.status === 'accepted') ? `<button class="btn btn-ghost btn-sm" data-booking="${b.id}" data-next="in_progress">${statusLabel('in_progress')}</button>` : ''}
          ${(asProvider && b.status === 'in_progress') ? `<button class="btn btn-ghost btn-sm" data-booking="${b.id}" data-next="completed">${statusLabel('completed')}</button>` : ''}
          ${(!asProvider && ['requested', 'accepted'].includes(b.status)) ? `<button class="btn btn-ghost btn-sm" data-booking="${b.id}" data-next="cancelled">${statusLabel('cancelled')}</button>` : ''}
        </div></div>`).join('')}</div>` : `<div class="card">${emptyState('📅', t('emptyList'))}</div>`}`,
    mount(root) {
      root.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-booking]');
        if (!button) return;
        try {
          await api(`/mkt/bookings/${button.dataset.booking}/status`, { method: 'POST', body: { status: button.dataset.next } });
          toast(t('saved'), 'ok');
          render();
        } catch (error) { toast(errorText(error), 'err'); }
      });
    },
  };
}

/* ------------------------------------------------------------ buy and sell */

async function listingsView() {
  const q = query('q');
  const params = new URLSearchParams({ limit: '12' });
  if (q) params.set('q', q);
  withLocation(params);
  const data = await api(`/listings?${params.toString()}`);
  const items = data.items || [];
  return {
    title: t('buySell'),
    html: `<div class="row between"><h1>${t('buySell')}</h1>
        <a class="btn btn-primary btn-sm" href="/sell" data-link>${t('sellItem')}</a></div>
      ${areaChip()}
      ${items.length ? `<div class="grid two">${items.map(listingCard).join('')}</div>`
        : `<div class="card">${emptyState('🏷️', activeLocationId() ? t('noAreaResults') : t('emptyList'), `<a class="btn btn-primary mt" href="/sell" data-link>${t('sellItem')}</a>`)}</div>`}`,
  };
}

async function listingView([id]) {
  const data = await api(`/listings/${id}`);
  const listing = data.listing || data;
  const images = Array.isArray(listing.images) ? listing.images : [];
  const owner = data.owner || {};
  return {
    title: listing.title,
    html: `<div class="card flush"><img src="${esc(images[0] || '/assets/listing.svg')}" alt="${esc(listing.title)}" style="aspect-ratio:4/3;object-fit:cover;width:100%" /></div>
      ${images.length > 1 ? `<div class="rail mt">${images.map((src) => `<img src="${esc(src)}" alt="" style="flex:0 0 72px;height:72px;border-radius:10px;object-fit:cover" />`).join('')}</div>` : ''}
      <div class="card mt">
        <div class="row between"><span class="pill ${listing.status === 'active' ? 'ok' : 'warn'}">${esc(statusLabel(listing.status))}</span>
          ${listing.negotiable ? `<span class="pill gold">${t('negotiable')}</span>` : ''}</div>
        <h1 class="mt">${esc(listing.title)}</h1>
        <div class="price" style="font-size:1.4rem">${money(listing.asking_price)}</div>
        <p class="muted small">${esc(listing.description || '')}</p>
        <div class="kv"><span>${t('condition')}</span><strong>${esc(listing.condition || '')}</strong></div>
        <div class="kv"><span>${t('location')}</span><strong>${esc(listing.location || '')}</strong></div>
        <div class="kv"><span>${t('postedBy')}</span><strong>${esc(owner.full_name || 'SKP user')}</strong></div>
        ${listing.contact_pref && listing.contact_pref !== 'chat' && owner.phone ? `<div class="kv"><span>${t('phone')}</span><strong>${esc(owner.phone)}</strong></div>` : ''}
        <div class="form-actions mt">
          <button class="btn btn-ghost" data-report>${t('reportListing')}</button>
          <a class="btn btn-primary" href="/support" data-link>${t('support')}</a>
        </div>
      </div>`,
    mount(root) {
      root.querySelector('[data-report]')?.addEventListener('click', () => {
        if (!requireLogin()) return;
        openModal({
          title: t('reportListing'),
          body: `<form id="reportForm"><div class="field"><label>${t('message')}</label>
            <textarea name="reason" required maxlength="500"></textarea></div>
            <button class="btn btn-primary btn-block" type="submit">${t('send')}</button></form>`,
          onMount(modal, close) {
            modal.querySelector('#reportForm').addEventListener('submit', async (event) => {
              event.preventDefault();
              try {
                await api('/mkt/reports', {
                  method: 'POST',
                  body: { target_type: 'listing', target_id: listing.id, reason: event.target.reason.value.trim() },
                });
                close();
                toast(t('requestSent'), 'ok');
              } catch (error) { toast(errorText(error), 'err'); }
            });
          },
        });
      });
    },
  };
}

async function sellView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const cats = await buySellCategories();
  return {
    title: t('sellItem'),
    html: `<h1>${t('sellItem')}</h1>
      <div class="card"><form id="sellForm">
        <div class="field"><label>${t('name')} <span class="req">*</span></label><input name="title" required maxlength="160" /></div>
        <div class="field"><label>${t('price')} <span class="req">*</span></label><input name="asking_price" type="number" min="1" step="1" required /></div>
        <div class="field"><label>${S.lang === 'bn' ? 'ক্যাটাগরি' : 'Category'} <span class="req">*</span></label>
          <select name="category_id" required>${cats.map((c) => `<option value="${c.id}">${esc(L(c, 'name'))}</option>`).join('')}</select></div>
        <div class="field"><label>${t('condition')}</label><select name="condition">
          <option value="used">used</option><option value="new">new</option><option value="refurbished">refurbished</option></select></div>
        <div class="field"><label>${t('location')} <span class="req">*</span></label><input name="location" required maxlength="200" /></div>
        ${locationFieldHtml(t('areaFilter'))}
        <div class="field"><label>${t('description')}</label><textarea name="description" maxlength="4000"></textarea></div>
        <div class="field"><label>${S.lang === 'bn' ? 'ছবির লিংক (প্রতি লাইনে একটি)' : 'Image URLs (one per line)'}</label>
          <textarea name="images" placeholder="/assets/listing.svg"></textarea></div>
        <label class="check mb"><input type="checkbox" name="negotiable" /> <span>${t('negotiable')}</span></label>
        <button class="btn btn-primary btn-block" type="submit">${t('submit')}</button>
      </form></div>`,
    mount(root) {
      root.querySelector('#sellForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.target;
        try {
          await api('/mkt/listings', {
            method: 'POST',
            body: {
              title: form.title.value.trim(),
              asking_price: Math.round(Number(form.asking_price.value || 0) * 100),
              category_id: form.category_id.value,
              condition: form.condition.value,
              location: form.location.value.trim(),
              location_id: form.location_id?.value || null,
              description: form.description.value.trim(),
              images: form.images.value.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 8),
              negotiable: form.negotiable.checked,
            },
          });
          toast(t('listingSubmitted'), 'ok');
          navigate('/buy-sell');
        } catch (error) {
          if (error.code === 'onboarding_required') {
            onboardingModal(error.data?.form_key || 'lister_profile', () => toast(t('formSaved'), 'ok'));
          } else toast(errorText(error), 'err');
        }
      });
    },
  };
}

let buySellCache = null;
async function buySellCategories() {
  if (buySellCache) return buySellCache;
  const data = await api('/home');
  const section = (data.sections || []).find((s) => s.section_key === 'main_categories');
  const tree = section?.categories?.buy_sell || [];
  buySellCache = Array.isArray(tree) ? tree : [];
  return buySellCache;
}

/* --------------------------------------------------------------------- CPA */

async function cpaView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const data = await api('/mkt/cpa/dashboard');
  const campaigns = data.campaigns || [];
  const links = data.links || [];
  const leads = data.leads || [];
  const valid = leads.filter((l) => l.status === 'approved' || l.status === 'validated').reduce((sum, l) => sum + (l.c || 0), 0);
  return {
    title: t('cpa'),
    html: `<h1>${t('cpa')}</h1>
      <div class="stat-grid">
        <div class="stat"><small>${t('clicks')}</small><strong>${data.clicks || 0}</strong></div>
        <div class="stat"><small>${t('validConversions')}</small><strong>${valid}</strong></div>
        <div class="stat"><small>${t('pending')}</small><strong>${money(data.wallet?.pending || 0)}</strong></div>
        <div class="stat"><small>${t('available')}</small><strong>${money(data.wallet?.available || 0)}</strong></div>
      </div>
      <div class="card mt"><h3>${t('campaigns')}</h3>
        ${campaigns.length ? campaigns.map((c) => `<div class="list-item" style="padding-left:0;padding-right:0">
          <div class="grow"><strong class="small">${esc(c.title)}</strong>
            <div class="small muted">${esc(c.payout_model === 'percent' ? `${c.commission}%` : money(c.commission))} · ${c.validation_days || 0}d</div></div>
          <button class="btn btn-primary btn-sm" data-join="${c.id}">${t('joinCampaign')}</button></div>`).join('')
          : `<p class="small muted">${t('emptyList')}</p>`}
      </div>
      <div class="card"><h3>${t('myLinks')}</h3>
        ${links.length ? links.map((l) => `<div class="list-item" style="padding-left:0;padding-right:0;display:block">
          <strong class="small">${esc(l.campaign_title)}</strong>
          <div class="row" style="gap:.3rem;margin-top:.25rem">
            <input readonly value="${esc(`${location.origin}/t/${l.code}`)}" class="grow" />
            <button class="btn btn-ghost btn-sm" data-copy="${esc(`${location.origin}/t/${l.code}`)}">${t('copy')}</button>
          </div>
          <small class="muted">${l.clicks || 0} ${t('clicks')}</small></div>`).join('')
          : `<p class="small muted">${t('emptyList')}</p>`}
      </div>
      <div class="card"><h3>${t('validConversions')}</h3>
        ${leads.length ? leads.map((l) => `<div class="kv"><span>${esc(statusLabel(l.status))}</span><strong>${money(l.commission || 0)}</strong></div>`).join('')
          : `<p class="small muted">${t('noData')}</p>`}
      </div>`,
    mount(root) {
      root.addEventListener('click', async (event) => {
        const join = event.target.closest('[data-join]');
        const copy = event.target.closest('[data-copy]');
        if (copy) {
          try { await navigator.clipboard.writeText(copy.dataset.copy); toast(t('copied'), 'ok'); }
          catch { toast(copy.dataset.copy); }
          return;
        }
        if (!join) return;
        try {
          await api('/mkt/cpa/links', { method: 'POST', body: { campaign_id: join.dataset.join } });
          toast(t('campaignJoined'), 'ok');
          render();
        } catch (error) {
          if (error.code === 'onboarding_required') {
            onboardingModal(error.data?.form_key || 'cpa_promoter_application', () => render());
          } else toast(errorText(error), 'err');
        }
      });
    },
  };
}

async function campaignView([id]) {
  const data = await api(`/campaigns/${id}`);
  const campaign = data.campaign || data;
  return {
    title: campaign.title,
    html: `<div class="card">
        <span class="pill gold">${esc(campaign.payout_model === 'percent' ? `${campaign.commission}%` : money(campaign.commission))}</span>
        <h1 class="mt">${esc(campaign.title)}</h1>
        <p class="muted small">${esc(campaign.description || '')}</p>
        <div class="kv"><span>${S.lang === 'bn' ? 'যাচাই সময়' : 'Validation window'}</span><strong>${campaign.validation_days || 0} ${S.lang === 'bn' ? 'দিন' : 'days'}</strong></div>
        ${S.user ? `<button class="btn btn-primary btn-block mt" data-join>${t('joinCampaign')}</button>`
          : `<a class="btn btn-primary btn-block mt" href="/login?next=/campaigns/${campaign.id}" data-link>${t('login')}</a>`}
      </div>`,
    mount(root) {
      root.querySelector('[data-join]')?.addEventListener('click', async () => {
        try {
          const result = await api('/mkt/cpa/links', { method: 'POST', body: { campaign_id: campaign.id } });
          toast(`${t('trackingLink')}: ${location.origin}/t/${result.link.code}`, 'ok');
        } catch (error) {
          if (error.code === 'onboarding_required') onboardingModal(error.data?.form_key || 'cpa_promoter_application', () => render());
          else toast(errorText(error), 'err');
        }
      });
    },
  };
}

/* ------------------------------------------------------------------ wallet */

async function walletView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const data = await api('/mkt/wallet');
  const wallet = data.wallet || {};
  const ledger = data.ledger || [];
  const withdrawals = data.withdrawals || [];
  return {
    title: t('wallet'),
    html: `<div class="wallet-hero">
        <small>${t('walletBalance')}</small>
        <div class="amount">${money(wallet.available || 0)}</div>
        <div class="row"><div><span>${t('pending')}</span>${money(wallet.pending || 0)}</div>
          <div><span>${S.lang === 'bn' ? 'হোল্ড' : 'Held'}</span>${money(wallet.held || 0)}</div>
          <div><span>${S.lang === 'bn' ? 'পরিশোধিত' : 'Paid'}</span>${money(wallet.paid || 0)}</div></div>
        <button class="btn btn-gold btn-block mt" data-withdraw>${t('withdraw')}</button>
        <small class="tiny" style="opacity:.8">${t('minWithdrawal')}: ${money(data.minimum_withdrawal || 0)}</small>
      </div>
      <div class="card mt"><h3>${t('transactions')}</h3>
        ${ledger.length ? ledger.map((row) => `<div class="kv"><span>${esc(row.description || row.entry_type)}<br/><small class="muted tiny">${fmtDate(row.created_at, true)}</small></span>
          <strong style="color:${row.direction === 'credit' || Number(row.amount) > 0 ? 'var(--ok)' : 'var(--danger)'}">${row.direction === 'debit' ? '−' : '+'}${money(Math.abs(row.amount || 0))}</strong></div>`).join('')
          : `<p class="small muted">${t('noData')}</p>`}
      </div>
      <div class="card"><h3>${t('withdrawals')}</h3>
        ${withdrawals.length ? withdrawals.map((w) => `<div class="kv"><span>${money(w.amount)} · ${esc(w.method)}<br/><small class="muted tiny">${fmtDate(w.created_at)}</small></span>${badge(w.status)}</div>`).join('')
          : `<p class="small muted">${t('noData')}</p>`}
      </div>`,
    mount(root) {
      root.querySelector('[data-withdraw]').addEventListener('click', () => withdrawModal(wallet, data.minimum_withdrawal));
    },
  };
}

function withdrawModal(wallet, minimum) {
  openModal({
    title: t('withdrawRequest'),
    body: `<form id="withdrawForm">
      <div class="field"><label>${t('amount')} <span class="req">*</span></label>
        <input name="amount" type="number" min="${(minimum || 0) / 100}" step="1" required />
        <span class="help">${t('minWithdrawal')}: ${money(minimum || 0)} · ${t('available')}: ${money(wallet.available || 0)}</span></div>
      <div class="field"><label>${S.lang === 'bn' ? 'মাধ্যম' : 'Method'}</label>
        <select name="method"><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option><option value="bank">Bank</option></select></div>
      <button class="btn btn-primary btn-block" type="submit">${t('submit')}</button></form>`,
    onMount(modal, close) {
      modal.querySelector('#withdrawForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.target;
        const amount = Math.round(Number(form.amount.value || 0) * 100);
        if (amount < (minimum || 0)) { toast(t('amountInvalid'), 'err'); return; }
        try {
          await api('/mkt/wallet/withdrawals', { method: 'POST', body: { amount, method: form.method.value } });
          close();
          toast(t('withdrawalRequested'), 'ok');
          render();
        } catch (error) {
          if (error.code === 'onboarding_required') {
            close();
            onboardingModal(error.data?.form_key || 'withdrawal', () => toast(t('formSaved'), 'ok'));
          } else toast(errorText(error), 'err');
        }
      });
    },
  });
}

/* ---------------------------------------------------------------- my offer */

async function myOfferView() {
  const offers = await api('/offers');
  const items = offers.items || [];
  let dashboard = null;
  if (S.user) {
    try { dashboard = await api('/mkt/me/dashboard'); } catch { dashboard = null; }
  }
  return {
    title: t('myOffer'),
    html: `<h1>${t('myOffer')}</h1>
      ${dashboard ? `<div class="stat-grid">
        <div class="stat"><small>${t('myOrders')}</small><strong>${dashboard.orders?.total || dashboard.orders?.count || 0}</strong></div>
        <div class="stat"><small>${t('bookings')}</small><strong>${dashboard.bookings?.total || 0}</strong></div>
        <div class="stat"><small>${t('clicks')}</small><strong>${dashboard.cpa_clicks || 0}</strong></div>
        <div class="stat"><small>${t('validConversions')}</small><strong>${dashboard.cpa_valid || 0}</strong></div>
      </div>` : ''}
      <div class="card mt"><h3>${S.lang === 'bn' ? 'চলমান অফার ও কুপন' : 'Live offers & coupons'}</h3>
        ${items.length ? `<div class="stack-list">${items.map((offer) => `<div class="card">
          <div class="row between"><strong class="small">${esc(L(offer, 'title'))}</strong>
            <span class="pill gold">${esc(offer.code || '')}</span></div>
          <p class="small muted" style="margin:.3rem 0 0">${esc(L(offer, 'description') || '')}</p>
          <small class="muted">${offer.discount_type === 'percent' ? `${offer.value}%` : money(offer.value)}${offer.min_order ? ` · min ${money(offer.min_order)}` : ''}</small>
        </div>`).join('')}</div>` : `<p class="small muted">${t('emptyList')}</p>`}
      </div>
      <div class="card"><h3>${t('myLinks')}</h3>
        ${S.user ? `<a class="btn btn-ghost btn-sm" href="/cpa" data-link>${t('cpa')}</a>` : `<a class="btn btn-primary btn-sm" href="/login" data-link>${t('login')}</a>`}
      </div>`,
  };
}

/* -------------------------------------------------------------------- more */

async function moreView() {
  const links = [
    ['/orders', '📦', t('myOrders')],
    ['/bookings', '📅', t('bookings')],
    ['/wallet', '👛', t('wallet')],
    ['/cpa', '📈', t('cpa')],
    ['/sell', '🏷️', t('sellItem')],
    ['/seller', '🏪', t('seller')],
    ['/provider', '🛠️', t('provider')],
    ['/account', '👤', t('account')],
    ['/notifications', '🔔', t('notifications')],
    ['/support', '💬', t('support')],
    ['/pages/about', 'ℹ️', t('about')],
    ['/pages/privacy', '🔒', S.lang === 'bn' ? 'প্রাইভেসি পলিসি' : 'Privacy policy'],
    ['/pages/terms', '📄', S.lang === 'bn' ? 'শর্তাবলী' : 'Terms'],
  ];
  return {
    title: t('more'),
    html: `<h1>${t('more')}</h1>
      <div class="card flush">${links.map(([href, icon, label]) => `
        <a class="list-item" href="${href}" data-link><span style="width:24px">${icon}</span>
          <span class="grow small">${esc(label)}</span><span class="muted">›</span></a>`).join('')}</div>
      <div class="card mt"><h3>${t('chooseLanguage')}</h3>
        <div class="row"><button class="btn ${S.lang === 'bn' ? 'btn-primary' : 'btn-ghost'}" data-lang="bn">বাংলা</button>
          <button class="btn ${S.lang === 'en' ? 'btn-primary' : 'btn-ghost'}" data-lang="en">English</button></div>
      </div>
      ${S.user ? `<div class="card"><button class="btn btn-ghost btn-block" data-logout>${t('logout')}</button></div>`
        : `<div class="card"><a class="btn btn-primary btn-block" href="/login" data-link>${t('login')}</a></div>`}`,
    mount(root) {
      root.addEventListener('click', async (event) => {
        const langBtn = event.target.closest('[data-lang]');
        const logout = event.target.closest('[data-logout]');
        if (langBtn) { await switchLang(langBtn.dataset.lang); return; }
        if (logout) {
          try { await api('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
          S.user = null; S.roles = []; S.csrf = null;
          toast(t('logout'));
          navigate('/');
        }
      });
    },
  };
}

async function switchLang(lang) {
  S.lang = lang;
  localStorage.setItem('skp_lang', lang);
  try { await api('/auth/profile', { method: 'PATCH', body: { language: lang } }); } catch { /* guests too */ }
  categoryCache = null; buySellCache = null;
  applyBrand();
  render();
}

/* ----------------------------------------------------------------- account */

async function accountView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const me = await api('/auth/me');
  applyUser(me);
  const user = me.user || {};
  const forms = await api('/onboarding/forms');
  const sessions = await api('/auth/sessions');
  const profileForms = (forms.items || []).filter((f) => f.scope !== 'admin');
  return {
    title: t('account'),
    html: `<h1>${t('account')}</h1>
      <div class="card"><div class="row"><div class="avatar">${esc((user.full_name || user.phone || 'S').slice(0, 1).toUpperCase())}</div>
        <div class="grow"><strong>${esc(user.full_name || user.phone)}</strong>
          <div class="small muted">${esc(user.phone || '')}${user.email ? ` · ${esc(user.email)}` : ''}</div>
          <div class="chip-row mt">${(me.roles || []).map((r) => `<span class="pill">${esc(r.role_key || r)}</span>`).join('')}</div></div></div></div>
      <div class="card"><h3>${t('profile')}</h3>
        <form id="profileForm">
          <div class="field"><label>${t('fullName')}</label><input name="full_name" value="${esc(user.full_name || '')}" maxlength="120" /></div>
          <div class="field"><label>${t('email')}</label><input name="email" type="email" value="${esc(user.email || '')}" maxlength="160" /></div>
          <div class="field"><label>${t('language')}</label><select name="language">
            <option value="bn" ${user.language === 'bn' ? 'selected' : ''}>বাংলা</option>
            <option value="en" ${user.language === 'en' ? 'selected' : ''}>English</option></select></div>
          ${areaChip()}
          <button class="btn btn-primary btn-block" type="submit">${t('save')}</button>
        </form></div>
      <div class="card"><h3>${t('addressBook')}</h3>
        ${addressPreviewHtml()}
        <button class="btn btn-ghost btn-block mt" data-address>${t('addAddress')}</button></div>
      <div class="card"><h3>${S.lang === 'bn' ? 'প্রোফাইল সম্পূর্ণ করুন' : 'Complete your profile'}</h3>
        <div class="stack-list">${profileForms.map((f) => `<div class="list-item" style="padding-left:0;padding-right:0">
          <div class="grow"><strong class="small">${esc(L(f, 'title') || f.form_key)}</strong>
            <div class="small muted">${f.field_count || 0} ${S.lang === 'bn' ? 'ফিল্ড' : 'fields'}</div></div>
          <button class="btn btn-ghost btn-sm" data-form="${esc(f.form_key)}">${t('edit')}</button></div>`).join('')}</div></div>
      <div class="card"><h3>${t('changePassword')}</h3>
        <form id="passwordForm">
          <div class="field"><label>${t('currentPassword')}</label><input name="current_password" type="password" autocomplete="current-password" required /></div>
          <div class="field"><label>${t('newPassword')}</label><input name="new_password" type="password" autocomplete="new-password" minlength="8" required /></div>
          <button class="btn btn-ghost btn-block" type="submit">${t('changePassword')}</button></form></div>
      <div class="card"><h3>${t('sessions')}</h3>
        ${(sessions.items || []).map((s) => `<div class="kv"><span>${esc(s.ip || '')} · ${esc(String(s.user_agent || '').slice(0, 32))}</span><small class="muted">${fmtDate(s.created_at)}</small></div>`).join('') || `<p class="small muted">${t('noData')}</p>`}
      </div>
      <button class="btn btn-danger btn-block" data-logout>${t('logout')}</button>`,
    mount(root) {
      root.querySelector('#profileForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.target;
        try {
          const result = await api('/auth/profile', {
            method: 'PATCH',
            body: {
              full_name: form.full_name.value.trim(),
              email: form.email.value.trim() || null,
              language: form.language.value,
            },
          });
          if (result.user) S.user = result.user;
          S.lang = form.language.value;
          localStorage.setItem('skp_lang', S.lang);
          applyBrand();
          toast(t('saved'), 'ok');
          render();
        } catch (error) { toast(errorText(error), 'err'); }
      });
      root.querySelector('#passwordForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.target;
        try {
          await api('/auth/password', {
            method: 'POST',
            body: { current_password: form.current_password.value, new_password: form.new_password.value },
          });
          toast(t('saved'), 'ok');
          form.reset();
        } catch (error) { toast(errorText(error), 'err'); }
      });
      root.querySelector('[data-address]')?.addEventListener('click', () => addressModal(() => render()));
      root.querySelectorAll('[data-form]').forEach((button) => button.addEventListener('click', () => {
        onboardingModal(button.dataset.form, () => render());
      }));
      root.querySelector('[data-logout]')?.addEventListener('click', async () => {
        try { await api('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
        S.user = null; S.roles = []; S.csrf = null;
        navigate('/');
      });
    },
  };
}

/* ------------------------------------------------------------------- forms */

function fieldHtml(field, value) {
  const label = L(field, 'label');
  const help = L(field, 'help');
  const placeholder = L(field, 'placeholder');
  const name = field.field_key;
  const required = field.is_required ? 'required' : '';
  const common = `name="${esc(name)}" id="f_${esc(name)}" ${required} placeholder="${esc(placeholder)}"`;
  let input;
  const options = Array.isArray(field.options) ? field.options : [];
  switch (field.type) {
    case 'textarea':
      input = `<textarea ${common}>${esc(value ?? '')}</textarea>`;
      break;
    case 'select':
      input = `<select ${common}><option value="">${t('select')}</option>${options.map((option) => {
        const v = typeof option === 'string' ? option : option.value ?? option.v;
        const l = typeof option === 'string' ? option : option.label ?? option.l;
        return `<option value="${esc(v)}" ${String(value) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
      }).join('')}</select>`;
      break;
    case 'multiselect': {
      const selected = Array.isArray(value) ? value.map(String) : [];
      input = `<select name="${esc(name)}" id="f_${esc(name)}" multiple>${options.map((option) => {
        const v = typeof option === 'string' ? option : option.value ?? option.v;
        const l = typeof option === 'string' ? option : option.label ?? option.l;
        return `<option value="${esc(v)}" ${selected.includes(String(v)) ? 'selected' : ''}>${esc(l)}</option>`;
      }).join('')}</select>`;
      break;
    }
    case 'checkbox':
      input = `<label class="check"><input type="checkbox" name="${esc(name)}" value="1" ${value ? 'checked' : ''} /> <span>${esc(label)}</span></label>`;
      return `<div class="field" data-field="${esc(name)}">${input}${help ? `<span class="help">${esc(help)}</span>` : ''}<span class="err" data-err="${esc(name)}"></span></div>`;
    case 'radio':
      input = `<div class="col">${options.map((option) => {
        const v = typeof option === 'string' ? option : option.value ?? option.v;
        const l = typeof option === 'string' ? option : option.label ?? option.l;
        return `<label class="check"><input type="radio" name="${esc(name)}" value="${esc(v)}" ${String(value) === String(v) ? 'checked' : ''} /> <span>${esc(l)}</span></label>`;
      }).join('')}</div>`;
      break;
    case 'image':
    case 'file':
      input = `<input type="url" ${common} value="${esc(value ?? '')}" />`;
      break;
    case 'number':
    case 'phone':
    case 'date':
    case 'email':
    case 'url':
      input = `<input type="${field.type === 'phone' ? 'tel' : field.type}" ${common} value="${esc(value ?? '')}" />`;
      break;
    default:
      input = `<input type="text" ${common} value="${esc(value ?? '')}" />`;
  }
  return `<div class="field" data-field="${esc(name)}">
    <label for="f_${esc(name)}">${esc(label)} ${field.is_required ? '<span class="req">*</span>' : ''}</label>
    ${input}${help ? `<span class="help">${esc(help)}</span>` : ''}
    <span class="err" data-err="${esc(name)}"></span></div>`;
}

function collectForm(form) {
  const values = {};
  $$('[data-field]', form).forEach((wrapper) => {
    const key = wrapper.dataset.field;
    const multi = wrapper.querySelector('select[multiple]');
    if (multi) { values[key] = Array.from(multi.selectedOptions).map((o) => o.value); return; }
    const checkbox = wrapper.querySelector('input[type="checkbox"]');
    if (checkbox && !wrapper.querySelector('input[type="radio"]')) { values[key] = checkbox.checked; return; }
    const radio = wrapper.querySelector('input[type="radio"]:checked');
    if (radio) { values[key] = radio.value; return; }
    const field = wrapper.querySelector('input, select, textarea');
    values[key] = field ? field.value : '';
  });
  return values;
}

function bindForm(form, formKey, onSuccess) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    $$('.err', form).forEach((node) => { node.textContent = ''; });
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const result = await api(`/onboarding/forms/${formKey}`, { method: 'POST', body: { values: collectForm(form) } });
      if (result.onboarding) S.onboarding = result.onboarding;
      onSuccess?.(result);
    } catch (error) {
      if (error.status === 422 && error.data?.errors) {
        Object.entries(error.data.errors).forEach(([key, message]) => {
          const node = form.querySelector(`[data-err="${key}"]`);
          if (node) node.textContent = message === 'required' ? t('required') : String(message);
        });
        toast(t('errors'), 'err');
      } else toast(errorText(error), 'err');
      submit.disabled = false;
    }
  });
}

async function onboardingModal(formKey, onSaved) {
  const data = await api(`/onboarding/forms/${formKey}`);
  const fields = (data.form.fields || []).filter((f) => f.is_active !== 0);
  const values = data.values || {};
  openModal({
    title: L(data.form, 'title') || formKey,
    body: `<p class="small muted">${esc(L(data.form, 'description') || '')}</p>
      <form id="onboardingForm" novalidate>${fields.map((f) => fieldHtml(f, values[f.field_key])).join('')}
      <button class="btn btn-primary btn-block" type="submit">${t('submit')}</button></form>`,
    onMount(modal, close) {
      bindForm(modal.querySelector('#onboardingForm'), formKey, () => {
        close();
        toast(t('formSaved'), 'ok');
        onSaved?.();
      });
    },
  });
}

/* ----------------------------------------------------------- notifications */

async function notificationsView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const data = await api('/mkt/notifications');
  const items = data.items || [];
  S.unread = data.unread || 0;
  return {
    title: t('notifications'),
    html: `<div class="row between"><h1>${t('notifications')}</h1>
        <button class="btn btn-ghost btn-sm" data-read-all>${t('markAllRead')}</button></div>
      ${items.length ? `<div class="card flush">${items.map((n) => `
        <a class="list-item" href="${esc(n.link || '/')}" data-link>
          <span style="width:22px">${n.is_read ? '○' : '●'}</span>
          <div class="grow"><strong class="small">${esc(L(n, 'title'))}</strong>
            <div class="small muted">${esc(L(n, 'body'))}</div>
            <small class="tiny muted">${fmtDate(n.created_at, true)}</small></div></a>`).join('')}</div>`
        : `<div class="card">${emptyState('🔔', t('noNotifications'))}</div>`}`,
    mount(root) {
      root.querySelector('[data-read-all]')?.addEventListener('click', async () => {
        try {
          await api('/mkt/notifications/read', { method: 'POST', body: {} });
          S.unread = 0;
          updateBadge();
          render();
        } catch (error) { toast(errorText(error), 'err'); }
      });
    },
  };
}

/* ----------------------------------------------------------------- support */

async function supportView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const data = await api('/mkt/support/tickets');
  const items = data.items || [];
  return {
    title: t('support'),
    html: `<h1>${t('support')}</h1>
      <div class="card"><h3>${t('newTicket')}</h3>
        <form id="ticketForm">
          <div class="field"><label>${t('subject')} <span class="req">*</span></label><input name="subject" required maxlength="160" /></div>
          <div class="field"><label>${t('message')} <span class="req">*</span></label><textarea name="message" required maxlength="2000"></textarea></div>
          <button class="btn btn-primary btn-block" type="submit">${t('send')}</button></form></div>
      <div class="card"><h3>${S.lang === 'bn' ? 'আমার টিকিট' : 'My tickets'}</h3>
        ${items.length ? items.map((ticket) => `<a class="list-item" href="/support/${ticket.id}" data-link>
          <div class="grow"><strong class="small nowrap">${esc(ticket.subject)}</strong>
            <div class="small muted">${fmtDate(ticket.created_at)}</div></div>${badge(ticket.status)}</a>`).join('')
          : `<p class="small muted">${t('emptyList')}</p>`}</div>`,
    mount(root) {
      root.querySelector('#ticketForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.target;
        try {
          const result = await api('/mkt/support/tickets', {
            method: 'POST',
            body: { subject: form.subject.value.trim(), message: form.message.value.trim() },
          });
          toast(t('ticketCreated'), 'ok');
          navigate(`/support/${result.ticket?.id || ''}`);
        } catch (error) { toast(errorText(error), 'err'); }
      });
    },
  };
}

async function ticketView([id]) {
  if (!requireLogin()) return { html: skeleton(2) };
  const data = await api(`/mkt/support/tickets/${id}`);
  const ticket = data.ticket || {};
  const messages = data.messages || [];
  return {
    title: ticket.subject || t('support'),
    html: `<div class="row between"><h1 class="small">${esc(ticket.subject || '')}</h1>${badge(ticket.status)}</div>
      <div class="card mt"><div class="stack-list">${messages.map((m) => `<div class="card" style="background:${m.author_role === 'admin' ? 'var(--blue-050)' : 'var(--surface)'}">
        <div class="row between"><strong class="tiny">${esc(m.author_role === 'admin' ? 'SKP Support' : (S.user?.full_name || 'You'))}</strong>
          <small class="muted tiny">${fmtDate(m.created_at, true)}</small></div>
        <p class="small" style="margin:.3rem 0 0">${esc(m.body)}</p></div>`).join('')}</div></div>
      <div class="card"><form id="replyForm">
        <div class="field"><label>${t('message')}</label><textarea name="message" required maxlength="2000"></textarea></div>
        <button class="btn btn-primary btn-block" type="submit">${t('send')}</button></form></div>`,
    mount(root) {
      root.querySelector('#replyForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        try {
          await api(`/mkt/support/tickets/${id}/messages`, {
            method: 'POST',
            body: { message: event.target.message.value.trim() },
          });
          render();
        } catch (error) { toast(errorText(error), 'err'); }
      });
    },
  };
}

/* ------------------------------------------------------------------ seller */

async function sellerView() {
  if (!requireLogin()) return { html: skeleton(2) };
  const summary = await api('/shop/seller/summary');
  const products = await api('/shop/seller/products');
  const shop = summary.shop;
  return {
    title: t('seller'),
    html: `<h1>${t('seller')}</h1>
      <div class="stat-grid">
        <div class="stat"><small>${t('revenue')}</small><strong>${money(summary.revenue || 0)}</strong></div>
        <div class="stat"><small>${t('myOrders')}</small><strong>${summary.orders || 0}</strong></div>
        <div class="stat"><small>${t('products')}</small><strong>${summary.product_count || 0}</strong></div>
        <div class="stat"><small>${t('pending')}</small><strong>${summary.pending_orders || 0}</strong></div>
      </div>
      <div class="card mt"><h3>${t('shop')}</h3>
        ${shop ? `<div class="kv"><span>${esc(shop.name)}</span>${badge(shop.status)}</div>
          <p class="small muted">${esc(shop.description || '')}</p>` : `<p class="small muted">${S.lang === 'bn' ? 'দোকান খুলুন এবং পণ্য যোগ করুন।' : 'Open a shop and add products.'}</p>`}
        <form id="shopForm" class="mt">
          <div class="field"><label>${t('name')} <span class="req">*</span></label><input name="name" required value="${esc(shop?.name || '')}" /></div>
          <div class="field"><label>${t('description')}</label><textarea name="description">${esc(shop?.description || '')}</textarea></div>
          <div class="field"><label>${t('address')}</label><input name="address" value="${esc(shop?.address || '')}" /></div>
          <button class="btn btn-primary btn-block" type="submit">${t('save')}</button></form></div>
      <div class="card"><h3>${t('products')}</h3>
        ${(products.items || []).length ? products.items.map((p) => `<div class="list-item" style="padding-left:0;padding-right:0">
          <img class="thumb-sm" src="${esc(p.image_url || '/assets/placeholder.svg')}" alt="" />
          <div class="grow"><strong class="small nowrap">${esc(p.title)}</strong><div class="small muted">${money(p.sale_price ?? p.price)} · ${p.stock_qty}</div></div>
          ${badge(p.status)}</div>`).join('') : `<p class="small muted">${t('emptyList')}</p>`}
        <form id="productForm" class="mt">
          <h3>${t('addProduct')}</h3>
          <div class="field"><label>${t('name')} <span class="req">*</span></label><input name="title" required /></div>
          <div class="field"><label>${t('price')} <span class="req">*</span></label><input name="price" type="number" min="1" required /></div>
          <div class="field"><label>${S.lang === 'bn' ? 'ক্যাটাগরি আইডি' : 'Category ID'} <span class="req">*</span></label><input name="category_id" required /></div>
          <div class="field"><label>${S.lang === 'bn' ? 'স্টক' : 'Stock'}</label><input name="stock_qty" type="number" min="0" value="10" /></div>
          <div class="field"><label>${t('description')}</label><textarea name="description"></textarea></div>
          <button class="btn btn-primary btn-block" type="submit">${t('addProduct')}</button></form></div>`,
    mount(root) {
      root.querySelector('#shopForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.target;
        try {
          await api('/shop/seller/shop', {
            method: 'POST',
            body: { name: form.name.value.trim(), description: form.description.value.trim(), address: form.address.value.trim() },
          });
          toast(t('saved'), 'ok');
          render();
        } catch (error) { toast(errorText(error), 'err'); }
      });
      root.querySelector('#productForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.target;
        try {
          await api('/shop/seller/products', {
            method: 'POST',
            body: {
              title: form.title.value.trim(),
              price: Math.round(Number(form.price.value || 0) * 100),
              category_id: form.category_id.value.trim(),
              stock_qty: Number(form.stock_qty.value || 0),
              description: form.description.value.trim(),
            },
          });
          toast(t('saved'), 'ok');
          render();
        } catch (error) { toast(errorText(error), 'err'); }
      });
    },
  };
}

/* -------------------------------------------------------------------- pages */

async function pageView([slug]) {
  const data = await api(`/pages/${slug}`);
  const page = data.page || {};
  return {
    title: L(page, 'title') || slug,
    html: `<div class="card"><h1>${esc(L(page, 'title') || slug)}</h1>
      <div class="small muted" style="white-space:pre-line">${esc(L(page, 'body') || '')}</div></div>`,
  };
}

/* ------------------------------------------------------------------- auth */

function authShell(inner, title) {
  return `<div class="card" style="max-width:460px;margin:0 auto">
    <div class="center mb"><img src="${esc(S.settings.brand?.logo_url || '/assets/logo.svg')}" alt="" width="56" height="56" style="margin:0 auto .4rem;border-radius:14px" />
      <h1>${esc(title)}</h1></div>${inner}</div>`;
}

async function loginView() {
  const next = query('next') || '/';
  return {
    title: t('login'),
    html: authShell(`<form id="loginForm">
        <div class="field"><label>${t('phone')}</label><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX" required /></div>
        <div class="field"><label>${t('password')}</label><input name="password" type="password" autocomplete="current-password" required /></div>
        <button class="btn btn-primary btn-block" type="submit">${t('login')}</button>
      </form>
      <p class="small muted center mt">${t('noAccount')} <a href="/register?next=${encodeURIComponent(next)}" data-link>${t('register')}</a></p>`, t('signInTitle')),
    mount(root) {
      const form = root.querySelector('#loginForm');
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        try {
          const data = await api('/auth/login', {
            method: 'POST',
            body: { phone: form.phone.value.trim(), password: form.password.value },
          });
          applyUser(data);
          toast(t('saved'), 'ok');
          navigate(next.startsWith('/') ? next : '/');
        } catch (error) {
          toast(errorText(error), 'err');
          submit.disabled = false;
        }
      });
    },
  };
}

async function registerView() {
  const next = query('next') || '/';
  return {
    title: t('register'),
    html: authShell(`<form id="registerForm">
        <div class="notice">${t('registerNote')}</div>
        <div class="field"><label>${t('phone')}</label><input name="phone" type="tel" inputmode="tel" placeholder="01XXXXXXXXX" required /></div>
        <div class="field"><label>${t('password')}</label><input name="password" type="password" autocomplete="new-password" minlength="8" required /></div>
        <div class="field"><label>${t('confirmPassword')}</label><input name="confirm" type="password" autocomplete="new-password" minlength="8" required /></div>
        <button class="btn btn-primary btn-block" type="submit">${t('register')}</button>
      </form>
      <p class="small muted center mt">${t('haveAccount')} <a href="/login?next=${encodeURIComponent(next)}" data-link>${t('login')}</a></p>`, t('registerTitle')),
    mount(root) {
      const form = root.querySelector('#registerForm');
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (form.password.value !== form.confirm.value) { toast(t('passwordShort'), 'err'); return; }
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        try {
          const data = await api('/auth/register', {
            method: 'POST',
            body: { phone: form.phone.value.trim(), password: form.password.value, language: S.lang },
          });
          applyUser(data);
          toast(t('saved'), 'ok');
          navigate(next.startsWith('/') ? next : '/');
        } catch (error) {
          toast(errorText(error), 'err');
          submit.disabled = false;
        }
      });
    },
  };
}

/* --------------------------------------------------------------- shell wiring */

function wireShell() {
  const drawer = $('#drawer');
  const openDrawer = () => {
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    $('#menuBtn').setAttribute('aria-expanded', 'true');
    const links = [
      ['/', '🏠', t('home')],
      ['/shopping', '🛍️', t('products')],
      ['/services', '🛠️', t('services')],
      ['/buy-sell', '🏷️', t('buySell')],
      ['/cpa', '📈', t('cpa')],
      ['/orders', '📦', t('myOrders')],
      ['/wallet', '👛', t('wallet')],
      ['/sell', '➕', t('sellItem')],
      ['/notifications', '🔔', t('notifications')],
      ['/support', '💬', t('support')],
      ['/account', '👤', t('account')],
      ['/more', '⋯', t('more')],
    ];
    $('#drawerLinks').innerHTML = links.map(([href, icon, label]) => `
      <a href="${href}" data-link><span class="ico">${icon}</span><span>${esc(label)}</span></a>`).join('')
      + (S.user ? `<a href="#" data-drawer-logout><span class="ico">⏻</span><span>${t('logout')}</span></a>` : '');
  };
  const closeDrawer = () => {
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    $('#menuBtn').setAttribute('aria-expanded', 'false');
  };
  $('#menuBtn').addEventListener('click', openDrawer);
  $('#drawerClose').addEventListener('click', closeDrawer);
  drawer.addEventListener('click', (event) => { if (event.target === drawer) closeDrawer(); });

  $('#langSelect').addEventListener('change', (event) => switchLang(event.target.value));

  $('#searchForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const q = $('#searchInput').value.trim();
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    withLocation(params);
    navigate(`/shopping${params.toString() ? `?${params.toString()}` : ''}`);
  });

  $('#locationSelect').addEventListener('click', () => openLocationPicker());

  document.addEventListener('click', async (event) => {
    const areaBtn = event.target.closest('[data-open-area]');
    const locFieldBtn = event.target.closest('[data-locfield-pick]');
    if (locFieldBtn) {
      const wrap = locFieldBtn.closest('[data-locfield]');
      openLocationPicker({
        onPick(pick) {
          const hidden = wrap?.querySelector('input[name="location_id"]');
          const label = wrap?.querySelector('[data-locfield-label]');
          if (hidden) hidden.value = pick.id;
          if (label) label.textContent = pick.label;
        },
      });
      return;
    }
    if (areaBtn) {
      event.preventDefault();
      openLocationPicker();
      return;
    }
    const clearArea = event.target.closest('[data-clear-area]');
    if (clearArea) {
      event.preventDefault();
      setLocation(null);
      return;
    }
    const logout = event.target.closest('[data-drawer-logout]');
    if (logout) {
      event.preventDefault();
      try { await api('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
      S.user = null; S.roles = []; S.csrf = null;
      closeDrawer();
      navigate('/');
      return;
    }
    const link = event.target.closest('a[data-link]');
    if (!link) return;
    const url = new URL(link.href, location.origin);
    if (url.origin !== location.origin) return;
    event.preventDefault();
    closeDrawer();
    if (url.pathname === location.pathname && url.search === location.search) return;
    navigate(url.pathname + url.search);
  });

  window.addEventListener('popstate', render);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeDrawer(); });
}

/* ------------------------------------------------------------------- boot */

async function boot() {
  wireShell();
  try {
    await loadBootstrap();
    await loadMe();
    loadLocationPref();
  } catch (error) {
    $('#app').innerHTML = errorBox(error);
    $('#splash')?.classList.add('hide');
    return;
  }
  S.booted = true;
  updateBadge();
  await render();
  $('#splash')?.classList.add('hide');
  setTimeout(() => $('#splash')?.remove(), 400);

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

boot();
