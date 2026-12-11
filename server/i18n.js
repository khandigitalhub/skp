import { all, get, run } from './db.js';

/**
 * Bilingual copy. The database (translations table) is authoritative and editable
 * from the Admin Panel; this module only supplies the shipped defaults.
 */
export const DEFAULT_TRANSLATIONS = {
  'app.name': ['SKP', 'SKP'],
  'app.tagline': ['Together We Grow...', 'একসাথে এগিয়ে যাই...'],
  'nav.home': ['Home', 'হোম'],
  'nav.orders': ['My Orders', 'আমার অর্ডার'],
  'nav.wallet': ['Wallet', 'ওয়ালেট'],
  'nav.offer': ['My Offer', 'আমার অফার'],
  'nav.more': ['More', 'আরও'],
  'nav.shopping': ['Shopping', 'শপিং'],
  'nav.service': ['Service', 'সেবা'],
  'nav.buy_sell': ['Buy & Sell', 'কিনুন ও বিক্রি করুন'],
  'nav.cpa_marketing': ['CPA Marketing', 'সিপিএ মার্কেটিং'],
  'nav.others': ['Others', 'অন্যান্য'],
  'nav.support': ['Support', 'সহায়তা'],
  'nav.notifications': ['Notifications', 'বিজ্ঞপ্তি'],
  'nav.account': ['My Account', 'আমার অ্যাকাউন্ট'],
  'nav.menu': ['Menu', 'মেনু'],
  'search.placeholder': ['Search products, services or more...', 'পণ্য, সেবা বা আরও কিছু খুঁজুন...'],
  'search.location': ['Location', 'এলাকা'],
  'search.button': ['Search', 'খুঁজুন'],
  'home.categories': ['Explore Categories', 'ক্যাটাগরি দেখুন'],
  'home.popular_services': ['Popular Services', 'জনপ্রিয় সেবা'],
  'home.hot_offers': ['Popular Products & Hot Offers', 'জনপ্রিয় পণ্য ও হট অফার'],
  'home.special_offers': ['Special Offers', 'বিশেষ অফার'],
  'home.featured': ['Featured Businesses', 'ফিচার্ড ব্যবসা'],
  'home.slim_ad': ['Promote your business on SKP', 'SKP-তে আপনার ব্যবসা প্রচার করুন'],
  'home.see_all': ['See all', 'সব দেখুন'],
  'home.explore': ['Explore Now', 'এখনই দেখুন'],
  'auth.login': ['Log in', 'লগইন'],
  'auth.register': ['Create account', 'অ্যাকাউন্ট খুলুন'],
  'auth.logout': ['Log out', 'লগআউট'],
  'auth.phone': ['Mobile number', 'মোবাইল নম্বর'],
  'auth.password': ['Password', 'পাসওয়ার্ড'],
  'auth.current_password': ['Current password', 'বর্তমান পাসওয়ার্ড'],
  'auth.new_password': ['New password', 'নতুন পাসওয়ার্ড'],
  'auth.confirm_password': ['Confirm password', 'পাসওয়ার্ড নিশ্চিত করুন'],
  'auth.gate_title': ['Continue to SKP', 'SKP-তে চালিয়ে যান'],
  'auth.gate_body': ['Log in or create an account to continue.', 'চালিয়ে যেতে লগইন করুন বা অ্যাকাউন্ট খুলুন।'],
  'auth.continue_after': ['After logging in you will return to your previous action.', 'লগইন করার পর আপনি আগের কাজেই ফিরে যাবেন।'],
  'auth.phone_hint': ['We use your mobile number as your login ID.', 'মোবাইল নম্বরই আপনার লগইন আইডি।'],
  'auth.password_hint': ['At least 8 characters with letters and numbers.', 'অন্তত ৮ অক্ষর, অক্ষর ও সংখ্যা মিলিয়ে।'],
  'auth.welcome': ['Welcome to SKP', 'SKP-তে স্বাগতম'],
  'auth.bad_credentials': ['Mobile number or password is incorrect.', 'মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।'],
  'auth.phone_exists': ['This mobile number already has an account.', 'এই মোবাইল নম্বরে ইতিমধ্যে অ্যাকাউন্ট আছে।'],
  'auth.suspended': ['This account is suspended. Please contact support.', 'এই অ্যাকাউন্টটি স্থগিত। সহায়তা কেন্দ্রে যোগাযোগ করুন।'],
  'action.save': ['Save', 'সংরক্ষণ'],
  'action.cancel': ['Cancel', 'বাতিল'],
  'action.close': ['Close', 'বন্ধ'],
  'action.edit': ['Edit', 'সম্পাদনা'],
  'action.delete': ['Delete', 'মুছুন'],
  'action.add': ['Add', 'যোগ করুন'],
  'action.continue': ['Continue', 'চালিয়ে যান'],
  'action.submit': ['Submit', 'জমা দিন'],
  'action.back': ['Back', 'ফিরে যান'],
  'action.view': ['View', 'দেখুন'],
  'action.search': ['Search', 'খুঁজুন'],
  'action.approve': ['Approve', 'অনুমোদন'],
  'action.reject': ['Reject', 'প্রত্যাখ্যান'],
  'action.publish': ['Publish', 'প্রকাশ'],
  'action.upload': ['Upload', 'আপলোড'],
  'action.retry': ['Try again', 'আবার চেষ্টা করুন'],
  'cart.title': ['Cart', 'কার্ট'],
  'cart.add': ['Add to cart', 'কার্টে যোগ করুন'],
  'cart.buy_now': ['Buy now', 'এখনই কিনুন'],
  'cart.empty': ['Your cart is empty.', 'আপনার কার্ট খালি।'],
  'cart.checkout': ['Checkout', 'চেকআউট'],
  'cart.subtotal': ['Subtotal', 'সাবটোটাল'],
  'cart.delivery': ['Delivery fee', 'ডেলিভারি চার্জ'],
  'cart.discount': ['Discount', 'ছাড়'],
  'cart.total': ['Total', 'মোট'],
  'cart.qty': ['Quantity', 'পরিমাণ'],
  'checkout.title': ['Checkout', 'চেকআউট'],
  'checkout.address': ['Delivery address', 'ডেলিভারি ঠিকানা'],
  'checkout.payment': ['Payment method', 'পেমেন্ট পদ্ধতি'],
  'checkout.place_order': ['Place order', 'অর্ডার করুন'],
  'checkout.need_address': ['Add a delivery address to continue.', 'চালিয়ে যেতে ডেলিভারি ঠিকানা যোগ করুন।'],
  'checkout.no_payment': ['No payment method is configured yet. Cash on delivery is available when the Admin enables it.', 'এখনো কোনো পেমেন্ট পদ্ধতি চালু হয়নি। অ্যাডমিন চালু করলে ক্যাশ অন ডেলিভারি ব্যবহার করা যাবে।'],
  'order.title': ['My Orders', 'আমার অর্ডার'],
  'order.number': ['Order number', 'অর্ডার নম্বর'],
  'order.status': ['Status', 'অবস্থা'],
  'order.tracking': ['Tracking', 'ট্র্যাকিং'],
  'order.none': ['You have no orders yet.', 'আপনার এখনো কোনো অর্ডার নেই।'],
  'order.placed': ['Order placed successfully.', 'অর্ডার সফলভাবে সম্পন্ন হয়েছে।'],
  'order.cancel': ['Cancel order', 'অর্ডার বাতিল'],
  'order.return': ['Request return', 'রিটার্ন অনুরোধ'],
  'booking.title': ['My Bookings', 'আমার বুকিং'],
  'booking.request': ['Book service', 'সেবা বুক করুন'],
  'booking.when': ['Preferred date and time', 'পছন্দের তারিখ ও সময়'],
  'booking.problem': ['Describe the problem', 'সমস্যাটি লিখুন'],
  'booking.none': ['You have no bookings yet.', 'আপনার এখনো কোনো বুকিং নেই।'],
  'booking.requested': ['Booking request sent.', 'বুকিং অনুরোধ পাঠানো হয়েছে।'],
  'listing.title': ['Buy & Sell', 'কিনুন ও বিক্রি করুন'],
  'listing.create': ['Post a listing', 'বিজ্ঞাপন দিন'],
  'listing.condition': ['Condition', 'অবস্থা'],
  'listing.price': ['Price', 'মূল্য'],
  'listing.none': ['No listings found.', 'কোনো বিজ্ঞাপন পাওয়া যায়নি।'],
  'listing.pending_review': ['Your listing is submitted for review.', 'আপনার বিজ্ঞাপন পর্যালোচনার জন্য জমা হয়েছে।'],
  'listing.report': ['Report listing', 'বিজ্ঞাপন রিপোর্ট'],
  'listing.block': ['Block seller', 'বিক্রেতাকে ব্লক করুন'],
  'cpa.title': ['CPA Marketing', 'সিপিএ মার্কেটিং'],
  'cpa.campaigns': ['Campaign Marketplace', 'ক্যাম্পেইন মার্কেটপ্লেস'],
  'cpa.my_links': ['My tracking links', 'আমার ট্র্যাকিং লিংক'],
  'cpa.clicks': ['Clicks', 'ক্লিক'],
  'cpa.leads': ['Submitted leads', 'জমা দেওয়া লিড'],
  'cpa.approved': ['Approved conversions', 'অনুমোদিত কনভার্সন'],
  'cpa.rejected': ['Rejected conversions', 'প্রত্যাখ্যাত কনভার্সন'],
  'cpa.pending_earnings': ['Pending commission', 'অপেক্ষমাণ কমিশন'],
  'cpa.available': ['Available balance', 'উপলব্ধ ব্যালেন্স'],
  'cpa.apply': ['Apply to promote', 'প্রচারে আবেদন করুন'],
  'cpa.copy_link': ['Copy tracking link', 'ট্র্যাকিং লিংক কপি'],
  'cpa.policy': ['Clicks are never paid automatically. Commission is credited only for validated conversions.', 'ক্লিক কখনো স্বয়ংক্রিয়ভাবে আয় নয়। শুধু যাচাইকৃত কনভার্সনের জন্য কমিশন যোগ হবে।'],
  'wallet.title': ['Wallet', 'ওয়ালেট'],
  'wallet.available': ['Available', 'উপলব্ধ'],
  'wallet.pending': ['Pending', 'অপেক্ষমাণ'],
  'wallet.held': ['On hold', 'হোল্ডে'],
  'wallet.paid': ['Paid out', 'পরিশোধিত'],
  'wallet.ledger': ['Transaction history', 'লেনদেনের ইতিহাস'],
  'wallet.withdraw': ['Request withdrawal', 'উত্তোলন অনুরোধ'],
  'wallet.amount': ['Amount', 'পরিমাণ'],
  'wallet.method': ['Payout method', 'পেআউট পদ্ধতি'],
  'wallet.details': ['Payout details', 'পেআউট তথ্য'],
  'wallet.minimum': ['Minimum withdrawal', 'সর্বনিম্ন উত্তোলন'],
  'wallet.empty': ['No wallet transactions yet.', 'এখনো কোনো ওয়ালেট লেনদেন নেই।'],
  'wallet.requested': ['Withdrawal request submitted.', 'উত্তোলন অনুরোধ জমা হয়েছে।'],
  'offer.title': ['My Offer', 'আমার অফার'],
  'offer.none': ['No offers available right now.', 'এখন কোনো অফার নেই।'],
  'offer.code': ['Code', 'কোড'],
  'offer.expires': ['Expires', 'মেয়াদ শেষ'],
  'account.title': ['My Account', 'আমার অ্যাকাউন্ট'],
  'account.profile': ['Profile', 'প্রোফাইল'],
  'account.addresses': ['My Addresses', 'আমার ঠিকানা'],
  'account.security': ['Security', 'নিরাপত্তা'],
  'account.language': ['Language', 'ভাষা'],
  'account.roles': ['Roles & applications', 'রোল ও আবেদন'],
  'account.sessions': ['Active sessions', 'সক্রিয় সেশন'],
  'account.privacy': ['Privacy', 'গোপনীয়তা'],
  'account.name': ['Full name', 'পূর্ণ নাম'],
  'account.email': ['Email (optional)', 'ইমেইল (ঐচ্ছিক)'],
  'account.country': ['Country', 'দেশ'],
  'account.avatar': ['Profile photo', 'প্রোফাইল ছবি'],
  'account.saved': ['Saved.', 'সংরক্ষিত হয়েছে।'],
  'account.delete_request': ['Request account deletion', 'অ্যাকাউন্ট মুছে ফেলার অনুরোধ'],
  'form.required': ['This field is required.', 'এই তথ্যটি আবশ্যক।'],
  'form.optional': ['Optional', 'ঐচ্ছিক'],
  'form.step': ['Step', 'ধাপ'],
  'form.why': ['Why we ask this', 'কেন এই তথ্য লাগবে'],
  'form.private': ['Only you and authorized staff can see this.', 'শুধু আপনি ও অনুমোদিত কর্মীরা এটি দেখতে পাবেন।'],
  'form.saved_prefill': ['We reused the information you already provided.', 'আপনার আগে দেওয়া তথ্য স্বয়ংক্রিয়ভাবে বসানো হয়েছে।'],
  'status.pending': ['Pending', 'অপেক্ষমাণ'],
  'status.active': ['Active', 'সক্রিয়'],
  'status.approved': ['Approved', 'অনুমোদিত'],
  'status.rejected': ['Rejected', 'প্রত্যাখ্যাত'],
  'status.suspended': ['Suspended', 'স্থগিত'],
  'status.requested': ['Requested', 'অনুরোধকৃত'],
  'status.accepted': ['Accepted', 'গৃহীত'],
  'status.scheduled': ['Scheduled', 'নির্ধারিত'],
  'status.in_progress': ['In progress', 'চলমান'],
  'status.completed': ['Completed', 'সম্পন্ন'],
  'status.cancelled': ['Cancelled', 'বাতিল'],
  'status.disputed': ['Disputed', 'বিরোধ'],
  'status.sold': ['Sold', 'বিক্রি হয়েছে'],
  'status.delivered': ['Delivered', 'ডেলিভারি সম্পন্ন'],
  'status.shipped': ['Shipped', 'পাঠানো হয়েছে'],
  'status.processing': ['Processing', 'প্রক্রিয়াধীন'],
  'status.confirmed': ['Confirmed', 'নিশ্চিত'],
  'status.paid': ['Paid', 'পরিশোধিত'],
  'status.unpaid': ['Unpaid', 'অপরিশোধিত'],
  'status.open': ['Open', 'খোলা'],
  'status.resolved': ['Resolved', 'সমাধান হয়েছে'],
  'error.generic': ['Something went wrong. Please try again.', 'কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।'],
  'error.network': ['Network problem. Please check your connection.', 'নেটওয়ার্ক সমস্যা। সংযোগ যাচাই করুন।'],
  'error.auth_required': ['Please log in to continue.', 'চালিয়ে যেতে লগইন করুন।'],
  'error.rate_limited': ['Too many attempts. Please wait a moment.', 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ অপেক্ষা করুন।'],
  'error.not_found': ['Not found.', 'পাওয়া যায়নি।'],
  'error.permission_denied': ['You do not have permission for this action.', 'এই কাজের অনুমতি আপনার নেই।'],
  'error.csrf_failed': ['Your session expired. Please reload the page.', 'সেশন মেয়াদোত্তীর্ণ। পেজ রিলোড করুন।'],
  'error.field_required': ['Please fill in all required fields.', 'সব আবশ্যক তথ্য পূরণ করুন।'],
  'error.invalid_value': ['Invalid value.', 'অবৈধ তথ্য।'],
  'error.out_of_stock': ['Not enough stock for this item.', 'এই পণ্যের পর্যাপ্ত স্টক নেই।'],
  'error.campaign_inactive': ['This campaign is not accepting leads right now.', 'এই ক্যাম্পেইন এখন লিড নিচ্ছে না।'],
  'error.duplicate_lead': ['This lead was already submitted.', 'এই লিড আগেই জমা হয়েছে।'],
  'error.insufficient_balance': ['Not enough available balance.', 'পর্যাপ্ত উপলব্ধ ব্যালেন্স নেই।'],
  'error.role_required': ['Please complete your application first.', 'আগে আপনার আবেদন সম্পন্ন করুন।'],
  'error.not_configured': ['This feature is not configured yet.', 'এই সুবিধাটি এখনো কনফিগার করা হয়নি।'],
  'empty.loading': ['Loading...', 'লোড হচ্ছে...'],
  'empty.none': ['Nothing to show yet.', 'এখনো কিছু নেই।'],
  'demo.badge': ['DEMO', 'ডেমো'],
  'more.help': ['Help & Support', 'সহায়তা'],
  'more.faq': ['FAQ', 'সাধারণ প্রশ্ন'],
  'more.about': ['About SKP', 'SKP সম্পর্কে'],
  'more.policies': ['Policies', 'নীতিমালা'],
  'more.learning': ['Learning Center', 'লার্নিং সেন্টার'],
  'more.jobs': ['Jobs & Opportunities', 'চাকরি ও সুযোগ'],
  'more.advertise': ['Advertise with SKP', 'SKP-তে বিজ্ঞাপন'],
  'admin.title': ['Admin Control Center', 'অ্যাডমিন কন্ট্রোল সেন্টার'],
  'admin.dashboard': ['Dashboard', 'ড্যাশবোর্ড'],
  'admin.settings': ['Website Settings', 'ওয়েবসাইট সেটিংস'],
  'admin.homepage': ['Homepage Builder', 'হোমপেজ বিল্ডার'],
  'admin.banners': ['Banner Manager', 'ব্যানার ম্যানেজার'],
  'admin.forms': ['Form Builder', 'ফর্ম বিল্ডার'],
  'admin.modules': ['Module Manager', 'মডিউল ম্যানেজার'],
  'admin.categories': ['Category Manager', 'ক্যাটাগরি ম্যানেজার'],
  'admin.users': ['Users & Roles', 'ইউজার ও রোল'],
  'admin.finance': ['Payments & Wallet', 'পেমেন্ট ও ওয়ালেট'],
  'admin.ads': ['Advertisement Manager', 'বিজ্ঞাপন ম্যানেজার'],
  'admin.support': ['Support & Notifications', 'সহায়তা ও বিজ্ঞপ্তি'],
  'admin.reports': ['Reports & Analytics', 'রিপোর্ট ও অ্যানালিটিক্স'],
  'admin.translations': ['Translations', 'অনুবাদ'],
  'admin.audit': ['Audit Logs', 'অডিট লগ'],
  'admin.system': ['System & Backup', 'সিস্টেম ও ব্যাকআপ'],
  'admin.review': ['Approvals', 'অনুমোদন'],
};

const cache = new Map();

export function loadTranslations(lang = 'bn') {
  const key = lang === 'bn' ? 'bn' : 'en';
  if (cache.has(key)) return cache.get(key);
  const out = {};
  for (const [k, pair] of Object.entries(DEFAULT_TRANSLATIONS)) {
    out[k] = key === 'bn' ? pair[1] : pair[0];
  }
  try {
    for (const row of all('SELECT key, en, bn FROM translations')) {
      out[row.key] = key === 'bn' ? row.bn || row.en : row.en || row.bn;
    }
  } catch {
    /* translations table not migrated yet */
  }
  cache.set(key, out);
  return out;
}

export function invalidateTranslations() {
  cache.clear();
}

export function t(lang, key, fallback) {
  const dict = loadTranslations(lang);
  return dict[key] ?? fallback ?? key;
}

/** Admin editable translation rows (defaults + overrides). */
export function translationRows() {
  const overrides = new Map();
  try {
    for (const row of all('SELECT key, namespace, en, bn FROM translations')) overrides.set(row.key, row);
  } catch {
    /* ignore */
  }
  return Object.entries(DEFAULT_TRANSLATIONS).map(([key, pair]) => {
    const override = overrides.get(key);
    return {
      key,
      namespace: override?.namespace || key.split('.')[0],
      en: override?.en ?? pair[0],
      bn: override?.bn ?? pair[1],
      overridden: Boolean(override),
    };
  });
}

export function upsertTranslation(key, en, bn, namespace = 'common') {
  run(
    `INSERT INTO translations(key, namespace, en, bn, updated_at) VALUES(?,?,?,?,datetime('now'))
     ON CONFLICT(key) DO UPDATE SET en=excluded.en, bn=excluded.bn, namespace=excluded.namespace, updated_at=datetime('now')`,
    key,
    namespace,
    en,
    bn
  );
  invalidateTranslations();
}

export function dbTranslationCount() {
  try {
    return get('SELECT COUNT(*) AS c FROM translations').c;
  } catch {
    return 0;
  }
}
