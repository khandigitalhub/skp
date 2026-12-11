import crypto from 'node:crypto';
import { all, get, run, tx } from './db.js';
import { hashPassword } from './security.js';
import { seedLocations, findLocation } from './locations.js';

/**
 * Idempotent seed. Safe to run on every boot: existing rows are never overwritten,
 * so Admin edits are preserved. Demo rows are flagged is_demo=1 and labelled DEMO in the UI.
 */

const ROLES = [
  ['buyer', 'Buyer', 'ক্রেতা', 'Browse and purchase on SKP'],
  ['seller', 'Seller', 'বিক্রেতা', 'Sell products in a shop'],
  ['service_provider', 'Service Provider', 'সেবা প্রদানকারী', 'Offer and deliver services'],
  ['individual_lister', 'Individual Lister', 'ব্যক্তিগত বিজ্ঞাপনদাতা', 'Post Buy & Sell listings'],
  ['cpa_promoter', 'CPA Promoter', 'সিপিএ প্রমোটার', 'Promote campaigns for validated commission'],
  ['advertiser', 'Advertiser', 'বিজ্ঞাপনদাতা', 'Run advertisements and CPA campaigns'],
  ['admin', 'Admin', 'অ্যাডমিন', 'Platform administration'],
];

const ADMIN_PERMISSIONS = {
  super_admin: ['*'],
  catalog_manager: ['categories', 'products', 'services', 'listings', 'homepage', 'banners'],
  support: ['support', 'users', 'notifications', 'reports'],
  finance: ['finance', 'withdrawals', 'cpa', 'reports'],
  moderator: ['listings', 'reports', 'products', 'services', 'support'],
};

const MODULES = [
  ['shopping', 'Shopping', 'শপিং', '/shopping', '🛍️', 1],
  ['service', 'Service', 'সেবা', '/services', '🛠️', 2],
  ['buy_sell', 'Buy & Sell', 'কিনুন ও বিক্রি করুন', '/buy-sell', '🤝', 3],
  ['cpa_marketing', 'CPA Marketing', 'সিপিএ মার্কেটিং', '/cpa', '📣', 4],
  ['others', 'Others', 'অন্যান্য', '/more', '▦', 5],
];

const BANNER_GROUPS = [
  ['hero', 'Hero Slider', 'হিরো স্লাইডার', 1, 5, 'slide'],
  ['professional_offers', 'Professional Offers', 'প্রফেশনাল অফার', 1, 6, 'fade'],
  ['product_promotions', 'Product Promotions', 'পণ্য প্রচার', 1, 5, 'slide'],
  ['service_promotions', 'Service Promotions', 'সেবা প্রচার', 1, 7, 'slide'],
  ['cpa_promotions', 'CPA Promotions', 'সিপিএ প্রচার', 1, 7, 'fade'],
  ['special_offers', 'Special Offers', 'বিশেষ অফার', 1, 5, 'slide'],
  ['featured_business', 'Featured Businesses', 'ফিচার্ড ব্যবসা', 1, 8, 'slide'],
  ['ad_banners', 'Slim Ad Banners', 'স্লিম অ্যাড ব্যানার', 1, 8, 'slide'],
];

const SECTIONS = [
  ['hero_slider', 'Hero Slider', 'হিরো স্লাইডার', 'banner', 5],
  ['main_categories', 'Explore Categories', 'ক্যাটাগরি দেখুন', 'grid', 10],
  ['popular_services', 'Popular Services', 'জনপ্রিয় সেবা', 'round', 20],
  ['hot_products', 'Popular Products & Hot Offers', 'জনপ্রিয় পণ্য ও হট অফার', 'products', 30],
  ['special_offers', 'Special Offers', 'বিশেষ অফার', 'banner', 40],
  ['featured_businesses', 'Featured Businesses', 'ফিচার্ড ব্যবসা', 'banner', 50],
  ['slim_ad', 'Promote your business on SKP', 'SKP-তে আপনার ব্যবসা প্রচার করুন', 'slim', 60],
];

