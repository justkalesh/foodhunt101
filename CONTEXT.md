# Food-Hunt — Project Context

> **Find Food. Find Friends.**
> Campus food discovery and social dining platform built for LPU (Lovely Professional University) students.

*Last updated: 2026-12-20*

---

## Project Overview

Food-Hunt is a full-stack web application (with Android hybrid support via Capacitor) that helps LPU students discover campus food vendors, share meals through a splitting system, chat in real time, verify their `@lpu.in` student status, and get AI-powered food recommendations. It is deployed on Cloudflare Pages at `https://food-hunt.app` (project name `food-hunt`; **GitHub auto-deploy is now connected** from `master`).

**Current Status:** Live on `https://food-hunt.app`. `CODE_REVIEW_STATUS.md` was removed (obsolete checklist from the pre-redesign era). `origin/master` is at `832bfdf` (live `@lpu.in` email verification working via `cloudflare:sockets`, email safety polish `5413e51`, time-aware hero meal word + tagline wrapping `832bfdf`).

---

## Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| **Frontend** | React 19 + TypeScript (`~5.8.2`) | UI framework with hooks |
| **Build Tool** | Vite 6 (`vite-plugin-pwa`) | HMR dev server, production build, service worker & manifest |
| **Routing** | React Router DOM 7 (`BrowserRouter`) | Client-side SPA routing with lazy-loaded pages |
| **Styling** | Custom CSS ([styles/app.css](styles/app.css)) | "Sign-painter's enamel" theme + self-hosted `Anek Latin` woff2 |
| **State / Cache** | TanStack Query v5 | Server-state caching + `offlineFirst` network mode |
| **Backend (BaaS)** | Supabase (PostgreSQL + Auth + Realtime + Storage) | Primary database, RLS, auth, realtime subscriptions, image bucket (`images`) |
| **Email (OTP)** | `cloudflare:sockets` TLS SMTP (prod) + Nodemailer (dev) | `@lpu.in` verification codes via `smtp.gmail.com:465` |
| **AI / ML** | Google Gemini API (`@google/generative-ai` + Route429 worker) | FoodieBot chatbot + menu OCR scanning |
| **Push Notifications** | Firebase Cloud Messaging + Firebase Admin | Web/mobile push notifications (legacy Firestore/Data Connect configs unused) |
| **Image Handling** | Canvas API + Supabase Storage | Client-side JPEG resize/compression + upload |
| **Icons & Toasts** | Lucide React + `react-hot-toast` | UI icons and bottom toast notifications |
| **Mobile** | Capacitor 8 (Android) | Hybrid Android app wrapper (`com.foodhunt.app`) |
| **Deployment** | Cloudflare Pages + Wrangler | Static hosting (`dist/`) + Pages Functions (`functions/api/`) |
| **Testing** | Vitest | Unit tests (`tests/*.test.ts`) |

> **Note:** `framer-motion` and `@google/genai` remain in `package.json` but are not imported anywhere in the active source code.

---

## Project Structure

