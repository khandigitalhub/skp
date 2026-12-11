# MASTER BUILD PROMPT — SKP (SHAHIN KHAN PLATFORM)

Act as the autonomous full-stack engineer, UI/UX designer, database architect, security engineer, QA tester and deployment assistant. Inspect every file in this ZIP first. Build a complete, working, responsive, deployable marketplace and earning platform—not just a mockup, landing page or static prototype.

## 1. Brand and product
Brand: **SKP — Shahin Khan Platform**. Tagline: **Together We Grow...**. Premium royal/deep blue, white and tasteful gold accents. SKP is not shopping-only. It combines:
1. Shopping / multi-vendor e-commerce
2. Service marketplace and booking
3. Buy & Sell / classifieds
4. CPA Marketing / affiliate and verified lead-generation campaigns
5. Others / expandable future modules

Mobile-first Android-friendly responsive PWA; desktop/tablet supported. Use replaceable Admin-uploaded logo assets. Do not show full company name under the logo; show tagline only.

## 2. Public access and authentication
- Root website URL opens the public homepage immediately without login.
- Visitors can browse public products, services, listings, offers and public campaigns where allowed.
- Protected actions (checkout, booking, posting listing, saving, applying to campaign, creating referral link, wallet/withdrawal, review, protected contact) require login.
- If no account, offer Registration. After registration, user can log in with generated User ID and configured email/phone/user ID plus password.
- Preserve intended action through login and return user to it after authentication.
- One account per person, multiple roles can be requested/approved: Buyer, Seller, Service Provider, Individual Lister, CPA Promoter, Advertiser. No separate account per role.
- Secure registration/login/logout/password reset, verification where supported, rate limits, session expiry, server-side authorization, protection against brute force, XSS, CSRF, SQL injection, IDOR and privilege escalation.
- Admin route: `/shahin28`. This is not a security boundary. Require actual server-side Admin role and permission checks.
- Create first Admin only through secure server-side bootstrap/invitation. Prompt owner to set a strong unique password privately. Do not embed any password supplied in chat, frontend bundle, SQL seed or public ZIP. Hash passwords through auth provider/server; force password change at first login; enable MFA if possible.

## 3. Exact header, homepage and navigation
Header exact order:
- Left: hamburger menu.
- Beside it: SKP logo/name with “Together We Grow...” below.
- Right: Support icon, Notification bell with unread badge, Profile icon.
- Search row below header: large search field and compact Location selector beside it. No duplicate location in header. Location manual selection; GPS only after explicit user permission.

Homepage:
- Hero promotional slider.
- Exactly five category buttons in this order: Shopping, Service, Buy & Sell, CPA Marketing, Others.
- Popular Services as circular/rounded cards, visually different from category buttons.
- Popular Products/Hot Offers as product image cards with price, offer price and discount.
- Special Offer banner.
- Slim ad/featured-business banner.
- Admin can edit/reorder/hide all sections and content.
- Use clean premium spacing, readable text, responsive images and accessible controls.

Fixed bottom navigation exact order:
1. My Orders
2. Wallet
3. Home (center and highlighted)
4. My Offer
5. More
No separate Profile tab. Account/profile is accessible from header and More.

## 4. Shopping
Categories: Electronics, Mobile & Accessories, Computer & Laptop, Fashion, Shoes & Bags, Home & Furniture, Beauty, Grocery & Food, Baby & Kids, Sports, Books & Stationery, Automotive, Other.
Sections: All Products, Popular, New Arrivals, Best Selling, Flash Sale, Special Offers, Recommended.
Implement search/filter/sort, product details with multiple images, variants, SKU, stock, price/sale price, seller, delivery, ratings, Add to Cart, Buy Now, Wishlist, Share. Cart, checkout, address book, order confirmation, order history, cancellation, return/refund and tracking. Inventory must update transactionally and prevent overselling.
Seller dashboard: shop profile, product CRUD, variants, stock, orders, shipping, returns, reviews, sales and commission statements.

## 5. Service marketplace
Categories: electrician, plumbing, AC/electronics repair, cleaning, beauty/salon, education/tutoring, transport/moving, IT/technology, photography/design, events/catering, professional and other.
Provider profile, verification, service images, description, service area, pricing, availability, ratings. Search by category/location/price/rating/availability. Booking form: service, address, date/time, description, optional photo, estimated price. Lifecycle: requested, accepted, rejected, scheduled, in progress, completed, cancelled, disputed. Provider dashboard for services, availability, booking actions, messages, earnings and reviews.

