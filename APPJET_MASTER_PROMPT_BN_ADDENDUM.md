# SKP — বাধ্যতামূলক পূর্ণাঙ্গ আপডেট (বাংলা নির্দেশনা)

**এই অংশটি আগের Master Prompt-এর সঙ্গে একত্রে মানতে হবে। আগের স্পেসিফিকেশনের কোনো বিষয় বাদ যাবে না।**

## ১. একবারে সব তথ্য নয় — কাজ অনুযায়ী ধাপে ধাপে প্রোফাইল সংগ্রহ
রেজিস্ট্রেশনে শুধু মোবাইল নম্বর ও পাসওয়ার্ড নেবে। প্রথম লগইনেই অপ্রয়োজনীয় দীর্ঘ ফর্ম দেখাবে না। কিন্তু কোনো নির্দিষ্ট কাজ প্রথমবার করতে গেলে সেই কাজের জন্য প্রয়োজনীয় তথ্য চাইবে। প্রতিটি ফর্মে কেন তথ্য লাগবে, কোনটি বাধ্যতামূলক, কোনটি ঐচ্ছিক, তথ্য কে দেখতে পাবে এবং কীভাবে পরিবর্তন/মুছতে হবে তা পরিষ্কার থাকবে। একই তথ্য আগে দেওয়া থাকলে আবার চাইবে না; ব্যবহারকারী চাইলে পরবর্তীতে আপডেট করতে পারবে।

### সাধারণ অ্যাকাউন্ট প্রোফাইল
নাম, প্রোফাইল ছবি, দেশ, দেশ কোডসহ মোবাইল নম্বর, ইমেইল (ঐচ্ছিক/যাচাইকরণযোগ্য), ভাষা বাংলা/English, পাসওয়ার্ড পরিবর্তন, লগইন সেশন ও নিরাপত্তা সেটিংস। ফোন/ইমেইল বদলাতে OTP বা সমমানের যাচাই চাইবে। নাম/দেশ/ছবি সম্পাদনা করা যাবে। পাসওয়ার্ড পরিবর্তনে বর্তমান পাসওয়ার্ড বা নিরাপদ পুনরুদ্ধার যাচাই লাগবে। পুরোনো ফোন নম্বরের মালিকানা যাচাই ছাড়া অ্যাকাউন্ট দখল/নম্বর বদল করা যাবে না।

### অর্ডার/চেকআউটের আগে ঠিকানা
প্রথম অর্ডারে ঠিকানা না থাকলে Checkout-এ বাধ্যতামূলক Address Setup খুলবে:
- গ্রহণকারীর পূর্ণ নাম
- যোগাযোগ নম্বর এবং বিকল্প নম্বর (ঐচ্ছিক)
- দেশ, বিভাগ/প্রদেশ, জেলা/শহর, থানা/উপজেলা, এলাকা, বাড়ি/রোড/ফ্ল্যাট/হোল্ডিং, পোস্টকোড (যেখানে প্রযোজ্য)
- ডেলিভারি নির্দেশনা (ঐচ্ছিক)
- GPS pin / map location ঐচ্ছিক এবং স্পষ্ট অনুমতি ছাড়া নয়
- Home/Office/Other label, default address, billing ও delivery address আলাদা করার সুবিধা
ঠিকানা সংরক্ষণ, একাধিক ঠিকানা, সম্পাদনা, ডিফল্ট নির্বাচন ও মুছে ফেলা যাবে। Checkout-এ পণ্য, ভ্যারিয়েন্ট, পরিমাণ, মূল্য, ছাড়, ডেলিভারি চার্জ, কর/ফি (প্রযোজ্য হলে), মোট, কুপন, ডেলিভারি ঠিকানা, ডেলিভারি পদ্ধতি, পেমেন্ট পদ্ধতি, অর্ডার সারাংশ ও Place Order থাকবে। COD/অনলাইন/ম্যানুয়াল পেমেন্ট কেবল বাস্তবে কনফিগার করা থাকলে দেখাবে। পেমেন্ট ব্যর্থ হলে অর্ডার/পেমেন্ট অবস্থা সঠিক থাকবে; ভুয়া সফলতা দেখাবে না। অর্ডার নম্বর, রসিদ, ট্র্যাকিং, বাতিল/রিটার্ন/রিফান্ড নীতি দেখাবে।

