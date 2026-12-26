# Food-Hunt — Project Context

> **Find Food. Find Friends.**
> Campus food discovery and social dining platform built for LPU (Lovely Professional University) students.

*Last updated: 2026-12-21*

---

## Project Overview

Food-Hunt is a full-stack web application (with Android hybrid support via Capacitor) that helps LPU students discover campus food vendors, share meals through a splitting system, chat in real time, verify their `@lpu.in` student status, and get AI-powered food recommendations. It is deployed on Cloudflare Pages at `https://food-hunt.app` (project name `food-hunt`; **GitHub auto-deploy is now connected** from `master`).

**Current Status:** Live on `https://food-hunt.app`. `CODE_REVIEW_STATUS.md` was removed (obsolete checklist from the pre-redesign era). `origin/master` is at `d10510e` (live `@lpu.in` email verification via `cloudflare:sockets`, Batch 2 UI/search/badges/join-request hiding, installed-app zoom lock, Ask to join / Withdraw spinner & toast, Batch 3 security hardening, verified Google OAuth branding, and FoodieBot switched to Groq with compact context caching).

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
| **AI / ML** | Groq (`openai/gpt-oss-20b`) + Google Gemini (`@google/generative-ai` + Route429 worker) | FoodieBot chatbot (Groq primary, Route429 Gemini fallback) + menu OCR scanning |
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
├── functions/                # Cloudflare Pages Functions (thin wrappers around server/*.js)
│   ├── _routes.json          # Routing config (/api/*)
│   └── api/
│       ├── chat.js           # → server/chat.js
│       ├── scan-menu.js      # → server/scanMenu.js
│       ├── send-push.js      # → server/sendPush.js
│       └── college-email/
│           ├── send.js       # Send @lpu.in verification code
│           └── verify.js     # Verify @lpu.in code
├── server/                   # All server logic, shared by the live functions and the local dev server
│   ├── http.js               # json(), readJson() size cap, caller() from the sign-in token, tooMany() rate limit
│   ├── chat.js               # FoodieBot (Groq primary, Route429 Gemini fallback), caps, limit, prompt guard
│   ├── scanMenu.js           # Admin-only menu OCR (Gemini Vision), keeps price decimals
│   ├── sendPush.js           # FCM push; admins send to anyone/ALL, students only to admins
│   ├── collegeEmail.js       # OTP generation, HMAC hash, cooldown & daily cap
│   ├── gmail.js              # Nodemailer Gmail SMTP transport (local dev only)
│   ├── gmailWorkers.js       # cloudflare:sockets TLS SMTP (production CF Pages)
│   └── switches.js           # Shared feature flags (LPU_VERIFICATION_ON)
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
│   ├── useUnread.ts             # useInbox (chat list, shared) and the unread badge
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
│   ├── apiFetch.ts              # postApi() helper sending Bearer access token
│   ├── firebase.ts              # Firebase app + messaging init
│   ├── geminiService.ts         # Client wrapper posting to /api/chat
│   ├── mockDatabase.ts          # Real central Supabase API layer (1,585 lines, ~65 KB)
│   ├── seeder.ts                # Legacy database seed script
│   └── supabase.ts              # Supabase JS client init
├── styles/
│   ├── app.css                  # Complete design system & responsive layout
│   └── fonts/                   # Self-hosted Anek Latin variable woff2 files
├── utils/
│   ├── autoUpdate.ts            # Reloads an open app once a new release is ready and nothing is being typed
│   ├── chatContext.ts           # Compact plain-text FoodieBot context builder (≤ 5,500 chars)
│   ├── compressImage.ts         # Canvas API JPEG resize/compression
│   ├── format.ts                # rs, many, day, clock, nearDay, place
│   ├── location.ts              # Haversine distance + vendor proximity sorting
│   ├── notify.ts                # react-hot-toast wrapper
│   ├── safeUrl.ts               # webUrl() http(s) check & literalLike() escaping
│   ├── sanitize.ts              # Input sanitization & INPUT_LIMITS
│   ├── search.ts                # Forgiving typo/prefix search & suggestions
│   ├── uploadImage.ts           # Supabase Storage upload/delete (bucket: images)
│   └── vendorStatus.ts          # Live/usual traffic helpers
├── migrations/                  # 14 SQL migration files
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
│   ├── 008_college_email_verification.sql
│   ├── 009_access_rules_and_split_functions.sql
│   └── 010_image_storage_rules.sql
├── tests/
│   ├── chat_context.test.ts     # FoodieBot compact context builder tests
│   ├── college_email.test.ts    # @lpu.in email verification tests
│   ├── gmail_workers.test.ts    # cloudflare:sockets SMTP sender tests
│   ├── join_request_hiding.test.ts # Join requests hidden from asker until accepted
│   ├── search.test.ts           # Forgiving vendor search tests
│   ├── server_routes.test.ts    # Auth, caps, decimals, prompt guard & Groq/fallback tests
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
├── supabase_schema_v2.sql       # Consolidated base schema (v2; combine with 005–010)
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
| `GROQ_API_KEY` | Server only | Groq API key (primary provider for FoodieBot in `server/chat.js`) |
| `GROQ_MODEL` | Server only | Optional Groq model override (defaults to `openai/gpt-oss-20b`) |
| `GEMINI_API_KEY` | Server only | Google Gemini API key (`server/scanMenu.js`; fallback for `server/chat.js` via Route429 proxy) |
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