## 6. Buy & Sell
Individuals list new/used items: mobile/electronics, computers, vehicles, furniture, appliances, fashion, property only where legally supported, sports, books, business equipment and other.
Listing form: category, title, condition, description, images, price, location and contact preference. States: draft, pending, active, rejected, sold, expired, removed. Buyer can message, make offer, save and report. Add moderation, scam reporting, prohibited-item policy and seller blocking. Do not claim escrow/buyer protection unless actually implemented.

## 7. CPA Marketing and earning
Roles: Advertiser, CPA Promoter/Marketer, Admin.
Campaign types: Lead Generation, App Install (only measurable/compliant), Website Registration, Product Promotion, Service Promotion, Survey/approved action, Business Promotion, Affiliate Offers.
Campaign detail must show required action, valid/invalid lead rules, commission, target countries, budget/cap, dates, traffic rules, prohibited methods and validation time.
Generate unique tracking link per promoter/campaign. Track clicks and attributed leads/actions server-side with deduplication. Commission only for validated actions; clicks are not automatically paid unless campaign explicitly pays per valid click. Detect bots, duplicate leads, self-referrals and fraud. No spam, fake leads, forced installs or unauthorized personal-data collection.
Dashboard: clicks, submitted leads, pending/approved/rejected conversions with reasons, pending/available/paid commission, campaigns, links, reports and withdrawal history. Never show fake demo earnings as real.

## 8. Wallet and payments
Use immutable ledger entries; do not directly overwrite balances. Separate available, pending, held and paid amounts, and earning sources (CPA, seller, provider, refund, deposit, withdrawal). Initially support COD/manual payment if no gateway approval. Admin can configure payment method labels, instructions, fees, limits, currency and visibility. Real gateway only with owner approval and server-side credentials. Never fake payment success. Withdrawal request, review, status and reference. Initially BDT; architect for other currencies.

## 9. My Orders, My Offer, My Account, More
My Orders: shopping orders, service bookings, transaction/contact history, tracking, cancellation, returns/refunds and disputes.
Wallet: balances, earning sources, ledger, add money/withdrawal only when configured.
My Offer: coupons, vouchers, cashback, referral rewards, redeemed offers and expiry.
My Account: profile, edit profile, verification, addresses, wishlist/saved listings, My Shop, My Services, My Campaigns, reviews, settings, security, privacy, logout.
More: Help/Support, FAQ, policies, About SKP, business promotion, learning center, jobs/opportunities, community and future modules. Admin can add/reorder/hide items.

## 10. Extensive no-code Admin Control Center
The owner must manage routine website changes without source-code edits. Build responsive admin dashboard, search/filter, audit log and granular permissions.

### A. Brand/site
Edit website/app name, short name, tagline, logo, favicon, app icon, social preview, colors, typography, button styles, light/dark theme, contacts, social links, SEO and legal pages.

### B. Homepage builder
Add/edit/delete/reorder sections; enable/disable; choose layouts; edit heading/subtitle/images/CTA/target links; add/remove/reorder category buttons; edit icon/image/label/description/route; configure featured products/services/offers; mobile/desktop preview; draft/publish/schedule. Changes must persist in database and appear without redeployment.

### C. Banner, advertisement and promotion manager
Separate groups: Hero Slider, Professional Offers, Product Promotions, Service Promotions, CPA Campaigns, Special Offers, Featured Businesses, Slim Ad Banners.
For each: upload multiple images from phone/computer, replace, crop/fit, preview, reorder, enable/disable, delete; title/subtitle/alt text/CTA/destination; autoplay on/off; custom interval in seconds (presets 3,5,7,10,15,20 and custom integer); per-group independent timing; slide/fade transition; arrows/dots/manual navigation; pause; start/end schedule; priority; mobile/desktop assets; click/impression metrics where privacy-compliant. Store in managed object storage, not browser local state. Validate and optimize images. Preview before publish.

### D. Modules/features
Enable/disable Shopping, Service, Buy & Sell, CPA Marketing, Others and future modules. Per-module pages, roles, fees, limits and verification rules. Feature flags and staged rollout.

### E. Categories/content
Unlimited practical category/subcategory CRUD with icon, image, slug, description, parent, ordering and active status. Moderate products/services/listings. CMS pages: About, Contact, FAQ, Terms, Privacy, Refund, Seller, Provider, CPA policy. Notification templates.

### F. Users and permissions
User search/profile/verification/suspend/restore/delete/anonymize as appropriate. Approve roles: seller, provider, lister, promoter, advertiser. Admin staff roles with least privilege: super admin, catalog manager, support, finance, moderator. Normal users cannot self-assign Admin. Audit actor, timestamp and before/after changes.