const CATEGORIES = {
  shopping: [
    ['Electronics', 'ইলেকট্রনিক্স', 'electronics', '💻'],
    ['Mobile & Accessories', 'মোবাইল ও অ্যাক্সেসরিজ', 'mobile-accessories', '📱'],
    ['Computer & Laptop', 'কম্পিউটার ও ল্যাপটপ', 'computer-laptop', '🖥️'],
    ['Fashion', 'ফ্যাশন', 'fashion', '👗'],
    ['Shoes & Bags', 'জুতা ও ব্যাগ', 'shoes-bags', '👟'],
    ['Home & Furniture', 'হোম ও ফার্নিচার', 'home-furniture', '🛋️'],
    ['Beauty', 'বিউটি', 'beauty', '💅'],
    ['Grocery & Food', 'মুদি ও খাবার', 'grocery-food', '🛒'],
    ['Baby & Kids', 'শিশু ও বাচ্চা', 'baby-kids', '🍼'],
    ['Sports', 'স্পোর্টস', 'sports', '🏏'],
    ['Books & Stationery', 'বই ও স্টেশনারি', 'books-stationery', '📚'],
    ['Automotive', 'অটোমোটিভ', 'automotive', '🚗'],
    ['Other', 'অন্যান্য', 'other', '📦'],
  ],
  service: [
    ['Electrician', 'ইলেকট্রিশিয়ান', 'electrician', '⚡'],
    ['Plumbing', 'প্লাম্বিং', 'plumbing', '🔧'],
    ['AC & Electronics Repair', 'এসি ও ইলেকট্রনিক্স মেরামত', 'ac-electronics-repair', '❄️'],
    ['Cleaning', 'ক্লিনিং', 'cleaning', '🧹'],
    ['Beauty & Salon', 'বিউটি ও সেলুন', 'beauty-salon', '💇'],
    ['Education & Tutoring', 'শিক্ষা ও টিউশন', 'education-tutoring', '📖'],
    ['Transport & Moving', 'পরিবহন ও শিফটিং', 'transport-moving', '🚚'],
    ['IT & Technology', 'আইটি ও টেকনোলজি', 'it-technology', '💻'],
    ['Photography & Design', 'ফটোগ্রাফি ও ডিজাইন', 'photography-design', '📷'],
    ['Events & Catering', 'ইভেন্ট ও ক্যাটারিং', 'events-catering', '🎉'],
    ['Professional', 'প্রফেশনাল', 'professional', '💼'],
    ['Other', 'অন্যান্য', 'other', '🛠️'],
  ],
  buy_sell: [
    ['Mobile & Electronics', 'মোবাইল ও ইলেকট্রনিক্স', 'mobile-electronics', '📱'],
    ['Computers', 'কম্পিউটার', 'computers', '🖥️'],
    ['Vehicles', 'যানবাহন', 'vehicles', '🏍️'],
    ['Furniture', 'ফার্নিচার', 'furniture', '🪑'],
    ['Home Appliances', 'হোম অ্যাপ্লায়েন্স', 'home-appliances', '🔌'],
    ['Fashion', 'ফ্যাশন', 'fashion', '👕'],
    ['Sports & Fitness', 'স্পোর্টস ও ফিটনেস', 'sports-fitness', '🏋️'],
    ['Books', 'বই', 'books', '📚'],
    ['Business Equipment', 'ব্যবসার সরঞ্জাম', 'business-equipment', '🏭'],
    ['Other', 'অন্যান্য', 'other', '📦'],
  ],
  cpa_marketing: [
    ['Lead Generation', 'লিড জেনারেশন', 'lead-generation', '📥'],
    ['Product Promotion', 'পণ্য প্রচার', 'product-promotion', '🛒'],
    ['App Install', 'অ্যাপ ইনস্টল', 'app-install', '📲'],
    ['Website Registration', 'ওয়েবসাইট রেজিস্ট্রেশন', 'website-registration', '📝'],
    ['Service Promotion', 'সেবা প্রচার', 'service-promotion', '🛠️'],
    ['Business Promotion', 'ব্যবসা প্রচার', 'business-promotion', '🏢'],
    ['Survey & Approved Action', 'সার্ভে ও অনুমোদিত অ্যাকশন', 'survey-action', '📊'],
    ['Affiliate Offer', 'অ্যাফিলিয়েট অফার', 'affiliate-offer', '🔗'],
  ],
};

const PAYMENT_METHODS = [
  ['cod', 'Cash on Delivery', 'ক্যাশ অন ডেলিভারি', 'Pay the delivery agent in cash when your order arrives.', 'অর্ডার হাতে পেয়ে ডেলিভারি এজেন্টকে নগদ পরিশোধ করুন।', 'cod', 1, 10, '{}'],
  ['bkash_manual', 'bKash (manual)', 'বিকাশ (ম্যানুয়াল)', 'Send money to the number the Admin publishes, then submit the transaction ID for verification.', 'অ্যাডমিনের দেওয়া নম্বরে সেন্ড মানি করে ট্রানজেকশন আইডি জমা দিন।', 'manual', 0, 20, '{}'],
  ['nagad_manual', 'Nagad (manual)', 'নগদ (ম্যানুয়াল)', 'Send money to the published Nagad number, then submit the transaction ID.', 'প্রকাশিত নগদ নম্বরে সেন্ড মানি করে ট্রানজেকশন আইডি জমা দিন।', 'manual', 0, 30, '{}'],
];

const SETTINGS = {
  brand: {
    name: 'SKP',
    short_name: 'SKP',
    full_name: 'Shahin Khan Platform',
    tagline_en: 'Together We Grow...',
    tagline_bn: 'একসাথে এগিয়ে যাই...',
    logo_url: '/assets/logo.svg',
    favicon_url: '/assets/logo.svg',
    app_icon_url: '/assets/icon.svg',
    primary_color: '#103b9b',
    accent_color: '#c9a227',
    font: 'system',
    theme_mode: 'light',
  },
  contact: {
    phone: '',
    email: '',
    whatsapp: '',
    address_en: '',
    address_bn: '',
    support_hours: 'Sat–Thu, 10:00–18:00',
  },
  social: { facebook: '', instagram: '', youtube: '', linkedin: '' },
  seo: {
    title_en: 'SKP — Together We Grow',
    title_bn: 'এসকেপি — একসাথে এগিয়ে যাই',
    description_en: 'Shopping, services, Buy & Sell and CPA marketing in one trusted platform.',
    description_bn: 'শপিং, সেবা, কিনুন-বিক্রি করুন ও সিপিএ মার্কেটিং—সব এক প্ল্যাটফর্মে।',
    keywords: 'SKP, marketplace, Bangladesh, service, CPA',
  },
  commerce: {
    currency: 'BDT',
    default_commission_percent: 5,
    delivery_fee: 60,
    min_withdrawal: 500,
    withdrawal_schedule: 'weekly',
    order_prefix: 'SKP',
    demo_visible: true,
  },
  locale: { default_language: 'bn', supported: ['bn', 'en'] },
  legal: {
    terms_updated: '2026-01-01',
    refund_window_days: 7,
    account_retention_days: 30,
  },
  maintenance: { enabled: false, message_en: 'SKP is under maintenance.', message_bn: 'SKP রক্ষণাবেক্ষণে আছে।' },
};