## ২. Seller / বিক্রেতা onboarding
কেউ প্রথমবার পণ্য বিক্রি বা দোকান খুলতে গেলে Seller Application:
- ব্যক্তিগত নাম, ছবি, যোগাযোগ নম্বর, দেশ ও ঠিকানা
- দোকানের নাম, ধরন, ঠিকানা/সার্ভিস এলাকা, লোগো/কভার, বিবরণ
- পরিচয় যাচাইয়ের প্রয়োজনীয় নথি (শুধু আইন/ঝুঁকি/পেমেন্ট পার্টনারের প্রয়োজন হলে; নিরাপদ private storage)
- ব্যবসার লাইসেন্স/ট্যাক্স তথ্য (যেখানে আইনত প্রযোজ্য)
- পেমেন্ট/settlement তথ্য আলাদা private form-এ; কখনো public নয়
- রিটার্ন/ডেলিভারি নীতি ও সম্মতি
Admin review: pending/approved/rejected/suspended; প্রত্যাখ্যানের কারণ ও পুনরায় আবেদন। অনুমোদনের আগে পণ্য draft রাখা যেতে পারে, কিন্তু public sale সীমিত থাকবে।
প্রোডাক্ট পোস্ট ফর্ম: ক্যাটাগরি, শিরোনাম, বিস্তারিত, একাধিক ছবি, মূল্য/ছাড়, SKU/ভ্যারিয়েন্ট, স্টক, ওজন/মাত্রা, ডেলিভারি এলাকা, warranty/return info, condition, status। Admin configurable moderation।

## ৩. CPA Marketer onboarding ও কাজ
CPA/affiliate কাজ শুরু করার আগে আলাদা Promoter Application:
- পূর্ণ নাম, প্রোফাইল ছবি, দেশ/বর্তমান ঠিকানা, যোগাযোগ নম্বর, ইমেইল
- শিক্ষাগত যোগ্যতা, দক্ষতা, অভিজ্ঞতা, ভাষা, কাজের পরিচিতি/Bio, portfolio বা কাজের নমুনা (ঐচ্ছিক)
- প্রচারের মাধ্যম: website, social page/channel, content, email (শুধু অনুমোদিত সম্মতিভিত্তিক), অন্যান্য
- সংশ্লিষ্ট URL/প্রমাণ, প্রত্যাশিত traffic country/source, niche
- বয়স/পরিচয়/পেমেন্ট তথ্য কেবল সংশ্লিষ্ট campaign বা payout-এর জন্য আইনত/চুক্তিগতভাবে প্রয়োজন হলে
- CPA policy, privacy, anti-spam, no fake lead, no self-referral, campaign terms সম্মতি
Admin approval এবং risk review ছাড়া restricted campaign-এ কাজ করতে পারবে না।
CPA Dashboard-এ campaign marketplace, category, payout model (CPL/CPS/CPI/CPA—যেটি সত্যি চালু), allowed countries, conversion action, payout, cap/budget, start/end, traffic rules, creative assets, tracking URL/sub-ID, click, pending/approved/rejected conversion, rejection reason, validation window, balance, payout request, report থাকবে। প্রত্যেক campaign-এর terms আগে পড়তে হবে। Click মানেই commission নয়। Advertiser campaign budget/terms অনুমোদিত হতে হবে। Fraud review, duplicate detection, attribution window ও audit log server-side হবে।

## ৪. Service Provider onboarding ও বুকিং
সেবা প্রদানকারী প্রথমবার Provider Application:
- নাম, ছবি, মোবাইল, দেশ, ঠিকানা/সার্ভিস এলাকা
- সেবার ক্যাটাগরি, দক্ষতা, অভিজ্ঞতা, পরিচিতি, কাজের নমুনা/portfolio
- প্রশিক্ষণ/সার্টিফিকেট/লাইসেন্স যেখানে কাজের নিরাপত্তা বা আইন অনুযায়ী প্রয়োজন
- কাজের সময়, ভ্রমণ এলাকা, মূল্য/starting price, জরুরি সেবা availability
- পরিচয়/ব্যাকগ্রাউন্ড যাচাই কেবল নীতি/আইন/ঝুঁকির ভিত্তিতে, সম্মতি নিয়ে
Admin verification: pending/approved/rejected/suspended; provider public profile-এ শুধু প্রকাশের সম্মতি দেওয়া তথ্য দেখাবে।
গ্রাহক সেবা বুক করতে গেলে প্রয়োজনমতো নিজের নাম, যোগাযোগ নম্বর, পূর্ণ সেবা ঠিকানা, তারিখ/সময়, সমস্যার বিবরণ, ছবি/ভিডিও (ঐচ্ছিক), access instruction চাইবে। জরুরি/ঝুঁকিপূর্ণ কাজের সতর্কতা ও cancellation policy দেখাবে। Provider accept/decline, schedule, in-progress, completed, dispute flow থাকবে।

