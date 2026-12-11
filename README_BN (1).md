# SKP — Shahin Khan Platform
এই ZIP হলো AppJet AI-তে দেওয়ার জন্য development handoff package।

## ফাইল
- `APPJET_MASTER_PROMPT.md`: সম্পূর্ণ নির্মাণ নির্দেশনা।
- `frontend/`: responsive homepage starter/demo UI।
- `database/schema.sql`: প্রাথমিক PostgreSQL schema।
- `database/seed.sql`: প্রাথমিক category ও banner group।
- `docs/ACCEPTANCE_CHECKLIST_BN.md`: কাজ যাচাইয়ের তালিকা।
- `.env.example`: environment variable নমুনা।

## গুরুত্বপূর্ণ
এটি সম্পূর্ণ production-ready hosted website নয়। এটি AppJet-এর জন্য starter + specification package। এই চ্যাট থেকে hosting/database account খোলা, credentials বসানো, payment gateway approval, live deployment বা backup চালু করা সম্ভব নয়। AppJet-কে তার integration ব্যবহার করে এগুলো সম্পন্ন করতে হবে এবং প্রয়োজনীয় অনুমতি চাইতে হবে।

Admin password কখনো frontend/ZIP/SQL/public repository-তে hardcode করা যাবে না। `/shahin28` শুধু login route; নিরাপত্তা নিশ্চিত করতে server-side Admin role, permission checks, secure password hashing, first-login password change এবং সম্ভব হলে MFA লাগবে। Free hosting/database-এর সীমাবদ্ধতা যাচাই করতে হবে।


## নতুন গুরুত্বপূর্ণ আপডেট
- `APPJET_MASTER_PROMPT_BN_ADDENDUM.md`: বাংলা ভাষায় পূর্ণাঙ্গ onboarding, checkout address, CPA/provider/seller/listing forms, bilingual system, account editing, dynamic Admin Form Builder ও security requirements।
- `docs/PROFILE_ONBOARDING_SECURITY_CHECKLIST_BN.md`: নতুন QA checklist।

AppJet-কে আগের `APPJET_MASTER_PROMPT.md` এবং নতুন বাংলা Addendum—দুটিই একসঙ্গে অনুসরণ করতে বলবেন।