const CMS_PAGES = [
  ['about', 'About SKP', 'SKP সম্পর্কে', 'SKP is a multi-module platform for shopping, services, classifieds and verified CPA marketing. Together We Grow.', 'SKP একটি বহুমুখী প্ল্যাটফর্ম—শপিং, সেবা, বিজ্ঞাপন এবং যাচাইকৃত সিপিএ মার্কেটিং। একসাথে এগিয়ে যাই।'],
  ['privacy', 'Privacy Policy', 'গোপনীয়তা নীতি', 'We collect the minimum data needed to run your account, orders and payouts. Addresses and payout details are private and only visible to authorized staff. You can request account deletion at any time.', 'আমরা অ্যাকাউন্ট, অর্ডার ও পেআউট পরিচালনার জন্য ন্যূনতম তথ্য সংগ্রহ করি। ঠিকানা ও পেআউট তথ্য গোপনীয় এবং শুধু অনুমোদিত কর্মীরা দেখতে পারেন। আপনি যেকোনো সময় অ্যাকাউন্ট মুছে ফেলার অনুরোধ করতে পারেন।'],
  ['terms', 'Terms of Service', 'ব্যবহারের শর্তাবলি', 'Use SKP lawfully and honestly. Prohibited items and fraudulent leads are not allowed. CPA earnings depend on validated conversions only. Admin may suspend accounts that break these terms.', 'SKP আইনসম্মত ও সৎভাবে ব্যবহার করুন। নিষিদ্ধ পণ্য ও ভুয়া লিড নিষিদ্ধ। সিপিএ আয় শুধু যাচাইকৃত কনভার্সনের ওপর নির্ভর করে। শর্ত ভঙ্গ করলে অ্যাডমিন অ্যাকাউন্ট স্থগিত করতে পারে।'],
  ['refund', 'Refund Policy', 'রিফান্ড নীতি', 'Report a damaged or wrong item within the configured refund window. Approved refunds are credited to your SKP wallet or returned through the original payment method where a gateway is active.', 'নির্ধারিত সময়ের মধ্যে ভুল বা ক্ষতিগ্রস্ত পণ্য রিপোর্ট করুন। অনুমোদিত রিফান্ড আপনার SKP ওয়ালেটে যোগ হবে অথবা গেটওয়ে সক্রিয় থাকলে মূল মাধ্যমে ফেরত দেওয়া হবে।'],
  ['seller-policy', 'Seller Policy', 'বিক্রেতা নীতি', 'Sellers must describe products accurately, keep stock updated and follow delivery and return commitments. Commission is set by the Admin and shown in your statements.', 'বিক্রেতাকে পণ্যের সঠিক বর্ণনা দিতে হবে, স্টক হালনাগাদ রাখতে হবে এবং ডেলিভারি ও রিটার্ন প্রতিশ্রুতি মানতে হবে। কমিশন অ্যাডমিন নির্ধারণ করেন এবং আপনার স্টেটমেন্টে দেখানো হয়।'],
  ['provider-policy', 'Service Provider Policy', 'সেবা প্রদানকারী নীতি', 'Providers must hold the skills and licences their service legally requires, confirm bookings promptly and keep customer addresses private.', 'সেবা প্রদানকারীকে আইনত প্রয়োজনীয় দক্ষতা ও লাইসেন্স থাকতে হবে, দ্রুত বুকিং নিশ্চিত করতে হবে এবং গ্রাহকের ঠিকানা গোপন রাখতে হবে।'],
  ['cpa-policy', 'CPA Marketing Policy', 'সিপিএ মার্কেটিং নীতি', 'Clicks are never paid automatically. Commission is credited only for validated conversions that meet the campaign rules. Fake leads, self-referrals, bots and spam are rejected and may close your account.', 'ক্লিক কখনো স্বয়ংক্রিয়ভাবে পরিশোধযোগ্য নয়। ক্যাম্পেইন নিয়ম পূরণকারী যাচাইকৃত কনভার্সনের জন্য শুধু কমিশন যোগ হয়। ভুয়া লিড, স্ব-রেফারেল, বট ও স্প্যাম প্রত্যাখ্যাত হবে এবং অ্যাকাউন্ট বন্ধ হতে পারে।'],
  ['faq', 'Frequently Asked Questions', 'সাধারণ প্রশ্নোত্তর', 'How do I register? Use your mobile number and a password. When do I need more information? Only when an action needs it — for example a delivery address at your first checkout.', 'কীভাবে রেজিস্ট্রেশন করব? মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে। আরও তথ্য কখন লাগবে? শুধু যখন প্রয়োজন—যেমন প্রথম চেকআউটে ডেলিভারি ঠিকানা।'],
  ['contact', 'Contact SKP', 'SKP-তে যোগাযোগ', 'Open a support ticket from the Support icon or the More menu. The Admin publishes contact details under Website Settings.', 'সহায়তা আইকন বা More মেনু থেকে টিকিট খুলুন। অ্যাডমিন ওয়েবসাইট সেটিংসে যোগাযোগের তথ্য প্রকাশ করেন।'],
];