```text
Food-hunt-master/
├── api/                         # Local dev serverless handlers (Vite middleware)
│   ├── chat.js                  # FoodieBot endpoint (Route429 fetch, gemini-3.6-flash)
│   ├── scan-menu.js             # Menu image OCR (Gemini Vision, gemini-flash-latest)
│   └── send-push.js             # Push notification sender (FCM via firebase-admin)
├── functions/                   # Cloudflare Pages Functions (production)
│   ├── _routes.json             # CF Pages routing config (/api/*)
│   └── api/
│       ├── chat.js              # Production chatbot endpoint (@google/generative-ai)
│       ├── scan-menu.js         # Production menu OCR endpoint
│       ├── send-push.js         # Production push notification sender
│       └── college-email/
│           ├── send.js          # POST /api/college-email/send (uses server/gmailWorkers.js)
│           └── verify.js        # POST /api/college-email/verify
├── server/                      # Shared server-side modules (dev + CF Pages)
│   ├── collegeEmail.js          # @lpu.in OTP logic, HMAC hashing, rate & daily caps
│   ├── gmail.js                 # Nodemailer Gmail SMTP sender (local Vite dev only)
│   ├── gmailWorkers.js          # cloudflare:sockets TLS SMTP sender (production CF Pages)
│   └── switches.js              # Shared feature flags (LPU_VERIFICATION_ON)
├── components/
│   ├── Band.tsx                 # Coloured top band + Reading layout wrapper
│   ├── Chatbot.tsx              # Floating FoodieBot widget
│   ├── CollegeEmailVerification.tsx # @lpu.in email verification UI
│   ├── ConfirmationModal.tsx    # Legacy confirmation dialog
│   ├── CookieBanner.tsx         # Cookie consent banner
│   ├── Gate.tsx                 # Split layout for auth pages
│   ├── InstallAppPopup.tsx      # PWA install modal (7-day localStorage snooze)
│   ├── LocationSelector.tsx     # Campus / custom saved location picker
│   ├── MegaFooter.tsx           # Full footer (Home) + MiniFooter (other pages)
│   ├── Navbar.tsx               # Top bar + mobile bottom TabBar
│   ├── OfflineBanner.tsx        # Offline status bar
│   ├── ScrollToTop.tsx          # Route-change scroll reset
│   ├── Stall.tsx                # VendorFace, Rating, busyWord, StallCard
│   ├── VerifiedBadge.tsx        # Verified LPU student badge icon
│   └── ui/
│       ├── ConfirmationModal.tsx
│       ├── Field.tsx            # Field, Area, Choice form controls
│       ├── ImageUpload.tsx      # Drag-and-drop upload with compression & preview
│       ├── LoadingSpinner.tsx   # PageLoading & RowSkeletons
│       ├── Modal.tsx            # Focus-trapped portal dialog
│       └── Picker.tsx           # Custom dropdown (bottom sheet on mobile)
├── contexts/
│   ├── AuthContext.tsx          # Auth state, login/signup/OAuth, 6-digit UID gen
│   ├── LocationContext.tsx      # Selected campus/custom location + GPS
│   └── ThemeContext.tsx         # Light / dark / system theme class on <html>
├── hooks/
│   ├── queryClient.ts           # TanStack Query config (offlineFirst)
│   ├── useAdmin.ts              # useAdminStats
│   ├── useInstallPrompt.ts      # beforeinstallprompt + iOS/Android/in-app detect
│   ├── usePageMeta.ts           # Per-route title, meta description, canonical, OG
│   ├── useProfile.ts            # useProfile, useActivity, useUpdateProfile
│   ├── usePushNotifications.ts  # FCM registration & foreground messages
│   ├── useSplits.ts             # useSplits, useMyRequests, useRequestJoin, useCreateSplit
│   ├── useUnread.ts             # Realtime unread message count badge
│   ├── useUserLocation.ts       # Geolocation + saved addresses
│   ├── useVendorRealtime.ts     # Realtime vendor status updates
│   └── useVendors.ts            # useVendors, useVendor, useVendorReviews, useMenuItems, useDishNames, useAddReview
├── pages/                       # 22 page files (18 routed in App.tsx)
│   ├── AboutUs.tsx              # Founder bio (Kalash Mani Tripathi) + Building It Live
│   ├── AdminDashboard.tsx       # Admin overview + tabs (vendors, users)
│   ├── AdminUsers.tsx           # User management tab
│   ├── AdminVendors.tsx         # Vendor CRUD, menu editor, AI menu scan tab
│   ├── Careers.tsx              # Placeholder page
│   ├── CompleteProfile.tsx      # Post-OAuth profile setup
│   ├── FAQ.tsx                  # Frequently asked questions
│   ├── Features.tsx             # Platform features showcase
│   ├── HelpCenter.tsx           # Direct admin chat support
│   ├── Home.tsx                 # Landing page
│   ├── Inbox.tsx                # Real-time 1:1 chat + UID search + @vendor mention
│   ├── Login.tsx                # Email/password + Google OAuth (+ in-place stay mode)
│   ├── MealSplits.tsx           # Meal splitting feed + create/join/cancel
│   ├── OurTeam.tsx              # Team placeholder page
│   ├── PrivacyPolicy.tsx        # Privacy policy (pending refresh)
│   ├── Profile.tsx              # User profile, activity, verification, settings
│   ├── Register.tsx             # Registration with validation
│   ├── ResetPassword.tsx        # Password reset flow
│   ├── TermsAndConditions.tsx   # Terms of service (pending refresh)
│   ├── VendorDashboard.tsx      # Legacy vendor-role dashboard (unrouted)
│   ├── VendorDetail.tsx         # Stall page, menu plate builder, photos, reviews
│   └── VendorList.tsx           # Browse, search, filter, sort stalls
├── services/
│   ├── firebase.ts              # Firebase app + messaging init
│   ├── geminiService.ts         # Client wrapper posting to /api/chat
│   ├── mockDatabase.ts          # Real central Supabase API layer (1,585 lines, ~65 KB)
│   ├── seeder.ts                # Legacy database seed script
│   └── supabase.ts              # Supabase JS client init
├── styles/
│   ├── app.css                  # Complete design system & responsive layout
│   └── fonts/                   # Self-hosted Anek Latin variable woff2 files
├── utils/
│   ├── compressImage.ts         # Canvas API JPEG resize/compression
│   ├── format.ts                # rs, many, day, clock, nearDay, place
│   ├── location.ts              # Haversine distance + vendor proximity sorting
│   ├── notify.ts                # react-hot-toast wrapper
│   ├── sanitize.ts              # Input sanitization & INPUT_LIMITS
│   ├── uploadImage.ts           # Supabase Storage upload/delete (bucket: images)
│   └── vendorStatus.ts          # Live/usual traffic helpers
├── migrations/                  # 12 SQL migration files
│   ├── 001_phase1_security_fixes.sql
│   ├── 002_phase2_scalability.sql
│   ├── 002a_create_split_participants.sql
│   ├── 002b_migrate_participants_data.sql
│   ├── 002c_drop_array_column.sql
│   ├── 002d_uuid_migration.sql
│   ├── 003_add_maps_url.sql
│   ├── 004_vendor_status.sql
│   ├── 005_location_support.sql
│   ├── 006_protect_user_role.sql
│   ├── 007_add_fk_cascades.sql
│   └── 008_college_email_verification.sql
├── tests/
│   ├── college_email.test.ts    # @lpu.in email verification tests
│   ├── gmail_workers.test.ts    # cloudflare:sockets SMTP sender tests
│   └── split_limit.test.ts      # Split join request rate-limit tests
├── public/                      # Icons, developer.jpg (400x400), SW, SEO files, _redirects
├── android/                     # Capacitor Android project
├── dataconnect/                 # Legacy Firebase Data Connect config (unused)
├── App.tsx                      # Router, zones, lazy pages, global chrome
├── index.tsx                    # React root + QueryClientProvider + styles/app.css
├── index.html                   # HTML shell, SEO/JSON-LD, preloader, IG fallback
├── types.ts                     # Shared TypeScript interfaces & enums
├── capacitor.config.ts          # Capacitor Android config
├── vite.config.ts               # Vite build + PWA + /api/* dev middleware
├── wrangler.toml                # Cloudflare Pages config (nodejs_compat)
├── firebase.json / .firebaserc / firestore.rules / firestore.indexes.json # Legacy Firebase config
├── supabase_schema.sql          # Legacy database schema (v1)
├── supabase_schema_v2.sql       # Consolidated base schema (v2; combine with 005–008)
├── metadata.json                # App metadata
├── tsconfig.json                # TypeScript config
└── package.json                 # Dependencies & scripts
```