> **Cloudflare config warning:** Do **not** add `pages_build_output_dir = "dist"` to `wrangler.toml` while managing env vars in the Cloudflare Dashboard — doing so switches Pages to file-managed mode and wipes/ignores Dashboard `Text` variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, `VITE_FIREBASE_*`). `server/gmailWorkers.js` uses `cloudflare:sockets` and requires **no** `nodejs_compat` flag. All `VITE_*` vars go in as **`Text`**; `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_KEY`, `GMAIL_USER`, and `GMAIL_APP_PASSWORD` go in as **`Secret`** (under Production).

---

## Development Commands

```bash
npm run dev       # Start Vite dev server (port 3000, bound to 0.0.0.0)
npm run build     # Production build → dist/
npm run preview   # Preview dist/ locally
npx vitest run    # Run unit tests (7 files, 42 tests)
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
2. **One server layer for dev and production** — All server logic lives in `server/*.js`. `functions/api/*.js` are thin Cloudflare wrappers, and `vite.config.ts` turns local requests into `Request` objects and calls the same handlers. The old `api/*.js` dev copies, which had drifted from production, were removed in Batch 3.
   - Server routes find the caller from the `Authorization: Bearer <access token>` header (`caller()` in `server/http.js`), never from the body. The app sends it through `postApi()` (`services/apiFetch.ts`).
   - Routes are same-origin only (no CORS headers). `tooMany()` is a per-instance rate limit, a first line of defence only. The real limit should be a Cloudflare WAF rate-limiting rule on `/api/*`.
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
   - Accept, decline, withdraw and leave are database functions (`answer_split_request`, `withdraw_split_request`, `leave_split` in migration `009`), called with `supabase.rpc()`. They check the caller and the free spots, and run in one transaction. The app can't write other people's rows directly.
   - `is_closed` means finished or cancelled. A **full** split stays open (count the participants), so members still see it and leaving frees a spot.
10. **PWA install prompt** — `useInstallPrompt` listens for `beforeinstallprompt` at module load and detects iOS/Android/in-app browsers. Dismissal snoozes for **7 days** in `localStorage` (`fh_install_dismissed_at`).
11. **No zoom in the installed app only** — An inline script in `index.html`, run before the first paint, detects the installed app: a `display-mode` of `standalone`, `fullscreen`, `minimal-ui` or `window-controls-overlay`, iOS `navigator.standalone`, or the Capacitor app. It then adds `html.app` and switches the viewport to `maximum-scale=1, user-scalable=no`. It blocks iOS `gesturestart`/`gesturechange`, two-finger `touchmove`, Ctrl/⌘ + wheel and trackpad pinch, and Ctrl/⌘ with `+` `−` `0`. CSS sets `html.app, html.app body { touch-action: pan-x pan-y; }`. **Normal browser tabs keep zoom on purpose** (accessibility), with `touch-action: manipulation` stopping only double-tap zoom. Android's "Force enable zoom" accessibility setting still overrides it, as intended.
12. **Split requests show their progress** — Tapping **Ask to join** or **Withdraw** in `MealSplits.tsx` turns the button into a disabled spinner ("Sending…" / "Withdrawing…", `busy` state, `.btnspin`), so slow connections get clear feedback and double taps are ignored. One toast per split (id `split-<splitId>`) shows "Sending your request…" / "Withdrawing your request…" and is **updated in place** (`notify.working` → `notify.ok` / `notify.bad` with the same id). On success, the button and toast change together; on failure, the toast shows the error and the button returns. Request IDs are kept in a ref (`requestIds`), so Withdraw needs no lookup (it falls back to `getMyRequests` if needed), and the feed isn't reloaded. `myRequests` holds **pending** requests only. *(Replaced the brief "instant swap in the background" version from `45ba080`, which on slow internet stacked toasts and changed the button before saving finished.)*
13. **Join requests hidden from the asker until accepted** — App-layer only: `hiddenUntilAccepted()` in `mockDatabase.ts` filters `getInbox` (and `useUnread`) and `getConversation(id, viewerId)`. Earlier chats between the two users stay visible, minus the request message.

---

## Database Schema & Migrations

Consolidated base schema: [supabase_schema_v2.sql](supabase_schema_v2.sql) (UUID `users.id`, `split_participants` join table, `is_admin()`, RLS policies). Migrations `005`–`010` add:
- `005_location_support.sql` — `campus_locations` (seeded LPU spots) and `user_addresses`
- `006_protect_user_role.sql` — `trg_protect_user_sensitive_columns` trigger preventing self-escalation of `role`, `is_disabled`, `loyalty_points`
- `007_add_fk_cascades.sql` — `ON DELETE CASCADE` / `SET NULL` fixes for user/vendor deletion
- `008_college_email_verification.sql` — private `college_email_verifications` table (service_role only), clears legacy simulated Aadhaar badges, extends trigger to cover `is_verified` and `INSERT`. **Applied on live Supabase** (confirmed by OTP testing).
- `009_access_rules_and_split_functions.sql` — people can only post as themselves, bans block every write (restrictive policies), admins can delete reviews and cancel splits, split functions, a trigger that keeps stall ratings, and the welcome message. Drops `public_profiles`. **Applied on live Supabase (27 Dec).**
- `010_image_storage_rules.sql` — members manage only their own profile photos in the `images` bucket, admins manage everything. **Applied on live Supabase (27 Dec).**

---

## User Roles

| Role | Access |
| --- | --- |
| `student` | Default. Browse stalls, create/join splits, chat, review, verify `@lpu.in` email |
| `admin` | Full platform access (`AdminDashboard` tabs: overview, vendors, users) |
| `vendor` | Enum exists; `pages/VendorDashboard.tsx` is currently unrouted |

---

## Recent Changes & Current State

### Latest (`master` at `d10510e`, deployed 21 Dec)
- **FoodieBot switched to Groq (`d10510e`):**
  - `server/chat.js` calls Groq (`https://api.groq.com/openai/v1/chat/completions`, default `openai/gpt-oss-20b`, overridable via `GROQ_MODEL`) with `reasoning_effort: 'low'`, `reasoning_format: 'parsed'`, `max_completion_tokens: 1024`, `temperature: 0.4`, quote-stripping on `GROQ_API_KEY`, and `<think>...</think>` stripping. Keeps all Batch 3 caps/guards (`500` char question, `400k` data, `12/min`, `</?data>` strip, `503`). Falls back to the Route429 Gemini proxy if `GROQ_API_KEY` is missing or Groq fails (when `GEMINI_API_KEY` is set).
  - `utils/chatContext.ts` (new): pure compact context builder (≤ `5,500` chars, no UUID bloat): all active stalls (1 line each), optional nearest 6 stalls, up to 60 scored menu items grouped by stall, up to 8 open non-expired splits, up to 8 recent/matching reviews.
  - `components/Chatbot.tsx`: reuses `useVendors()` and caches `menus`/`reviews`/`splits` for 5 minutes (`cacheRef`) so follow-ups skip Supabase. Single-turn (stateless).
  - Tests: updated `tests/server_routes.test.ts` and added `tests/chat_context.test.ts` (7 files, 42 tests passing).
- **Doc sync (`31f9385`):** patched missing Batch 3 entries in `README.md` and stale lines in `CONTEXT.md`.
- **Google OAuth branding verified (21 Dec):** Google Cloud Console Verification centre shows Branding verified (green checkmark) after verifying `food-hunt.app` in Search Console. Data access needs no sensitive scope review.

### Earlier (deployed 20 Dec; `bc87574`)
- **Batch 2 (`66bcaee`):** menu photo album fix, forgiving search, verified badge alignment, and join requests hidden until accepted. Details are in *Queued / Open Work → Batch 2* below.
- **Share button (`cd32e23`):** Share on stall pages is a 48×48 icon-only chip (`.chips .only`, `aria-label="Share this stall"`). On phones the action chips use a 6px gap and 10px side padding, so Phone, Photos and Share fit on one row at 375px. At 320px the row still scrolls sideways.
- **Installed-app zoom lock (`903c7af`):** see Key Architectural Decision 11.
- **Faster Ask to join / Withdraw (`45ba080`), then a loading state (next commit):** see Key Architectural Decision 12. The data layer also makes fewer and parallel calls:
  - `requestJoin` runs the rate-limit count, split lookup and already-joined check together. It fetches the existing-chat check and both users' names together, with one `in()` query. It saves the request message and the chat-preview update together.
  - `cancelRequest` dropped a redundant fetch of the request.
- **Unit tests:** 6 files, 39 tests passing at `bc87574` *(now 7 files, 42 tests at `d10510e`)*.
- **Earlier (`52fc841`):** signed-out `/inbox` and `/profile` render `<Login stay />` in place instead of redirecting.

### Deployed (`79b6595` → `3114067` + email safety fixes)
- **Batch 1 & Docs (`79b6595`):** `.gitignore` ignores `design-preview/`; `CODE_REVIEW_STATUS.md` removed; `CONTEXT.md`, `DESIGN.md`, `README.md` audited and rewritten; `AboutUs.tsx` updated (`justkalesh@gmail.com`, Building It Live email, `400x400` `public/developer.jpg`); `index.html` JSON-LD & `api/chat.js` updated to `@foodhunt.app` (+ Building It Live info); `server/switches.js` enabled `LPU_VERIFICATION_ON = true`; `CollegeEmailVerification.tsx` mentions Junk / Quarantined emails; `styles/app.css` fixed `date`/`time` overflow, `.two` alignment, hid root vertical scrollbar (`html, body`), and added `touch-action: manipulation`.
- **Cloudflare-native SMTP (`fb122cb`, `3114067`):** Added `server/gmailWorkers.js` (`cloudflare:sockets`, implicit TLS on `smtp.gmail.com:465`, `AUTH PLAIN`, zero `node:*` imports) + `tests/gmail_workers.test.ts`; wired into `functions/api/college-email/send.js`. Removed `pages_build_output_dir` from `wrangler.toml` so Dashboard `Text` variables (`VITE_*`) continue injecting. **Verified live on `food-hunt.app`** (`send` → `200`, `verify` → `409` duplicate email guard working with `buildingitlive@gmail.com` app password).
- **Email reliability polish (`5413e51`):** `server/collegeEmail.js` decrements `sends` on any failed send (prevents false `429` lockout) and returns `503` instead of `502` (prevents Cloudflare from replacing JSON error text with its HTML 502 page). `server/gmailWorkers.js` strips accidental surrounding quotes from copied `.env` credentials.
- **Unit tests (`npx vitest run`) at that point:** 3 files, 19 tests passing. *(Now 5 files, 29 tests.)*

### Time-aware hero & tagline wrapping (`832bfdf`)
- `pages/Home.tsx` — hero meal word changes by local browser hour (`breakfast` 5–10, `lunch` 11–15, `a snack` 16–18, `dinner` 19–22, `a late bite` 23–4); wrapped `{meal}` and `for ₹{budget}?` in `<span className="keep">`.
- `styles/app.css` — added `.keep { white-space: nowrap; }` (resets below `300px`), `.hero .giant { line-height: .92 }`, and tuned `.giant` scale across desktop (`clamp(58px, 8.8vw, 148px)`) and mobile (`clamp(46px, 15.5vw, 108px)`) so every tagline wraps cleanly from `320px` up (`AboutUs`, `Home`, `Gate`).

### Queued / Open Work
- **Immediate checks:** Phone Wi-Fi preview (likely campus Wi-Fi client isolation on `10.36.101.77/20` or Windows Firewall blocking port 3000), `/about` visual check for new `developer.jpg` (`brightness(1.5)` / `aspect-ratio: 4/5`), DevTools check of updated `.giant` taglines at `320px` / `768px` / `1440px`. Test on real phones: the installed-app zoom lock, join-request hiding with two real accounts, and an admin replacing a vendor photo and saving. Decide whether to keep the hidden desktop scrollbar.
- **Batch 2 (UI, Search & Verification Polish): done and deployed (`66bcaee`, 20 Dec).**
  - Menu photo album: a plain flex column (`.album`) instead of the dialog grid, which made tall photos overlap on phones. Tap a photo to open it full size, and broken photos are hidden. `ImageUpload` no longer deletes Storage files itself. `AdminVendors` deletes replaced or removed pictures only after a successful save, and `Profile` deletes the old photo only after saving.
  - Forgiving search on `VendorList` (`utils/search.ts`): word starts and small typos match, results are ranked by match (names first), a grey completion appears inside the box (`.suggest`; tap it, or press Tab or →, to use it), and "Did you mean …?" shows when nothing matches. Note: `.ghost` is the Picker's hidden `<select>`, so don't reuse that class name.
  - Verified badges: `VerifiedBadge` scales with the text (`.vbadge`), and `.named` keeps it centred beside the name and outside `.cut`. Profile `h1`. Split heading tick for verified hosts. Corner "sticker" badges on seats for every verified member (`verifiedMembers`). Inbox rows and header use `c.participants` instead of `id.split('_')`, and a chat opened from search or `?userId=` has its badge checked too.
  - Join requests hidden from the asker until the host accepts: **app-layer only** (Option A), and earlier chats stay visible. `hiddenUntilAccepted()` in `mockDatabase.ts` filters `getInbox` (and therefore `useUnread`) and `getConversation(id, viewerId)`. The host sees everything straight away. No migration was needed. The database still lets the asker read these rows.
  - Date and Time stack on phones narrower than 360px so the date isn't cut off.
  - Tests: `tests/search.test.ts`, `tests/join_request_hiding.test.ts` (29 tests in total).
- **Batch 3 (Security): done (20 Dec).**
  - `/api/send-push`: signed-in only. Admins can notify anyone or `ALL`, students only admin accounts. Title ≤ 80 and body ≤ 300 characters, plus a per-caller limit.
  - `/api/scan-menu`: admins only, with an image size cap and a MIME allowlist. The decimal bug is fixed.
  - `/api/chat`: size caps, 12 questions a minute per visitor, and a prompt guard (system instruction, `<data>` block that can't be closed early, off-topic refusal). It runs on one shared version.
  - CORS `*` removed.
  - `public/_headers` added.
  - User search: `ilike` wildcards escaped (`literalLike`). Before, typing `%` matched any user.
  - Map and menu-photo links must be http(s) (`webUrl`), and admins can't save a non-https map link.
  - Error responses no longer leak internal details.
  - Tests: `tests/server_routes.test.ts`.
  - **Reviewed and left as is:** password reset (Supabase sends the email and redirects to `https://food-hunt.app`). Cross-site request forgery doesn't apply, because the API uses bearer tokens, not cookies.
  - **Still open:**
    - Add `GROQ_API_KEY` as a **`Secret`** in Cloudflare Pages (**Settings → Variables and secrets → Production**) and local `.env`, then redeploy once so live FoodieBot uses Groq instead of falling back to Gemini.
    - **FoodieBot efficiency upgrade (proposed, not yet started):** (1) move static rules above `<data>` for Groq prefix caching, (2) keyword intent router so FAQ/splits send minimal data, (3) move context fetch server-side with 5-min edge cache (also closes client `contextData` injection & fixes 1,000-row menu cap), (4) optional 2–4 message follow-up memory.
    - **Stale `#` split mentions in `pages/Inbox.tsx` (diagnosed, not yet fixed):** `loadActiveSplits()` doesn't filter expired `split_time < now` or full splits, and `splitsLoadedRef.current` caches the list permanently per Inbox visit.
    - Add a Cloudflare WAF rate-limiting rule for `/api/*` in the dashboard.
    - The **Route429 proxy URL is in this public repo**, so anyone can use it, and the Gemini key behind it. Lock the proxy in the Route429 project, for example with a shared secret header.
    - `firebase-admin`, `framer-motion`, and `@google/genai` are unused in `package.json`.
- **Batch 4 (Features):** Public read-only vendor API / proxy with caching & rate limits; first-visit walkthrough tutorial.
- **Known bugs noted (not yet fixed):** `mockDatabase.ts` review `+5` loyalty points reverted by trigger `006`/`008`; `mockDatabase.ts` calls `supabase.auth.admin.createUser` in browser; `getReviews` does not join reviewer names; `AdminDashboard` "Active vendors" counts inactive rows; `public/_redirects` `/* /index.html 200` emits harmless infinite-loop warning on Cloudflare; stale `package.json` `deploy` project name (`foodhunt101`); stale `PrivacyPolicy.tsx`, `TermsAndConditions.tsx`, `public/sitemap.xml`; optional `index.html` preloader `"Finding lunch…"` not yet time-aware.

---

## Contact & Attribution

- **Food-Hunt:** `foodhunt101lpu@gmail.com` · `@foodhunt.app` · `https://food-hunt.app`
- **Founder (About section only):** Kalash Mani Tripathi · `justkalesh@gmail.com` · `@kalash.who`
- **Studio:** Building It Live · `buildingitlive@gmail.com` · `https://buildingitlive.com` (footer already reads *"Made by Building It Live"*)
- **App ID (Android):** `com.foodhunt.app`