/** Dynamic forms: the Admin can add/rename/reorder fields without a code change. */
const FORMS = [
  {
    form_key: 'address',
    module_key: 'shopping',
    stage: 'first_order',
    title_en: 'Delivery address',
    title_bn: 'ডেলিভারি ঠিকানা',
    description_en: 'Asked only when you place your first order. Later orders reuse this address.',
    description_bn: 'প্রথম অর্ডারের সময় একবারই চাওয়া হয়। পরের অর্ডারে এই ঠিকানা স্বয়ংক্রিয়ভাবে বসে যায়।',
    fields: [
      ['label', 'select', 'Address label', 'ঠিকানার ধরন', 1, 0, ['home', 'office', 'other']],
      ['recipient', 'text', 'Recipient full name', 'গ্রহণকারীর পূর্ণ নাম', 1, 1, []],
      ['phone', 'phone', 'Contact number', 'যোগাযোগ নম্বর', 1, 1, []],
      ['alt_phone', 'phone', 'Alternate number', 'বিকল্প নম্বর', 1, 0, []],
      ['country', 'select', 'Country', 'দেশ', 1, 1, ['BD', 'IN', 'NP', 'PK', 'MY', 'AE', 'SA', 'US', 'GB', 'Other']],
      ['division', 'text', 'Division / Province', 'বিভাগ / প্রদেশ', 2, 1, []],
      ['district', 'text', 'District / City', 'জেলা / শহর', 2, 1, []],
      ['thana', 'text', 'Thana / Upazila', 'থানা / উপজেলা', 2, 0, []],
      ['area', 'text', 'Area', 'এলাকা', 2, 0, []],
      ['street', 'textarea', 'House / Road / Flat', 'বাড়ি / রোড / ফ্ল্যাট', 2, 1, []],
      ['postcode', 'text', 'Postcode', 'পোস্টকোড', 2, 0, []],
      ['instructions', 'textarea', 'Delivery instructions', 'ডেলিভারি নির্দেশনা', 3, 0, []],
    ],
  },
  {
    form_key: 'seller_application',
    module_key: 'shopping',
    stage: 'seller_onboarding',
    role_key: 'seller',
    title_en: 'Seller application',
    title_bn: 'বিক্রেতা আবেদন',
    description_en: 'Asked the first time you open a shop. Nothing is public until the Admin approves it.',
    description_bn: 'প্রথমবার দোকান খোলার সময় চাওয়া হয়। অ্যাডমিন অনুমোদনের আগে কিছুই প্রকাশ্যে যায় না।',
    fields: [
      ['full_name', 'text', 'Full name', 'পূর্ণ নাম', 1, 1, []],
      ['phone', 'phone', 'Contact number', 'যোগাযোগ নম্বর', 1, 1, []],
      ['shop_name', 'text', 'Shop name', 'দোকানের নাম', 1, 1, []],
      ['shop_type', 'select', 'Shop type', 'দোকানের ধরন', 1, 1, ['individual', 'business']],
      ['shop_address', 'textarea', 'Shop address / service area', 'দোকানের ঠিকানা / সার্ভিস এলাকা', 2, 1, []],
      ['shop_description', 'textarea', 'Shop description', 'দোকানের বিবরণ', 2, 0, []],
      ['trade_license', 'text', 'Trade licence number (if applicable)', 'ট্রেড লাইসেন্স নম্বর (প্রযোজ্য হলে)', 2, 0, []],
      ['return_policy', 'textarea', 'Return & delivery policy', 'রিটার্ন ও ডেলিভারি নীতি', 2, 1, []],
      ['settlement_method', 'select', 'Settlement method', 'সেটেলমেন্ট পদ্ধতি', 3, 1, ['bkash', 'nagad', 'bank']],
      ['settlement_number', 'text', 'Settlement number / account', 'সেটেলমেন্ট নম্বর / অ্যাকাউন্ট', 3, 1, []],
    ],
  },
  {
    form_key: 'provider_application',
    module_key: 'service',
    stage: 'provider_onboarding',
    role_key: 'service_provider',
    title_en: 'Service provider application',
    title_bn: 'সেবা প্রদানকারী আবেদন',
    description_en: 'Asked before your first service listing.',
    description_bn: 'প্রথম সেবা যোগ করার আগে চাওয়া হয়।',
    fields: [
      ['full_name', 'text', 'Full name', 'পূর্ণ নাম', 1, 1, []],
      ['phone', 'phone', 'Contact number', 'যোগাযোগ নম্বর', 1, 1, []],
      ['category', 'select', 'Primary service category', 'প্রধান সেবা ক্যাটাগরি', 1, 1, ['electrician', 'plumbing', 'ac-electronics-repair', 'cleaning', 'beauty-salon', 'education-tutoring', 'transport-moving', 'it-technology', 'photography-design', 'events-catering', 'professional', 'other']],
      ['skills', 'textarea', 'Skills and experience', 'দক্ষতা ও অভিজ্ঞতা', 2, 1, []],
      ['bio', 'textarea', 'Short introduction', 'সংক্ষিপ্ত পরিচিতি', 2, 1, []],
      ['service_area', 'text', 'Service area', 'সেবা এলাকা', 2, 1, []],
      ['experience_years', 'number', 'Years of experience', 'অভিজ্ঞতা (বছর)', 2, 0, []],
      ['starting_price', 'number', 'Starting price (BDT)', 'শুরুর মূল্য (টাকা)', 3, 0, []],
      ['portfolio_url', 'url', 'Portfolio link', 'পোর্টফোলিও লিংক', 3, 0, []],
      ['licence', 'text', 'Training / licence (if legally required)', 'প্রশিক্ষণ / লাইসেন্স (আইনত প্রয়োজন হলে)', 3, 0, []],
    ],
  },
  {
    form_key: 'cpa_promoter_application',
    module_key: 'cpa_marketing',
    stage: 'cpa_onboarding',
    role_key: 'cpa_promoter',
    title_en: 'CPA promoter application',
    title_bn: 'সিপিএ প্রমোটার আবেদন',
    description_en: 'Asked before you can apply to restricted campaigns.',
    description_bn: 'সীমাবদ্ধ ক্যাম্পেইনে আবেদনের আগে চাওয়া হয়।',
    fields: [
      ['full_name', 'text', 'Full name', 'পূর্ণ নাম', 1, 1, []],
      ['phone', 'phone', 'Contact number', 'যোগাযোগ নম্বর', 1, 1, []],
      ['email', 'email', 'Email', 'ইমেইল', 1, 0, []],
      ['education', 'text', 'Education', 'শিক্ষাগত যোগ্যতা', 1, 0, []],
      ['skills', 'textarea', 'Skills', 'দক্ষতা', 2, 1, []],
      ['experience', 'textarea', 'Marketing experience', 'মার্কেটিং অভিজ্ঞতা', 2, 1, []],
      ['channels', 'multiselect', 'Promotion channels', 'প্রচারের মাধ্যম', 2, 1, ['website', 'facebook', 'youtube', 'tiktok', 'instagram', 'email', 'other']],
      ['channel_url', 'url', 'Primary channel URL', 'প্রধান চ্যানেল URL', 2, 0, []],
      ['traffic_countries', 'text', 'Expected traffic countries', 'প্রত্যাশিত ট্রাফিক দেশ', 3, 0, []],
      ['bio', 'textarea', 'Short bio', 'সংক্ষিপ্ত পরিচিতি', 3, 0, []],
      ['policy_consent', 'checkbox', 'I agree to the CPA policy: no spam, no fake leads, no self-referral.', 'আমি সিপিএ নীতি মেনে চলব: স্প্যাম নয়, ভুয়া লিড নয়, স্ব-রেফারেল নয়।', 3, 1, []],
    ],
  },
  {
    form_key: 'lister_profile',
    module_key: 'buy_sell',
    stage: 'first_listing',
    role_key: 'individual_lister',
    title_en: 'Lister profile',
    title_bn: 'বিজ্ঞাপনদাতার প্রোফাইল',
    description_en: 'Asked before your first Buy & Sell listing.',
    description_bn: 'প্রথম কিনুন-বিক্রি বিজ্ঞাপনের আগে চাওয়া হয়।',
    fields: [
      ['full_name', 'text', 'Full name', 'পূর্ণ নাম', 1, 1, []],
      ['phone', 'phone', 'Contact number', 'যোগাযোগ নম্বর', 1, 1, []],
      ['city', 'text', 'Current city / area', 'বর্তমান শহর / এলাকা', 1, 1, []],
      ['bio', 'textarea', 'About you', 'আপনার সম্পর্কে', 2, 0, []],
      ['contact_privacy', 'select', 'Show my number in listings', 'বিজ্ঞাপনে নম্বর দেখাবেন কি?', 2, 1, ['chat', 'phone', 'both']],
      ['ownership_declaration', 'checkbox', 'I own this item and it is legal to sell.', 'পণ্যটি আমার নিজের এবং বিক্রি করা বৈধ।', 2, 1, []],
    ],
  },
  {
    form_key: 'advertiser_application',
    module_key: 'cpa_marketing',
    stage: 'advertiser_onboarding',
    role_key: 'advertiser',
    title_en: 'Advertiser application',
    title_bn: 'বিজ্ঞাপনদাতা আবেদন',
    description_en: 'Business profile for running ads and campaigns.',
    description_bn: 'বিজ্ঞাপন ও ক্যাম্পেইন চালানোর ব্যবসায়িক প্রোফাইল।',
    fields: [
      ['business_name', 'text', 'Business name', 'ব্যবসার নাম', 1, 1, []],
      ['contact_person', 'text', 'Contact person', 'যোগাযোগ ব্যক্তি', 1, 1, []],
      ['phone', 'phone', 'Contact number', 'যোগাযোগ নম্বর', 1, 1, []],
      ['website', 'url', 'Website / social page', 'ওয়েবসাইট / সোশ্যাল পেজ', 1, 0, []],
      ['country', 'select', 'Country', 'দেশ', 2, 1, ['BD', 'IN', 'NP', 'PK', 'MY', 'AE', 'SA', 'US', 'GB', 'Other']],
      ['business_address', 'textarea', 'Business address', 'ব্যবসার ঠিকানা', 2, 1, []],
      ['description', 'textarea', 'Business description', 'ব্যবসার বিবরণ', 2, 1, []],
      ['billing_details', 'textarea', 'Billing details (private)', 'বিলিং তথ্য (গোপনীয়)', 3, 0, []],
      ['legal_verification', 'text', 'Legal / tax registration (if applicable)', 'লিগ্যাল / ট্যাক্স রেজিস্ট্রেশন (প্রযোজ্য হলে)', 3, 0, []],
    ],
  },
  {
    form_key: 'withdrawal',
    module_key: 'wallet',
    stage: 'withdrawal',
    title_en: 'Withdrawal request',
    title_bn: 'উত্তোলন অনুরোধ',
    description_en: 'Payout details are stored privately for finance review.',
    description_bn: 'পেআউট তথ্য গোপনে সংরক্ষিত থাকে, শুধু ফাইন্যান্স দল দেখে।',
    fields: [
      ['method', 'select', 'Payout method', 'পেআউট পদ্ধতি', 1, 1, ['bkash', 'nagad', 'bank']],
      ['account_number', 'text', 'Account / mobile number', 'অ্যাকাউন্ট / মোবাইল নম্বর', 1, 1, []],
      ['account_name', 'text', 'Account holder name', 'অ্যাকাউন্ট হোল্ডারের নাম', 1, 1, []],
      ['note', 'textarea', 'Note (optional)', 'নোট (ঐচ্ছিক)', 1, 0, []],
    ],
  },
];