> `design-preview/` is kept on disk locally and excluded via `.gitignore`.

---

## Environment Variables

Variable names referenced in code (never commit values):

| Variable | Scope | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Client + server | Supabase project URL (`SUPABASE_URL` fallback checked in some server code) |
| `VITE_SUPABASE_KEY` | Client + server | Supabase anon/public key (`VITE_SUPABASE_ANON_KEY` fallback in some server code) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Supabase service role key (push + college email verification) |
| `GEMINI_API_KEY` | Server only | Google Gemini API key (`functions/api/chat.js`, `scan-menu.js`) |
| `GMAIL_USER` | Server only | Gmail sender address for `@lpu.in` OTP emails |
| `GMAIL_APP_PASSWORD` | Server only | Gmail app password for SMTP (`smtp.gmail.com:465`) |
| `SHOW_CODES` | Dev only | Set to `true` in Vite middleware to log OTP codes / SMTP responses locally |
| `VITE_FIREBASE_API_KEY` | Client | Firebase Web API key (FCM) |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Client | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Client | Firebase Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client | FCM sender ID |
| `VITE_FIREBASE_APP_ID` | Client | Firebase app ID |
| `VITE_FIREBASE_VAPID_KEY` | Client | FCM Web Push VAPID key |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | Server only | Firebase Admin SDK service account JSON |
| `CAPACITOR_BUILD` | Build time | When `'true'`, sets Vite `base: ''` for Capacitor packaging |