## ৫. Buy & Sell / ব্যক্তিগত বিজ্ঞাপনদাতা
প্রথমবার listing পোস্টের আগে Lister Profile: নাম, ছবি, যোগাযোগ নম্বর, দেশ, বর্তমান শহর/এলাকা, পরিচিতি (ঐচ্ছিক), contact privacy preference। প্রয়োজন হলে identity/phone verification; অযথা জাতীয় পরিচয়পত্র বাধ্যতামূলক নয়।
Listing: ক্যাটাগরি, শিরোনাম, অবস্থা, বিবরণ, একাধিক ছবি, মূল্য, অবস্থান, ডেলিভারি/পিকআপ, যোগাযোগ পদ্ধতি, মালিকানা/বৈধতার ঘোষণা। পোস্ট review, report, block, moderation, duplicate/scam detection, expiry, sold status থাকবে। ফোন/ঠিকানা public দেখানো হবে কি না তা user control করবে; default privacy-protective হবে।

## ৬. Advertiser / Business onboarding
বিজ্ঞাপনদাতা/প্রতিষ্ঠানের জন্য business profile, contact person, business name, country/address, website/social URLs, logo, business description, billing details এবং প্রয়োজন হলে legal/tax verification। বিজ্ঞাপন/CPA campaign submit করলে Admin approval, prohibited claims/content review, budget, duration, audience, destination URL, creative upload, impression/click report থাকবে। বিজ্ঞাপন স্বয়ংক্রিয়ভাবে প্রকাশ নয়; অনুমোদন লাগবে।

## ৭. Dynamic Form Builder — Admin-এর প্রধান নিয়ন্ত্রণ
Admin Panel-এ “Registration & Verification Form Builder” থাকতে হবে। Admin যেন কোড ছাড়াই প্রতিটি module/role/action-এর জন্য:
- নতুন field যোগ/সম্পাদনা/নিষ্ক্রিয়/মুছতে পারে
- label, বাংলা label, English label, help text, placeholder, field type (text, number, date, dropdown, multi-select, radio, checkbox, file/image, URL, address, phone, textarea) নির্ধারণ করতে পারে
- required/optional, validation, min/max, allowed file types/size, country-specific visibility, role/module/action, step order, conditional logic (আগের উত্তরের ভিত্তিতে field দেখানো) সেট করতে পারে
- তথ্য private/admin-only/public/owner-only/verified-public কোনটি হবে তা নির্ধারণ করতে পারে
- কোন পর্যায়ে চাইবে: signup, first order, first booking, first listing, seller onboarding, provider onboarding, CPA onboarding, withdrawal, advertiser onboarding
- বাংলা/English দুই ভাষার label/help text রাখতে পারে
- form versioning, preview, publish/unpublish, audit log, পুরোনো submission অক্ষত রেখে নতুন form version চালু করতে পারে
- required field বদলালে পুরোনো ইউজারের জন্য safe completion flow তৈরি করতে পারে।
কোনো field মুছে দিলে ঐতিহাসিক transaction/verification record অকারণে delete করা যাবে না; archive/soft-delete করতে হবে। Admin-এর permission ছাড়া sensitive field দেখা যাবে না।

## ৮. বাংলা ও English ভাষা
পুরো ওয়েবসাইটে বাংলা এবং English দুটো ভাষা থাকবে। Header/Account Settings থেকে যেকোনো সময় ভাষা বদলানো যাবে। প্রথমবার browser/device language অনুসারে প্রস্তাব করা যায়, কিন্তু ব্যবহারকারী নিয়ন্ত্রণ করবে। প্রতিটি button, menu, form label, validation, email/SMS template, notification, policy, error, empty state, Admin Panel—সব অনুবাদযোগ্য হতে হবে। শুধু homepage নয়। অনুবাদ key/database CMS-এ থাকবে; text hardcode করে ছড়িয়ে রাখা যাবে না। Admin বাংলা ও English content edit করতে পারবে। তারিখ, সংখ্যা, মুদ্রা, country/phone code locale অনুসারে format হবে। User preference persist হবে।

## ৯. My Account — প্রোফাইল ও নিরাপত্তা
My Account-এ:
- Personal Information: নাম, ছবি, দেশ, ফোন, ইমেইল, ঠিকানা, ভাষা
- Edit Profile: পরিবর্তন ও save; sensitive পরিবর্তনে OTP/reauthentication
- Change Password, Forgot Password, active sessions/devices, logout other devices
- Privacy controls: public profile fields, contact visibility, marketing consent, location permission
- My Addresses: add/edit/delete/default
- Role applications/status, Seller Shop, Provider Profile, CPA Profile, My Listings
- Download my data এবং account deletion/deactivation request
- login alerts/notification preferences
সব পরিবর্তনে validation, audit/security event, confirmation এবং rollback/recovery flow থাকবে। Admin কখনো plain password দেখতে পারবে না।