function settingGet(key) {
  return get('SELECT * FROM site_settings WHERE setting_key=?', key);
}

function seedRoles() {
  for (const [key, en, bn, desc] of ROLES) {
    run('INSERT OR IGNORE INTO roles(role_key,name_en,name_bn,description) VALUES(?,?,?,?)', key, en, bn, desc);
  }
  for (const [role, perms] of Object.entries(ADMIN_PERMISSIONS)) {
    for (const perm of perms) {
      run('INSERT OR IGNORE INTO admin_permissions(admin_role,permission_key) VALUES(?,?)', role, perm);
    }
  }
}

function seedModules() {
  for (const [key, en, bn, route, icon, order] of MODULES) {
    run(
      `INSERT OR IGNORE INTO feature_flags(module_key,label_en,label_bn,route,icon,enabled,sort_order) VALUES(?,?,?,?,?,1,?)`,
      key,
      en,
      bn,
      route,
      icon,
      order
    );
  }
}

function seedBanners() {
  for (const [key, en, bn, autoplay, interval, transition] of BANNER_GROUPS) {
    run(
      `INSERT OR IGNORE INTO banner_groups(group_key,title_en,title_bn,autoplay,interval_seconds,transition) VALUES(?,?,?,?,?,?)`,
      key,
      en,
      bn,
      autoplay,
      interval,
      transition
    );
  }
  const heroBanners = [
    ['One platform. More possibilities.', 'Shop · Service · Buy & Sell · Earn', '/assets/banner-hero-1.svg', '/shopping', 'Explore SKP'],
    ['Grow your income with verified campaigns', 'Commission only on validated conversions', '/assets/banner-hero-2.svg', '/cpa', 'See campaigns'],
    ['Trusted services, near you', 'Book vetted professionals in minutes', '/assets/banner-hero-3.svg', '/services', 'Find a service'],
  ];
  heroBanners.forEach(([title, subtitle, image, target, cta], index) => {
    const exists = get('SELECT 1 AS ok FROM banners WHERE group_key=? AND image_url=?', 'hero', image);
    if (!exists) {
      run(
        `INSERT INTO banners(group_key,title,subtitle,image_url,alt_text,cta_text,target_url,sort_order) VALUES(?,?,?,?,?,?,?,?)`,
        'hero',
        title,
        subtitle,
        image,
        title,
        cta,
        target,
        index + 1
      );
    }
  });
  const extras = [
    ['special_offers', 'Special offer: save on everyday essentials', 'Limited-time discounts from verified sellers', '/assets/banner-offer.svg', '/shopping?sort=discount', 'Shop offers'],
    ['ad_banners', 'Promote your business on SKP', 'Reach buyers across Bangladesh', '/assets/banner-ad.svg', '/more/advertise', 'Learn more'],
    ['featured_business', 'Featured business', 'Businesses approved by the SKP team', '/assets/banner-featured.svg', '/shopping', 'Browse'],
  ];
  extras.forEach(([group, title, subtitle, image, target, cta]) => {
    if (!get('SELECT 1 AS ok FROM banners WHERE group_key=? AND image_url=?', group, image)) {
      run(
        `INSERT INTO banners(group_key,title,subtitle,image_url,alt_text,cta_text,target_url,sort_order) VALUES(?,?,?,?,?,?,?,1)`,
        group,
        title,
        subtitle,
        image,
        title,
        cta,
        target
      );
    }
  });
}