> **Cloudflare config warning:** Do **not** add `pages_build_output_dir = "dist"` to `wrangler.toml` while managing env vars in the Cloudflare Dashboard — doing so switches Pages to file-managed mode and wipes/ignores Dashboard `Text` variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, `VITE_FIREBASE_*`). `server/gmailWorkers.js` uses `cloudflare:sockets` and requires **no** `nodejs_compat` flag. All `VITE_*` vars go in as **`Text`**; `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_KEY`, `GMAIL_USER`, and `GMAIL_APP_PASSWORD` go in as **`Secret`** (under Production).

---

## Development Commands

```bash
npm run dev       # Start Vite dev server (port 3000, bound to 0.0.0.0)
npm run build     # Production build → dist/
npm run preview   # Preview dist/ locally
npx vitest run    # Run unit tests (tests/college_email.test.ts, tests/split_limit.test.ts)
```

### Deployment (Cloudflare Pages)

GitHub auto-deploy is **connected** (`justkalesh/foodhunt101`, branch `master` → Cloudflare Pages project **`food-hunt`**, build command `npm run build`, output dir `dist`). Optional manual fallback:

```bash
npm run build && npx wrangler pages deploy dist --project-name food-hunt --branch master
```

> **Mismatch noted:** `package.json` `scripts.deploy` still passes `--project-name foodhunt101` (not yet updated to `food-hunt`).

### Android (Capacitor)

```bash
npx cap sync android
npx cap open android
npx cap run android
```

---

## Key Architectural Decisions

1. **Flat source layout** — All source files live at the repo root (`@` maps to `.`).
2. **Dual API layer (dev vs production)** — Local dev uses Vite middleware (`api/*.js` + `server/collegeEmail.js` directly); production uses Cloudflare Pages Functions (`functions/api/*`).
   - *Known drift:* `api/chat.js` uses plain `fetch` to Route429 (`gemini-3.6-flash`, includes FAQ/About/Building It Live context, no `GEMINI_API_KEY` check), while `functions/api/chat.js` uses `@google/generative-ai` (`gemini-flash-latest`, requires `GEMINI_API_KEY`, lacks the updated FAQ/About prompt).
3. **Supabase as primary backend** — PostgreSQL + RLS, Auth (email/password + Google OAuth), Realtime (chat + vendor updates), Storage (`images` bucket).
4. **Firebase for push notifications only** — Firestore rules and Data Connect files are legacy configs; app data lives in Supabase.
5. **Offline-first caching** — `QueryClient` uses `networkMode: 'offlineFirst'`, `staleTime: 5m`, `gcTime: 30m`, `retry: 1`, `refetchOnWindowFocus: true`. `OfflineBanner` displays offline state.
6. **Central API layer (`services/mockDatabase.ts`)** — Despite its name, this is the real Supabase client API layer (`api.users`, `api.vendors`, `api.menus`, `api.reviews`, `api.splits`, `api.messages`, `api.admin`).
7. **Provider hierarchy** (`index.tsx` + `App.tsx`):
   ```text
   React.StrictMode
     └── QueryClientProvider (TanStack Query)
           └── ThemeProvider (light / dark / system)
                 └── AuthProvider (Supabase Auth + user state)
                       └── BrowserRouter
                             └── LocationProvider (campus + GPS)
                                   └── ScrollToTop + AppContent
   ```
8. **Signed-out tab lock** — Opening `/inbox` or `/profile` while signed out (or disabled) renders `<Login stay />` in place instead of redirecting (commit `52fc841`).
9. **Chat deletion on split decline/leave** — Declining a join request deletes the conversation for both users. Confirmed as **intended behavior**.
10. **PWA install prompt** — `useInstallPrompt` listens for `beforeinstallprompt` at module load and detects iOS/Android/in-app browsers. Dismissal snoozes for **7 days** in `localStorage` (`fh_install_dismissed_at`).