## ১০. নিরাপত্তা ও প্রতারণা প্রতিরোধ — বাস্তবসম্মত ব্যবস্থা
- Phone OTP/email verification যেখানে provider configure করা আছে; OTP rate limit, expiry, attempt limit।
- Password secure hashing auth provider-এ; plaintext কখনো নয়।
- Role-based + permission-based server authorization; client-side hide করাই security নয়।
- Database RLS deny-by-default; প্রতিটি table/API পরীক্ষা।
- Sensitive files private bucket, signed URL, file type/size scan, access logs।
- Admin MFA, least privilege, audit logs, suspicious login alerts।
- Rate limit, CAPTCHA/risk checks যেখানে সম্ভব, CSRF/XSS/SQLi/IDOR protections।
- User report/block, seller/provider verification badge কেবল যাচাই সম্পন্ন হলে।
- Fake review, fake orders, fake earning, fake payment success নিষিদ্ধ।
- Dispute, refund, chargeback/manual review, evidence upload, appeal process।
- Data minimization: প্রয়োজন নেই এমন NID/passport/education proof সংগ্রহ নয়। Sensitive docs public profile-এ কখনো নয়।
- Privacy policy, retention period, consent, account deletion; local law review required।
কোনো platform 100% fraud-free নিশ্চিত করতে পারে না। UI-তে “verified” কেবল নির্দিষ্ট যাচাই বাস্তবে শেষ হলে দেখাতে হবে।

## ১১. Professional flows ও page completeness
প্রতিটি module-এর landing, search/filter, details, application/onboarding, dashboard, create/edit, history, status, notification, support/dispute, policies, loading/empty/error states সম্পূর্ণ করতে হবে। আন্তর্জাতিক marketplace/CPA সাইটের প্রচলিত user flow অনুসরণ করবে, কিন্তু কোনো নির্দিষ্ট ব্র্যান্ডের UI কপি করবে না।
প্রতিটি button বাস্তবে কাজ করবে; কাজ না করলে disabled এবং কারণ দেখাবে। Demo data থাকলে স্পষ্ট DEMO label থাকবে। Production data-এর সঙ্গে demo data মেশানো যাবে না।

## ১২. নতুন Database entities (আগের schema-র সঙ্গে যুক্ত করতে হবে)
user_addresses, user_profile_details, profile_field_definitions, profile_form_versions, profile_form_assignments, profile_submissions, profile_field_values, verification_cases, verification_documents, seller_applications, provider_applications, cpa_promoter_applications, advertiser_applications, listings, listing_images, product_images, product_variants, carts, cart_items, order_items, payment_attempts, shipment_addresses_snapshot, service_provider_portfolios, provider_availability, booking_addresses_snapshot, campaign_rules, campaign_clicks, campaign_leads, conversion_events, disputes, reports, blocks, notifications, notification_preferences, translations, user_consents, user_sessions_metadata, account_change_requests, support_tickets, admin_permissions, admin_role_permissions, audit_events।
Order/booking-এ checkout সময়ের address/contact snapshot রাখতে হবে যাতে পরবর্তীতে user address edit করলেও পুরোনো order-এর shipping details বদলে না যায়। Wallet/commission ledger immutable থাকবে।

## ১৩. Final QA বাধ্যতামূলক
প্রতিটি role দিয়ে নতুন test account তৈরি করে পরীক্ষা:
- শুধু phone/password signup; তারপর first checkout-এ address form আসে।
- দ্বিতীয় order-এ saved address prefill হয়; user edit করতে পারে।
- CPA প্রথমবার গেলে qualification/skills/bio/traffic-source form আসে; approval না হলে restricted campaign access হয় না।
- Provider first apply-তে identity/contact/service area/skills/portfolio form আসে।
- Seller প্রথম listing-এর আগে seller profile/shop onboarding সম্পন্ন করে।
- Buy & Sell first post-এর আগে lister profile এবং privacy controls আসে।
- Advertiser campaign approval ছাড়া live হয় না।
- Admin form builder দিয়ে field যোগ/label translate/required toggle/conditional field/role assignment করে; user side-এ সঙ্গে সঙ্গে কার্যকর হয়।
- User বাংলা থেকে English এবং English থেকে বাংলা বদলায়; পুরো site ও dashboard বদলায়।
- My Account থেকে name/country/phone/password/address update; phone change verification works।
- Checkout-এ address, delivery, order summary, real payment state, receipt and order tracking।
- CPA click, valid lead, rejected lead, commission and withdrawal states correct।
- Unauthorized user অন্যের private data/documents দেখতে পারে না।
- Admin route শুধু authorized Admin-কে দেয়।
- Backup এবং restore test সত্যিই সম্পন্ন।
সব test-এর Passed/Failed/Not Configured রিপোর্ট দিতে হবে। কোনো gap থাকলে স্পষ্ট লিখবে; কাজ সম্পূর্ণ হয়েছে বলে মিথ্যা দাবি করবে না।