function seedSections() {
  for (const [key, en, bn, layout, order] of SECTIONS) {
    if (!get('SELECT 1 AS ok FROM homepage_sections WHERE section_key=?', key)) {
      run(
        `INSERT INTO homepage_sections(section_key,title_en,title_bn,layout,sort_order,is_active,is_system) VALUES(?,?,?,?,?,1,1)`,
        key,
        en,
        bn,
        layout,
        order
      );
    }
  }
}

function seedCategories() {
  for (const [moduleKey, list] of Object.entries(CATEGORIES)) {
    list.forEach(([en, bn, slug, icon], index) => {
      run(
        `INSERT OR IGNORE INTO categories(module_key,name_en,name_bn,slug,icon,sort_order,is_active) VALUES(?,?,?,?,?,?,1)`,
        moduleKey,
        en,
        bn,
        slug,
        icon,
        index + 1
      );
    });
  }
}

function seedPaymentMethods() {
  for (const [key, en, bn, ien, ibn, kind, active, order, config] of PAYMENT_METHODS) {
    run(
      `INSERT OR IGNORE INTO payment_methods(method_key,label_en,label_bn,instructions_en,instructions_bn,kind,is_active,sort_order,config) VALUES(?,?,?,?,?,?,?,?,?)`,
      key,
      en,
      bn,
      ien,
      ibn,
      kind,
      active,
      order,
      config
    );
  }
}

function seedSettings() {
  for (const [key, value] of Object.entries(SETTINGS)) {
    if (!settingGet(key)) {
      const isPublic = ['brand', 'contact', 'social', 'seo', 'locale', 'commerce', 'maintenance', 'install_popup'].includes(key);
      run(
        'INSERT INTO site_settings(setting_key,setting_value,is_public) VALUES(?,?,?)',
        key,
        JSON.stringify(value),
        isPublic ? 1 : 0
      );
    }
  }
  /* App install promotion popup: Admin-editable, shown on the homepage. */
  run(
    'INSERT OR IGNORE INTO site_settings(setting_key,setting_value,is_public) VALUES(?,?,1)',
    'install_popup',
    JSON.stringify({
      enabled: false,
      title_bn: 'SKP অ্যাপ ইনস্টল করুন',
      title_en: 'Install the SKP app',
      body_bn: 'দ্রুত অর্ডার, অফার নোটিফিকেশন ও সহজ ব্যবহারের জন্য হোম স্ক্রিনে SKP যোগ করুন।',
      body_en: 'Add SKP to your home screen for faster ordering and offer notifications.',
      image_url: '',
      install_url: '',
      delay_seconds: 3,
      visible_seconds: 0,
      repeat_after_hours: 24,
      audience: 'all',
      reward_coins: 0,
      reward_note_bn: 'ইনস্টল যাচাই হলে রিওয়ার্ড দেওয়া হবে।',
      reward_note_en: 'Reward is granted only after the install is verified.',
    })
  );

  for (const [slug, en, bn, bodyEn, bodyBn] of CMS_PAGES) {
    run(
      'INSERT OR IGNORE INTO cms_pages(slug,title_en,title_bn,body_en,body_bn) VALUES(?,?,?,?,?)',
      slug,
      en,
      bn,
      bodyEn,
      bodyBn
    );
  }
  const integrations = [
    ['payment_gateway', 'Payment gateway', 'Payment gateway keys are not configured. Manual/COD methods only.'],
    ['email_provider', 'Email provider', 'No email provider key configured; notifications are in-app only.'],
    ['sms_provider', 'SMS provider', 'No SMS provider key configured; OTP SMS is disabled.'],
    ['object_storage', 'Object storage', 'Uploads are stored on the app server disk.'],
  ];
  for (const [key, label, note] of integrations) {
    run(
      'INSERT OR IGNORE INTO integration_settings(key,value,configured) VALUES(?,?,0)',
      key,
      JSON.stringify({ label, note })
    );
  }
}