---

## Database Schema & Migrations

Consolidated base schema: [supabase_schema_v2.sql](supabase_schema_v2.sql) (UUID `users.id`, `split_participants` join table, `public_profiles` view, `is_admin()`, RLS policies). Migrations `005`–`008` add:
- `005_location_support.sql` — `campus_locations` (seeded LPU spots) and `user_addresses`
- `006_protect_user_role.sql` — `trg_protect_user_sensitive_columns` trigger preventing self-escalation of `role`, `is_disabled`, `loyalty_points`
- `007_add_fk_cascades.sql` — `ON DELETE CASCADE` / `SET NULL` fixes for user/vendor deletion
- `008_college_email_verification.sql` — private `college_email_verifications` table (service_role only), clears legacy simulated Aadhaar badges, extends trigger to cover `is_verified` and `INSERT`. **Applied on live Supabase** (confirmed by OTP testing).

---

## User Roles

| Role | Access |
| --- | --- |
| `student` | Default. Browse stalls, create/join splits, chat, review, verify `@lpu.in` email |
| `admin` | Full platform access (`AdminDashboard` tabs: overview, vendors, users) |
| `vendor` | Enum exists; `pages/VendorDashboard.tsx` is currently unrouted |

---

## Recent Changes & Current State

### Last committed (`52fc841`)
- Fixed mobile signed-out `/inbox` and `/profile` redirect glitch by rendering `<Login stay />` in place. Deployed manually to Cloudflare Pages project `food-hunt`.

### Deployed (`79b6595` → `3114067` + email safety fixes)
- **Batch 1 & Docs (`79b6595`):** `.gitignore` ignores `design-preview/`; `CODE_REVIEW_STATUS.md` removed; `CONTEXT.md`, `DESIGN.md`, `README.md` audited and rewritten; `AboutUs.tsx` updated (`justkalesh@gmail.com`, Building It Live email, `400x400` `public/developer.jpg`); `index.html` JSON-LD & `api/chat.js` updated to `@foodhunt.app` (+ Building It Live info); `server/switches.js` enabled `LPU_VERIFICATION_ON = true`; `CollegeEmailVerification.tsx` mentions Junk / Quarantined emails; `styles/app.css` fixed `date`/`time` overflow, `.two` alignment, hid root vertical scrollbar (`html, body`), and added `touch-action: manipulation`.
- **Cloudflare-native SMTP (`fb122cb`, `3114067`):** Added `server/gmailWorkers.js` (`cloudflare:sockets`, implicit TLS on `smtp.gmail.com:465`, `AUTH PLAIN`, zero `node:*` imports) + `tests/gmail_workers.test.ts`; wired into `functions/api/college-email/send.js`. Removed `pages_build_output_dir` from `wrangler.toml` so Dashboard `Text` variables (`VITE_*`) continue injecting. **Verified live on `food-hunt.app`** (`send` → `200`, `verify` → `409` duplicate email guard working with `buildingitlive@gmail.com` app password).
- **Email reliability polish (`5413e51`):** `server/collegeEmail.js` decrements `sends` on any failed send (prevents false `429` lockout) and returns `503` instead of `502` (prevents Cloudflare from replacing JSON error text with its HTML 502 page). `server/gmailWorkers.js` strips accidental surrounding quotes from copied `.env` credentials.
- **Unit tests (`npx vitest run`):** 3 files, 19 tests passing.

### Time-aware hero & tagline wrapping (`832bfdf`)
- `pages/Home.tsx` — hero meal word changes by local browser hour (`breakfast` 5–10, `lunch` 11–15, `a snack` 16–18, `dinner` 19–22, `a late bite` 23–4); wrapped `{meal}` and `for ₹{budget}?` in `<span className="keep">`.
- `styles/app.css` — added `.keep { white-space: nowrap; }` (resets below `300px`), `.hero .giant { line-height: .92 }`, and tuned `.giant` scale across desktop (`clamp(58px, 8.8vw, 148px)`) and mobile (`clamp(46px, 15.5vw, 108px)`) so every tagline wraps cleanly from `320px` up (`AboutUs`, `Home`, `Gate`).