### G. Operations
Products, shops, stock, orders, shipping, returns/refunds; services, providers, schedules, bookings, disputes; classifieds, reports, moderation and expiry; coupons and featured placements.

### H. CPA
Advertiser verification, campaign create/edit/approve/pause/stop, budget/cap/commission/country/traffic rules, conversion review, fraud flags, commission ledger, payout approval, rejected-lead reasons and exports.

### I. Finance
Enable/disable payment methods, edit display/instructions, server-side gateway keys, currency/fees/commission/minimum withdrawal/schedule, immutable ledger, reconciliation. Never store card details unnecessarily.

### J. Support/notifications
Support inbox/tickets, priority, assignment, canned responses; in-app/push/email/SMS only when provider configured. Support and notification header icons must work, not be decorative.

### K. System/backup
Database health, storage usage, background jobs, errors, audit logs, secure integrations, scheduled encrypted database/object backups, retention, restore test, export/download, last-success time, maintenance mode, health check, version and rollback. Do not claim backups active until configured and tested. Secrets never exposed client-side.

### L. Analytics
Real users, orders, sales, bookings, listings, campaign clicks, valid conversions, commissions, payouts, revenue, category performance, banner analytics, pending approvals and support tickets. Label sample/demo data clearly.

## 11. Technical architecture and database
Choose a maintainable stack genuinely supported by your environment. Preferred: React/Next.js or equivalent, Supabase/PostgreSQL/Auth/Storage/Edge Functions or equivalent managed backend, suitable hosting, environment secrets, migrations, reusable modules and validated APIs. Enable Row Level Security / server authorization for every private table. Sensitive actions server-side. Use transactions for orders, stock, wallet and commission. PWA only if correctly implemented. No fake integrations; show “Not configured” and setup instructions where provider is missing. Verify current free-plan limits; do not promise unlimited/permanent free service.

Database must include normalized entities for profiles, roles, user_roles, role applications, addresses, categories, homepage sections/items, banners/groups, site settings, feature flags, shops, products/images/variants, inventory movements, carts/items, orders/items, payments, refunds, shipping events, services/images, provider availability, bookings/events, listings/images, conversations/messages, reports, campaigns/applications, tracking links, clicks, leads/conversions, commission rules, wallet accounts/ledger, withdrawals, coupons/redemptions, reviews, notifications, support tickets, admin audit logs, backup jobs and integration settings. Add indexes, constraints, timestamps and immutable ledger/event records. Never seed admin passwords. Review supplied SQL and complete secure RLS policies before production.

## 12. Privacy/legal
Editable Terms, Privacy, Refund, Seller, Provider and CPA policies. Consent before precise location/marketing data. Minimize personal data; account deletion request flow subject to lawful retention. Protect addresses/phone. Moderate prohibited products/services/campaigns. Explain CPA earnings are conditional, not guaranteed. Flag owner/legal review for Bangladesh and each launch country; do not claim legal compliance without review.

## 13. Testing
Test public homepage without login; protected-action auth gate and return; registration/login/logout/reset; multi-role; data isolation; non-admin blocked from `/shahin28`; Admin brand/category/homepage edits persist; banner uploads and independent custom timers; banner links; product cart/checkout/order/stock; service booking lifecycle; listing moderation; CPA attribution/validation/ledger; withdrawals/audit; backup and restore in staging; Android responsive views; accessibility, broken links, console/server errors and loading/empty/error states. A button is not complete unless it works or is clearly disabled with explanation.

## 14. Deliverables
Provide:
1. Complete source code.
2. Downloadable ZIP excluding real secrets.
3. Working public deployment URL if access is granted.
4. Secure `/shahin28` Admin setup guide.
5. Registration/login guide.
6. Database migrations and schema guide.
7. Environment variable template.
8. Storage/image upload setup.
9. Payment integration status and missing approvals/credentials.
10. Backup schedule, retention, restore instructions and evidence of restore test.
11. Test report: passed/failed/not configured.
12. Known limitations and free-tier/monthly cost estimate.
13. Owner handover guide for no-code Admin operation.

If external account, API key, payment approval, domain or hosting permission is needed, request that exact owner approval. Do not invent credentials or claim deployment/integration/backup is working when it is not.

## 15. Acceptance rule
Do not call the project complete until public homepage, auth, multi-role, enabled modules, Admin Panel, database persistence, media uploads, custom banner timers, wallet ledger, security rules, deployment docs and backup/restore have been implemented and tested. Inspect ZIP, briefly state plan, then build, test, fix, package and hand over.