function seedForms() {
  for (const form of FORMS) {
    let definition = get('SELECT * FROM form_definitions WHERE form_key=? AND is_active=1', form.form_key);
    if (!definition) {
      run(
        `INSERT INTO form_definitions(form_key,module_key,stage,role_key,title_en,title_bn,description_en,description_bn,version,is_active)
         VALUES(?,?,?,?,?,?,?,?,1,1)`,
        form.form_key,
        form.module_key,
        form.stage,
        form.role_key || null,
        form.title_en,
        form.title_bn,
        form.description_en,
        form.description_bn
      );
      definition = get('SELECT * FROM form_definitions WHERE form_key=? AND is_active=1', form.form_key);
    }
    form.fields.forEach(([key, type, en, bn, step, required, options], index) => {
      const exists = get('SELECT 1 AS ok FROM form_fields WHERE form_id=? AND field_key=?', definition.id, key);
      if (exists) return;
      run(
        `INSERT INTO form_fields(form_id,field_key,type,label_en,label_bn,options,step,sort_order,is_required,visibility,is_active)
         VALUES(?,?,?,?,?,?,?,?,?,?,1)`,
        definition.id,
        key,
        type,
        en,
        bn,
        JSON.stringify(options || []),
        step,
        index + 1,
        required ? 1 : 0,
        type === 'phone' || type === 'address' ? 'private' : 'private'
      );
    });
  }
}