### Queued / Open Work
- **Immediate checks:** Phone Wi-Fi preview (likely campus Wi-Fi client isolation on `10.36.101.77/20` or Windows Firewall blocking port 3000), `/about` visual check for new `developer.jpg` (`brightness(1.5)` / `aspect-ratio: 4/5`), DevTools check of updated `.giant` taglines at `320px` / `768px` / `1440px`, and **PWA zoom still persists** (current `touch-action: manipulation` only stops double-tap zoom, NOT pinch-zoom — Option B needed: `maximum-scale=1.0, user-scalable=no` + `touch-action: pan-x pan-y` + iOS `gesturestart`/`gesturechange` guard, accessibility trade-off noted).
- **Batch 2 (UI, Search & Verification Polish):**
  - Vendor photo album mobile fix (code audit complete — suspects: `loading="lazy"` inside scrollable modal, `.mbody` grid vs flex + missing `height: auto`, no `onError` / duplicate `key={url}`, `.shop .acts` horizontal clip, immediate delete-before-save in `ImageUpload.tsx`).
  - Fuzzy ("elastic") + ghost search on `VendorList`.
  - **Verified badge alignment & placement:**
    - `Profile.tsx` (`h1.big`): fixed `34px` badge with `vertical-align: -0.1em` sits low next to `Kalash` — switch to flex `align-items: center` with `em`-scaled badge.
    - `MealSplits.tsx`: add aligned tick **in front of the split heading** for verified creators, fetch `is_verified` for all seat participant IDs (not just `creator_id`), and align ticks on `Host` / `Taken` / `You` seats (decide: title + seats vs title only).
    - `Inbox.tsx`: switch sidebar/header rows to flex `align-items: center` + `flex: none` badge (prevents `.cut` clipping), replace `c.id.split('_')` with `c.participants`, and fetch `is_verified` when opening a fresh chat via search/`?userId=`.
  - **Host-accept-first DM gating (split join requests):**
    - User A (host) sees User B's split-request DM + Accept/Decline card immediately; User B **cannot see** that DM in Inbox, unread badge (`useUnread`), search, or `?userId=` until User A accepts (User B can still withdraw from `/splits`). Accepting unlocks it; declining deletes it.
    - *Decisions to pick when starting this batch:* (1) keep pre-existing open chats between A & B visible (only hide chats created for a pending request), and (2) **Option A** (app-layer filter in `mockDatabase.ts` + `Inbox.tsx`, zero SQL migration) **vs Option B** (real DB enforcement via migration `009`: `hidden_for uuid[]`, updated `conversations` RLS, and `cancelRequest` handling).
- **Batch 3 (Security):** Injection protection across all inputs + `ilike` escaping + URL scheme validation; `public/_headers` (clickjacking / CSP `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`); forgot-password & CSRF/CORS audit; JWT & auth enforcement on `/api/send-push` and `/api/scan-menu` (currently no auth/admin check); rate limiting & prompt hardening on `/api/chat`; reconcile `api/chat.js` vs `functions/api/chat.js`.
- **Batch 4 (Features):** Public read-only vendor API / proxy with caching & rate limits; first-visit walkthrough tutorial.
- **Known bugs noted (not yet fixed):** `scan-menu.js` strips decimals from prices (`45.50` → `4550`); `mockDatabase.ts` review `+5` loyalty points reverted by trigger `006`/`008`; `mockDatabase.ts` calls `supabase.auth.admin.createUser` in browser; `getReviews` does not join reviewer names; `AdminDashboard` "Active vendors" counts inactive rows; `public/_redirects` `/* /index.html 200` emits harmless infinite-loop warning on Cloudflare; stale `package.json` `deploy` project name (`foodhunt101`); stale `PrivacyPolicy.tsx`, `TermsAndConditions.tsx`, `public/sitemap.xml`; optional `index.html` preloader `"Finding lunch…"` not yet time-aware.

---

## Contact & Attribution

- **Food-Hunt:** `foodhunt101lpu@gmail.com` · `@foodhunt.app` · `https://food-hunt.app`
- **Founder (About section only):** Kalash Mani Tripathi · `justkalesh@gmail.com` · `@kalash.who`
- **Studio:** Building It Live · `buildingitlive@gmail.com` · `https://buildingitlive.com` (footer already reads *"Made by Building It Live"*)
- **App ID (Android):** `com.foodhunt.app`
