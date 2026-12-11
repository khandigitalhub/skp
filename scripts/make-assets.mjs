/* Generates the SKP brand artwork used by the demo catalogue and the image
   fallbacks. Every path referenced by server/seed.js and public/app.js must
   exist as a real file: a missing /assets/*.svg is exactly what produced the
   broken product, service and banner images on the homepage.

   Run with: node scripts/make-assets.mjs
   The output is committed, so the app never depends on this script at runtime. */

import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('public/assets');
fs.mkdirSync(outDir, { recursive: true });

const NAVY = '#0b2b5c';
const BLUE = '#1257a6';
const BLUE_LIGHT = '#3d86e0';
const GOLD = '#d8a93b';

const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Rounded gradient tile used for products, services and listings. */
function tile({ w = 600, h = 600, glyph, title, subtitle = '', from = NAVY, to = BLUE }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${from}"/>
      <stop offset="1" stop-color="${to}"/>
    </linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  <rect width="${w}" height="${h}" fill="url(#sheen)"/>
  <circle cx="${w * 0.82}" cy="${h * 0.18}" r="${w * 0.22}" fill="${GOLD}" opacity="0.14"/>
  <circle cx="${w * 0.14}" cy="${h * 0.86}" r="${w * 0.18}" fill="#ffffff" opacity="0.07"/>
  <g transform="translate(${w / 2}, ${h * 0.44})" fill="none" stroke="#ffffff" stroke-width="${Math.max(6, w / 70)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.95">
    ${glyph}
  </g>
  <text x="${w / 2}" y="${h * 0.76}" text-anchor="middle" font-family="Segoe UI, Noto Sans Bengali, system-ui, sans-serif" font-size="${Math.round(w / 15)}" font-weight="700" fill="#ffffff">${esc(title)}</text>
  ${subtitle ? `<text x="${w / 2}" y="${h * 0.84}" text-anchor="middle" font-family="Segoe UI, Noto Sans Bengali, system-ui, sans-serif" font-size="${Math.round(w / 26)}" fill="#ffffff" opacity="0.82">${esc(subtitle)}</text>` : ''}
  <text x="${w / 2}" y="${h - Math.round(h * 0.05)}" text-anchor="middle" font-family="Segoe UI, system-ui, sans-serif" font-size="${Math.round(w / 32)}" letter-spacing="2" fill="${GOLD}" opacity="0.9">SKP</text>
</svg>
`;
}

/** Wide promotional banner. */
function banner({ w = 1200, h = 600, title, subtitle = '', cta = '', from = NAVY, to = BLUE_LIGHT }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${from}"/>
      <stop offset="1" stop-color="${to}"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <circle cx="${w * 0.86}" cy="${h * 0.2}" r="${h * 0.42}" fill="${GOLD}" opacity="0.16"/>
  <circle cx="${w * 0.74}" cy="${h * 0.92}" r="${h * 0.3}" fill="#ffffff" opacity="0.08"/>
  <rect x="${w * 0.06}" y="${h * 0.3}" width="${w * 0.03}" height="${h * 0.28}" rx="6" fill="${GOLD}"/>
  <text x="${w * 0.11}" y="${h * 0.4}" font-family="Segoe UI, Noto Sans Bengali, system-ui, sans-serif" font-size="${Math.round(h * 0.11)}" font-weight="800" fill="#ffffff">${esc(title)}</text>
  ${subtitle ? `<text x="${w * 0.11}" y="${h * 0.53}" font-family="Segoe UI, Noto Sans Bengali, system-ui, sans-serif" font-size="${Math.round(h * 0.06)}" fill="#ffffff" opacity="0.85">${esc(subtitle)}</text>` : ''}
  ${cta ? `<g><rect x="${w * 0.11}" y="${h * 0.63}" rx="${h * 0.045}" width="${Math.max(w * 0.22, cta.length * h * 0.035)}" height="${h * 0.12}" fill="${GOLD}"/><text x="${w * 0.11 + Math.max(w * 0.11, (cta.length * h * 0.035) / 2)}" y="${h * 0.71}" text-anchor="middle" font-family="Segoe UI, Noto Sans Bengali, system-ui, sans-serif" font-size="${Math.round(h * 0.05)}" font-weight="700" fill="${NAVY}">${esc(cta)}</text></g>` : ''}
  <text x="${w - Math.round(w * 0.04)}" y="${h - Math.round(h * 0.06)}" text-anchor="end" font-family="Segoe UI, system-ui, sans-serif" font-size="${Math.round(h * 0.045)}" letter-spacing="3" fill="#ffffff" opacity="0.6">SKP · Together We Grow</text>
</svg>
`;
}