function seedDemoContent() {
  const commerce = settingGet('commerce');
  const demoVisible = commerce ? JSON.parse(commerce.setting_value).demo_visible !== false : true;
  if (!demoVisible) return;
  if (get('SELECT 1 AS ok FROM products WHERE is_demo=1 LIMIT 1')) return;

  const cat = (module, slug) => get('SELECT id FROM categories WHERE module_key=? AND slug=?', module, slug)?.id || null;
  // Demo content is spread over real areas so the location filter is demonstrable.
  const dhakaArea = findLocation({ division: 'Dhaka', district: 'Dhaka', upazila: 'Mohammadpur' });
  const dhakaDistrict = findLocation({ division: 'Dhaka', district: 'Dhaka' });
  const ctgDistrict = findLocation({ division: 'Chattogram', district: 'Chattogram' });
  const bdCountry = get("SELECT id FROM locations WHERE type='country' AND country_code='BD'");
  // Demo listings and services need an owner row; this account cannot be logged
  // into (random secret) and is only referenced by is_demo content.
  let demoOwner = get("SELECT id FROM users WHERE phone='01700000099'");
  if (!demoOwner) {
    run(
      `INSERT INTO users(phone,password_hash,full_name,country,language,status,user_code)
       VALUES('01700000099',?,'SKP Demo Provider','BD','bn','active','SKP-DEMO-OWNER')`,
      hashPassword(crypto.randomBytes(24).toString('hex'))
    );
    const ownerId = get("SELECT id FROM users WHERE phone='01700000099'").id;
    run("INSERT OR IGNORE INTO user_roles(user_id, role_key) VALUES(?, 'service_provider')", ownerId);
    run("INSERT OR IGNORE INTO user_roles(user_id, role_key) VALUES(?, 'individual_lister')", ownerId);
    demoOwner = { id: ownerId };
  }

  const demoProducts = [
    ['Wireless Headphones', 'Noise-cancelling over-ear headphones', 199000, 149000, 25, 'mobile-accessories', '/assets/product-headphones.svg'],    ['Smart Watch Series 5', 'Fitness and notification smart watch', 245000, 185000, 18, 'electronics', '/assets/product-watch.svg'],
    ['Smartphone 8GB/128GB', 'Everyday smartphone with 50MP camera', 1499000, 1299000, 12, 'mobile-accessories', '/assets/product-phone.svg'],
    ['Non-stick Cookware Set', '5-piece cookware set for daily cooking', 320000, 259000, 30, 'home-furniture', '/assets/product-cookware.svg'],
    ['Cotton Panjabi', 'Comfortable cotton panjabi for men', 189000, 139000, 40, 'fashion', '/assets/product-panjabi.svg'],
    ['Office Laptop 14"', 'Thin laptop for study and office work', 6250000, 5790000, 7, 'computer-laptop', '/assets/product-laptop.svg'],
  ];
  /* A demo shop gives the homepage "featured businesses" and area-based
     shopping something real to filter. Coverage lists where it delivers. */
  let demoShopId = get("SELECT id FROM shops WHERE slug='skp-demo-store'")?.id || null;
  if (!demoShopId && dhakaArea) {
    run(
      `INSERT INTO shops(owner_id,name,slug,description,address,status,location_id,coverage,lat,lng)
       VALUES(?,?,?,?,?, 'active', ?,?,?,?)`,
      demoOwner.id,
      'SKP Demo Store',
      'skp-demo-store',
      'Demo store used to demonstrate area-based shopping and delivery coverage.',
      'Mohammadpur, Dhaka',
      dhakaArea.id,
      JSON.stringify([dhakaArea.id, dhakaDistrict?.id, ctgDistrict?.id].filter(Boolean)),
      dhakaArea.lat,
      dhakaArea.lng
    );
    demoShopId = get("SELECT id FROM shops WHERE slug='skp-demo-store'").id;
  }

  for (const [title, desc, price, sale, stock, slug, image] of demoProducts) {
    run(
      `INSERT INTO products(title,description,category_id,shop_id,price,sale_price,stock_qty,image_url,images,status,is_demo,is_featured,rating,rating_count,delivery_fee)
       VALUES(?,?,?,?,?,?,?,?,?, 'active', 1, 1, 4.5, 12, 6000)`,
      title,
      desc,
      cat('shopping', slug),
      demoShopId,
      price,
      sale,
      stock,
      image,
      JSON.stringify([image])
    );
  }

  const demoServices = [
    ['Electrician home visit', 'Wiring, switchboard and safety inspection by a verified electrician.', 50000, 'electrician', '/assets/service-electrician.svg'],
    ['AC servicing & gas refill', 'Full AC servicing including filter cleaning and gas top-up.', 150000, 'ac-electronics-repair', '/assets/service-ac.svg'],
    ['Deep home cleaning', 'Kitchen, bathroom and floor deep cleaning for apartments.', 250000, 'cleaning', '/assets/service-cleaning.svg'],
    ['Plumbing repair', 'Leak repair, tap replacement and pipe fitting.', 60000, 'plumbing', '/assets/service-plumbing.svg'],
  ];
  let demoServiceIndex = 0;
  for (const [title, desc, price, slug, image] of demoServices) {
    // Alternate areas so the area filter visibly changes the service list.
    const serviceLoc = demoServiceIndex % 2 === 0 ? dhakaArea || dhakaDistrict : ctgDistrict || dhakaArea || dhakaDistrict;
    demoServiceIndex += 1;
    const serviceCoverage = [serviceLoc?.id, dhakaDistrict?.id, ctgDistrict?.id].filter(Boolean);
    run(
      `INSERT INTO services(provider_id,title,description,starting_price,category_id,image_url,images,location_id,coverage,lat,lng,status,is_demo,rating,rating_count)
       VALUES(?,?,?,?,?,?,?,?,?,?,?, 'active', 1, 4.6, 9)`,
      demoOwner.id,
      title,
      desc,
      price,
      cat('service', slug),
      image,
      JSON.stringify([image]),
      serviceLoc?.id || null,
      JSON.stringify(serviceCoverage),
      serviceLoc?.lat || null,
      serviceLoc?.lng || null
    );
  }

  const demoListings = [
    ['Used iPhone 12 128GB', 'Good condition, battery health 87%, with box and charger.', 5200000, 'mobile-electronics', 'used'],
    ['Wooden study table', 'Solid wood table, minor scratches, pickup only.', 850000, 'furniture', 'like_new'],
    ['Yamaha FZS motorcycle 2019', 'Single owner, all documents up to date.', 14500000, 'vehicles', 'used'],
  ];
  demoListings.forEach(([title, desc, price, slug, condition], index) => {
    run(
      `INSERT INTO listings(listing_no,owner_id,category_id,title,description,condition,asking_price,location,location_id,lat,lng,images,status,is_demo)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?, 'active', 1)`,
      `DEMO-${1001 + index}`,
      demoOwner.id,
      cat('buy_sell', slug),
      title,
      desc,
      condition,
      price,
      JSON.stringify({ city: 'Dhaka', area: 'Mohammadpur' }),
      index === 2 ? ctgDistrict?.id || dhakaArea?.id || null : dhakaArea?.id || null,
      index === 2 ? ctgDistrict?.lat || null : dhakaArea?.lat || null,
      index === 2 ? ctgDistrict?.lng || null : dhakaArea?.lng || null,
      '[]'
    );
  });

  const demoCampaigns = [
    ['App registration leads (BD)', 'Drive genuine app registrations for a local service app. Valid lead: verified mobile, new user only.', 'CPL', 3500, 500000, '["BD"]', 'website,social'],
    ['Online store product sales', 'Promote an approved product catalogue. Commission paid on delivered orders.', 'CPS', 7000, 800000, '["BD"]', 'website,social,youtube'],
  ];
  demoCampaigns.forEach(([title, desc, model, commission, budget, countries, traffic]) => {
    run(
      `INSERT INTO campaigns(title,description,campaign_type,payout_model,commission,budget,countries,allowed_traffic,status,is_demo,rules,validation_days)
       VALUES(?,?,?,?,?,?,?,?, 'active', 1, ?, 7)`,
      title,
      desc,
      model === 'CPL' ? 'lead_generation' : 'product_promotion',
      model,
      commission,
      budget,
      countries,
      JSON.stringify(traffic.split(',')),
      JSON.stringify({
        valid_lead: 'Verified mobile number, first-time user, Bangladesh traffic only.',
        invalid_lead: 'Duplicate, fake or incentivised leads, self-referrals, bot traffic.',
        prohibited: 'Spam email/SMS, misleading claims, forced installs.',
        traffic_rules: 'No adult, gambling or pirated content placements.',
      })
    );
  });

  run(
    `INSERT OR IGNORE INTO offers(code,title_en,title_bn,description_en,description_bn,kind,discount_type,value,min_order,usage_limit,is_active)
     VALUES('WELCOME10','Welcome 10% off','স্বাগতম ১০% ছাড়','First order discount up to ৳200.','প্রথম অর্ডারে সর্বোচ্চ ২০০ টাকা ছাড়।','coupon','percent',10,100000,200,1)`
  );
}

export function seed() {
  return tx(() => {
    seedRoles();
    seedModules();
    seedBanners();
    seedSections();
    seedCategories();
    seedPaymentMethods();
    seedSettings();
    seedForms();
    seedLocations();
    seedDemoContent();
    return true;
  });
}

export function seedSummary() {
  return {
    roles: get('SELECT COUNT(*) AS c FROM roles').c,
    modules: get('SELECT COUNT(*) AS c FROM feature_flags').c,
    categories: get('SELECT COUNT(*) AS c FROM categories').c,
    banners: get('SELECT COUNT(*) AS c FROM banners').c,
    forms: get('SELECT COUNT(*) AS c FROM form_definitions').c,
    fields: get('SELECT COUNT(*) AS c FROM form_fields').c,
    products: get('SELECT COUNT(*) AS c FROM products').c,
    services: get('SELECT COUNT(*) AS c FROM services').c,
    listings: get('SELECT COUNT(*) AS c FROM listings').c,
    campaigns: get('SELECT COUNT(*) AS c FROM campaigns').c,
    locations: get('SELECT COUNT(*) AS c FROM locations').c,
    settings: get('SELECT COUNT(*) AS c FROM site_settings').c,
  };
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seed();
  console.log('Seed complete:', seedSummary());
}