const glyphs = {
  phone: '<rect x="-46" y="-80" width="92" height="160" rx="18"/><line x1="-16" y1="-58" x2="16" y2="-58"/><circle cx="0" cy="58" r="9"/>',
  laptop: '<rect x="-90" y="-62" width="180" height="112" rx="12"/><path d="M-116 66h232l-14 22h-204z"/>',
  headphones: '<path d="M-72 -6a72 72 0 0 1 144 0v34"/><rect x="-88" y="10" width="34" height="66" rx="14"/><rect x="54" y="10" width="34" height="66" rx="14"/>',
  watch: '<circle cx="0" cy="0" r="54"/><path d="M-18 -54l6 -34h24l6 34M-18 54l6 34h24l6 -34"/><path d="M0 -22v26h20"/>',
  shirt: '<path d="M-56 -66l56 -18 56 18 22 46-34 16-6 -18v92h-76v-92l-6 18-34 -16z"/>',
  pan: '<circle cx="0" cy="10" r="58"/><path d="M58 10h52"/><path d="M-58 -10a58 58 0 0 1 116 0"/>',
  bolt: '<path d="M14 -78L-46 14h44l-18 64 66 -96h-44z"/>',
  snow: '<path d="M0 -70v140M-60 -35l120 70M-60 35l120 -70"/><circle cx="0" cy="0" r="20"/>',
  sparkle: '<path d="M0 -70l18 44 44 18-44 18-18 44-18 -44-44 -18 44 -18z"/><path d="M56 34l10 24 24 10-24 10-10 24-10 -24-24 -10 24 -10z"/>',
  wrench: '<path d="M-58 -46a44 44 0 0 1 62 0l-22 22 46 46-24 24-46 -46-22 22a44 44 0 0 1 0 -62z"/>',
  box: '<path d="M-72 -34l72 -36 72 36v68l-72 36-72 -36z"/><path d="M-72 -34l72 36 72 -36M0 2v70"/>',
  bag: '<path d="M-58 -28h116l-12 96h-92z"/><path d="M-30 -28a30 30 0 0 1 60 0"/>',
  store: '<path d="M-78 -40h156l-14 -30h-128z"/><rect x="-64" y="-40" width="128" height="86" rx="8"/><path d="M-20 46v-44h40v44"/>',
};

const products = [
  ['product-phone.svg', 'Smartphone', '6.5" display', glyphs.phone],
  ['product-laptop.svg', 'Laptop', 'Core i5 · 16GB', glyphs.laptop],
  ['product-headphones.svg', 'Headphones', 'Noise cancelling', glyphs.headphones],
  ['product-watch.svg', 'Smart watch', 'AMOLED', glyphs.watch],
  ['product-panjabi.svg', 'Panjabi', 'Cotton · Festive', glyphs.shirt],
  ['product-cookware.svg', 'Cookware set', 'Non-stick', glyphs.pan],
];

const services = [
  ['service-electrician.svg', 'Electrician', 'Verified professional', glyphs.bolt],
  ['service-ac.svg', 'AC servicing', 'Gas refill & cleaning', glyphs.snow],
  ['service-cleaning.svg', 'Deep cleaning', 'Home & office', glyphs.sparkle],
  ['service-plumbing.svg', 'Plumbing', 'Leak & fitting', glyphs.wrench],
];

const generic = [
  ['placeholder.svg', 'SKP', 'Image unavailable', glyphs.box],
  ['product.svg', 'Product', '', glyphs.bag],
  ['service.svg', 'Service', '', glyphs.wrench],
  ['listing.svg', 'Buy & Sell', '', glyphs.box],
  ['shop.svg', 'Shop', '', glyphs.store],
];

const banners = [
  ['banner-hero-1.svg', 'Shop smarter with SKP', 'Verified sellers · Fast delivery across Bangladesh', 'Start shopping'],
  ['banner-hero-2.svg', 'Book trusted services', 'Electricians, AC repair, cleaning near you', 'Book now'],
  ['banner-hero-3.svg', 'Earn with CPA campaigns', 'Commission only on validated conversions', 'See campaigns'],
  ['banner-hero.svg', 'SKP — Together We Grow', 'Shop · Service · Buy & Sell · Earn', 'Explore'],
  ['banner-featured.svg', 'Featured businesses', 'Hand-picked shops and providers', 'View all'],
  ['banner-offer.svg', 'Special offers this week', 'Save more on popular products', 'Grab the deal'],
  ['banner-ad.svg', 'Advertise on SKP', 'Reach buyers across every district', 'Get started'],
  ['banner-slim.svg', 'Install the SKP app', 'Faster, lighter, works offline', 'Install'],
];

for (const [name, title, subtitle, glyph] of [...products, ...services, ...generic]) {
  const size = name.startsWith('service') ? { w: 800, h: 600 } : { w: 600, h: 600 };
  fs.writeFileSync(
    path.join(outDir, name),
    tile({ ...size, glyph, title, subtitle, from: NAVY, to: name.startsWith('service') ? BLUE_LIGHT : BLUE })
  );
}

for (const [name, title, subtitle, cta] of banners) {
  const slim = name.includes('slim') || name.includes('ad');
  fs.writeFileSync(
    path.join(outDir, name),
    banner({ h: slim ? 320 : 600, title, subtitle, cta })
  );
}

console.log(`Wrote ${products.length + services.length + generic.length + banners.length} SVG assets to public/assets`);
