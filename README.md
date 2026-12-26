<p align="center">
  <img src="public/logo.png" alt="Food-Hunt Logo" width="120" height="120" style="border-radius: 20px;">
</p>

<h1 align="center">Food-Hunt</h1>
<h3 align="center">Find Food, Find Friends.</h3>

Campus food discovery, menu browsing, meal splitting, real-time chat, and AI recommendations built for LPU (Lovely Professional University) students. Live at [food-hunt.app](https://food-hunt.app).

---

## Tech Stack Overview

| Layer | Technology | Purpose |
| --- | --- | --- |
| **Frontend** | React 19 + TypeScript | UI with hooks and lazy-loaded routes |
| **Build Tool** | Vite 6 + `vite-plugin-pwa` | Fast HMR dev server, builds, PWA service worker & manifest |
| **Routing** | React Router DOM 7 (`BrowserRouter`) | Client-side SPA routing |
| **Styling** | Custom CSS (`styles/app.css`) | "Sign-painter's enamel" theme + self-hosted `Anek Latin` woff2 |
| **State / Cache** | TanStack Query v5 | Server-state caching with `offlineFirst` network mode |
| **Backend (BaaS)** | Supabase | PostgreSQL + RLS + Auth + Realtime + Storage (`images`) |
| **Email (OTP)** | `cloudflare:sockets` TLS SMTP (prod) + Nodemailer (dev) | `@lpu.in` student verification codes via Gmail |
| **AI / ML** | Groq (`openai/gpt-oss-20b`) + Google Gemini fallback | FoodieBot chatbot (Groq primary, Route429 Gemini fallback) + menu OCR scanning |
| **Push Notifications** | Firebase Cloud Messaging + Firebase Admin | Real-time push notifications |
| **Image Handling** | Canvas API + Supabase Storage | Client-side JPEG compression & upload |
| **Icons & Toasts** | Lucide React + `react-hot-toast` | Icon library & notifications |
| **Mobile** | Capacitor 8 (Android) | Hybrid Android app wrapper (`com.foodhunt.app`) |
| **Testing** | Vitest | Unit tests |
| **Deployment** | Cloudflare Pages + Wrangler | Static hosting (`dist/`) + Pages Functions (`functions/api/`) |

---

## Project Structure

```text
Food-hunt-master/
├── android/                  # Capacitor Android project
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
│   ├── Band.tsx              # Coloured page header band + Reading wrapper
│   ├── Chatbot.tsx           # Floating FoodieBot widget
│   ├── CollegeEmailVerification.tsx # @lpu.in email verification UI
│   ├── ConfirmationModal.tsx # Legacy confirmation modal
│   ├── CookieBanner.tsx      # Cookie consent banner
│   ├── Gate.tsx              # Split layout for auth pages
│   ├── InstallAppPopup.tsx   # PWA install popup (7-day snooze)
│   ├── LocationSelector.tsx  # Campus / custom saved location picker
│   ├── MegaFooter.tsx        # Full footer (Home) + MiniFooter (inner pages)
│   ├── Navbar.tsx            # Top bar + mobile bottom TabBar
│   ├── OfflineBanner.tsx     # Offline status banner
│   ├── ScrollToTop.tsx       # Route-change scroll reset
│   ├── Stall.tsx             # VendorFace, Rating, busyWord, StallCard
│   ├── VerifiedBadge.tsx     # Verified LPU student badge icon
│   └── ui/
│       ├── ConfirmationModal.tsx
│       ├── Field.tsx         # Field, Area, Choice form controls
│       ├── ImageUpload.tsx   # Drag-and-drop upload with compression
│       ├── LoadingSpinner.tsx
│       ├── Modal.tsx         # Focus-trapped portal modal
│       └── Picker.tsx        # Custom dropdown (bottom sheet on mobile)
├── contexts/
│   ├── AuthContext.tsx       # Auth state, OAuth, 6-digit UID generation
│   ├── LocationContext.tsx   # Selected location + campus spots + GPS
│   └── ThemeContext.tsx      # Light / dark / system mode
├── hooks/
│   ├── queryClient.ts        # TanStack Query client config (offlineFirst)
│   ├── useAdmin.ts           # useAdminStats
│   ├── useInstallPrompt.ts   # PWA install offer & OS detection
│   ├── usePageMeta.ts        # Dynamic page title / meta / canonical / OG
│   ├── useProfile.ts         # useProfile, useActivity, useUpdateProfile
│   ├── usePushNotifications.ts
│   ├── useSplits.ts          # useSplits, useMyRequests, useRequestJoin, useCreateSplit
│   ├── useUnread.ts          # Realtime unread inbox count
│   ├── useUserLocation.ts    # Geolocation + saved user addresses
│   ├── useVendorRealtime.ts  # Realtime vendor status updates
│   └── useVendors.ts         # Vendors, reviews, menu items, dish names hooks
├── pages/                    # 22 page files (18 routed in App.tsx)
│   ├── AboutUs.tsx           # Founder info, Building It Live, social links
│   ├── AdminDashboard.tsx    # Admin overview + vendors/users tabs
│   ├── AdminUsers.tsx        # User management tab
│   ├── AdminVendors.tsx      # Vendor CRUD, menu editor, AI menu scan tab
│   ├── Careers.tsx           # Placeholder page
│   ├── CompleteProfile.tsx   # Post-OAuth profile setup
│   ├── FAQ.tsx               # Frequently asked questions
│   ├── Features.tsx          # Features showcase
│   ├── HelpCenter.tsx        # Direct chat with team account
│   ├── Home.tsx              # Landing page (time-aware meal headline)
│   ├── Inbox.tsx             # Real-time chat + UID search + @vendor mentions
│   ├── Login.tsx             # Email/password + Google OAuth
│   ├── MealSplits.tsx        # Meal splitting feed + create/join/cancel
│   ├── OurTeam.tsx           # Placeholder page
│   ├── PrivacyPolicy.tsx     # Privacy policy
│   ├── Profile.tsx           # User profile, activity, verification badge
│   ├── Register.tsx          # Registration with validation
│   ├── ResetPassword.tsx     # Password reset flow
│   ├── TermsAndConditions.tsx # Terms of service
│   ├── VendorDashboard.tsx   # Legacy vendor-role dashboard (unrouted)
│   ├── VendorDetail.tsx      # Stall details, menu plate builder, photos, reviews
│   └── VendorList.tsx        # Browse, search, filter & sort stalls
├── services/
│   ├── apiFetch.ts           # postApi() helper sending Bearer access token
│   ├── firebase.ts           # Firebase app & messaging init
│   ├── geminiService.ts      # Client wrapper calling /api/chat
│   ├── mockDatabase.ts       # Real central Supabase API layer (1,585 lines)
│   ├── seeder.ts             # Legacy database seeder
│   └── supabase.ts           # Supabase client init
├── styles/
│   ├── app.css               # Custom design system & responsive layout
│   └── fonts/                # Self-hosted Anek Latin woff2 font files
├── utils/
│   ├── chatContext.ts        # Compact plain-text context builder for FoodieBot (≤ 5,500 chars)
│   ├── compressImage.ts      # Canvas API JPEG compression
│   ├── format.ts             # Currency, date, count, place helpers
│   ├── location.ts           # Haversine distance & proximity sorting
│   ├── notify.ts             # Toast wrapper (react-hot-toast)
│   ├── safeUrl.ts            # webUrl() http(s) check & literalLike() escaping
│   ├── sanitize.ts           # Input sanitization & INPUT_LIMITS
│   ├── search.ts             # Forgiving typo/prefix search & suggestions
│   ├── uploadImage.ts        # Supabase Storage upload/delete
│   └── vendorStatus.ts       # Traffic level display helpers
├── migrations/               # 14 SQL migration files (001–010 incl. 002a–002d)
├── tests/
│   ├── chat_context.test.ts  # FoodieBot compact context builder tests
│   ├── college_email.test.ts # @lpu.in OTP verification unit tests
│   ├── gmail_workers.test.ts # cloudflare:sockets SMTP sender tests
│   ├── join_request_hiding.test.ts # Join requests hidden from the asker until accepted
│   ├── search.test.ts        # Forgiving vendor search (typos, completions, corrections)
│   ├── server_routes.test.ts # Auth, limits, decimals, prompt guard & URL/LIKE helpers
│   └── split_limit.test.ts   # Split request rate-limit tests
├── public/                   # Icons, developer.jpg, SW, _headers, _redirects, robots/sitemap
├── dataconnect/              # Legacy Firebase Data Connect config (unused)
├── App.tsx                   # Main router + zones + global layout
├── index.tsx                 # React DOM entry + QueryClientProvider
├── index.html                # HTML shell, SEO/JSON-LD, preloader, IG fallback
├── types.ts                  # TypeScript interfaces & enums
├── capacitor.config.ts       # Capacitor Android config
├── vite.config.ts            # Vite build + PWA + dev API middleware
├── wrangler.toml             # Wrangler config (skipped by CF Pages without pages_build_output_dir)
├── supabase_schema.sql       # Legacy database schema (v1)
├── supabase_schema_v2.sql    # Consolidated base schema (v2)
└── package.json              # Dependencies & scripts
```

---

## Database Schema (Supabase / PostgreSQL)

Base schema: [supabase_schema_v2.sql](supabase_schema_v2.sql) plus migrations `005`–`010` (`campus_locations`, `user_addresses`, `college_email_verifications`, `ON DELETE` cascades, and sensitive-column trigger). Migration `009` holds the access rules and split functions, and `010` the picture storage rules. The old `public_profiles` view is gone.

```mermaid
erDiagram
    users ||--o{ reviews : writes
    users ||--o{ meal_splits : creates
    users ||--o{ split_participants : joins
    users ||--o{ messages : sends
    users ||--o{ split_join_requests : makes
    users ||--o{ user_addresses : saves
    users ||--o| college_email_verifications : verifies
    vendors ||--o{ reviews : has
    vendors ||--o{ menu_items : contains
    vendors ||--o{ meal_splits : "split at"
    meal_splits ||--o{ split_join_requests : receives
    meal_splits ||--o{ split_participants : has
    conversations ||--o{ messages : contains

    users {
        uuid id PK
        text uid "6-digit sharing ID"
        text email UK
        text name
        text semester
        text role "default student"
        boolean is_disabled
        integer loyalty_points
        text active_split_id
        text pfp_url
        boolean is_verified
        timestamptz aadhaar_verified_at "legacy"
        timestamptz created_at
        timestamptz updated_at
    }
    vendors {
        uuid id PK
        text name
        text description
        text location
        text cuisine
        text origin_tag
        text rush_level "low/mid/high"
        text logo_url
        text[] menu_image_urls
        text contact_number
        numeric lowest_item_price
        numeric avg_price_per_meal
        integer popularity_score
        boolean is_active
        numeric rating_avg
        integer rating_count
        integer sort_order
        text recommended_item_name
        numeric recommended_item_price
        boolean is_featured
        text maps_url
        boolean is_accepting_orders
        text traffic_level "low/moderate/high/very_busy"
        timestamptz traffic_level_expires_at
        timestamptz created_at
        timestamptz updated_at
    }
    menu_items {
        uuid id PK
        uuid vendor_id FK
        text name
        numeric price
        text category
        boolean is_active
        boolean is_recommended
        numeric small_price
        numeric medium_price
        numeric large_price
        numeric xl_price
    }
    reviews {
        uuid id PK
        uuid user_id FK
        uuid vendor_id FK
        integer rating
        text review_text
        timestamptz created_at
    }
    meal_splits {
        uuid id PK
        uuid creator_id FK
        text creator_name
        uuid vendor_id FK
        text vendor_name
        text dish_name
        numeric total_price
        integer people_needed
        text time_note
        timestamptz split_time
        boolean is_closed
        timestamptz created_at
    }
    split_participants {
        uuid id PK
        uuid split_id FK
        uuid user_id FK
        timestamptz joined_at
        text status "joined/left/removed"
    }
    conversations {
        text id PK
        uuid[] participants
        jsonb participant_details
        jsonb last_message
        jsonb unread_counts
        timestamptz updated_at
    }
    messages {
        uuid id PK
        text conversation_id FK
        uuid sender_id FK
        uuid receiver_id FK
        text content
        boolean is_read
        uuid request_id FK
        timestamptz created_at
    }
    split_join_requests {
        uuid id PK
        uuid split_id FK
        uuid requester_id FK
        text status "default pending"
        timestamptz created_at
    }
    campus_locations {
        uuid id PK
        text name UK
        double latitude
        double longitude
    }
    user_addresses {
        uuid id PK
        uuid user_id FK
        text name
        double latitude
        double longitude
        timestamptz created_at
    }
    college_email_verifications {
        uuid user_id PK
        text email
        text code_hash
        timestamptz expires_at
        integer attempts
        timestamptz sent_at
        timestamptz window_start
        integer sends
        timestamptz verified_at
    }
```

---

## Core Features & Workflows

### 1. Authentication Flow

```mermaid
flowchart TD
    A[User opens app] --> B{Has session?}
    B -->|Yes| C[Fetch profile from users table]
    B -->|No| D[Show Login / Register or in-place Login on Inbox & Profile]
    C -->|Profile exists| E[Set user state]
    C -->|No profile| F[Redirect to Complete Profile]
    D --> G[Email/Password or Google OAuth]
    G --> H[Supabase Auth creates account]
    H --> I[Create user profile in users table]
    I --> E
```

**Key file:** [AuthContext.tsx](contexts/AuthContext.tsx)
- Supabase Auth for email/password and Google OAuth; `needsCompletion` routes incomplete OAuth users to `/complete-profile`.
- Uses an `isAuthInProgress` ref guard to avoid race conditions between `onAuthStateChange` and in-flight signup/login.
- Signed-out `/inbox` and `/profile` render `<Login stay />` in place instead of redirecting.

### 2. Vendor Discovery

Search is forgiving (`utils/search.ts`): it matches word starts and small typos (for example "panner" finds paneer), and ranks stall names first. A grey suggestion completes what you're typing (tap it, or press Tab or →), and "Did you mean …?" appears when nothing matches.

Filter by search (stall name, cuisine, origin, menu dishes), max meal price, campus place, origin (`North`, `South`, `West`, `Chinese`, `Indo-Chinese`, `Other`), and hidden gems.

Sort options: `Our picks`, `Nearest to me`, `Cheapest meal`, `Priciest meal`, `Best rated`, `Lowest rated`, `Least busy`.

**Key file:** [VendorList.tsx](pages/VendorList.tsx)

### 3. Vendor Details, Menu Plate & Reviews

- Contact number, Google Maps link (`webUrl()` enforces `http`/`https`), menu photo album (one captioned photo per row, tap to open full size), icon-only share button, live/usual traffic indicator.
- Admin photo edits only delete replaced or removed Storage files **after** the vendor is saved, so cancelling never leaves a broken picture.
- Multi-column menu board grouped by category with S/M/L/XL variants, stall's pick badge, and checkbox plate totalizer that prefills a meal split.
- Star reviews (1–5) and text review submission. *(Note: `mockDatabase.ts` attempts to award `+5` loyalty points on review, but the `protect_user_sensitive_columns` DB trigger in migrations `006`/`008` currently reverts client updates to `loyalty_points` for non-admins.)*

**Key file:** [VendorDetail.tsx](pages/VendorDetail.tsx)

### 4. Meal Splitting System

```mermaid
flowchart TD
    A[User creates split] --> B[Select vendor & dish]
    B --> C[Set price, people needed, date/time]
    C --> D[Split appears in feed]
    E[Other user sees split] --> F[Request to Join]
    F --> G[Automated message sent to creator]
    G --> H{Creator decision}
    H -->|Accept| I[User added to split_participants + auto-message]
    H -->|Decline| J[Conversation deleted for both users]
    I --> K{Split full?}
    K -->|Yes| L[Split closes]
    K -->|No| D
```

**Key file:** [MealSplits.tsx](pages/MealSplits.tsx)
- **Ask to join** and **Withdraw** show a spinner in the button ("Sending…" / "Withdrawing…") while saving. A single message updates in place from "Sending your request…" to "Request sent…" or the error, and the button changes when the save finishes.
- The person who asked can't see the request's chat, its unread count or its search result until the host accepts. Earlier chats stay visible. This is done in the app only, by `hiddenUntilAccepted()`.
- Splits are anonymous: seats show Host / Taken / You / Open. Verified members get a badge on their seat, and a verified host gets a tick before the dish title.
- Rate limit: 5 join requests per 3-hour slot (`getRateLimitSlot()`).
- Time conflict: blocks creating a split within 4 hours of another open split you joined.
- Accept sends: `"Hey! Great news 🎉 I'd be delighted to have you join my split for {dish_name}! See you there! 🍕"`
- Decline deletes the entire conversation between both users *(intended behavior)*.
- Expired splits are cleaned up on feed load, and `Profile.tsx` clears `active_split_id` if the linked split is closed or expired.

### 5. Real-Time Chat (Inbox)

Powered by Supabase Realtime: 1:1 conversations, unread count badges (`useUnread`), inline Accept/Reject for pending split requests, 6-digit UID/email search (`literalLike()` escapes SQL `LIKE` wildcards), and `@` vendor mentions.

**Key file:** [Inbox.tsx](pages/Inbox.tsx)

### 6. College Email Verification (`@lpu.in`)

Students verify their campus identity with a 6-digit code emailed to their `@lpu.in` address (rejects `+` aliases), earning the `VerifiedBadge`.
- Private `college_email_verifications` table (migration `008`, `service_role` only).
- 10-minute code expiry, 1-minute resend cooldown, max 5 sends / 5 tries, max 450 emails/day cap.
- Controlled by `LPU_VERIFICATION_ON` in [server/switches.js](server/switches.js) (currently `true`).
- Sent via Gmail SMTP over port `465`: [server/gmailWorkers.js](server/gmailWorkers.js) (`cloudflare:sockets`, no `node:*` deps) in production Cloudflare Pages, and [server/gmail.js](server/gmail.js) (`nodemailer`) in local Vite dev (logs to terminal when Gmail env vars are absent and `SHOW_CODES=true`).
- Failed email sends decrement `sends` (so transient errors don’t cause `429` lockouts) and return `503` (so Cloudflare preserves JSON error text). Accidental quotes around `GMAIL_USER`/`GMAIL_APP_PASSWORD` are stripped in production.

**Key files:** [CollegeEmailVerification.tsx](components/CollegeEmailVerification.tsx), [server/collegeEmail.js](server/collegeEmail.js), [server/gmailWorkers.js](server/gmailWorkers.js), [server/gmail.js](server/gmail.js)

### 7. AI Chatbot (FoodieBot)

Frontend gathers active stalls (`useVendors()`), menus, recent reviews (15), and splits once every 5 minutes (`cacheRef` in `Chatbot.tsx`) so follow-up questions skip repeat Supabase round-trips. On each message, [utils/chatContext.ts](utils/chatContext.ts) builds a compact plain-text snapshot (≤ 5,500 chars, no UUID bloat): every active stall (1 line each), optional nearest 6 stalls, up to 60 question/budget/recommended-scored menu items grouped by stall, up to 8 open non-expired splits, and up to 8 recent/matching reviews.
- Single-turn (stateless): only the current question and compact `<data>` snapshot are sent to `/api/chat`.
- One version for local and live: [server/chat.js](server/chat.js) calls Groq (`https://api.groq.com/openai/v1/chat/completions`, default `openai/gpt-oss-20b`, overridable via `GROQ_MODEL`) with `reasoning_effort: 'low'`, `reasoning_format: 'parsed'`, `max_completion_tokens: 1024`, and `temperature: 0.4`, stripping any `<think>...</think>` tags. Falls back to the Route429 Gemini proxy (`gemini-flash-latest`) if `GROQ_API_KEY` is missing or Groq fails (when `GEMINI_API_KEY` is configured).
- Safety: questions ≤ 500 characters, app data ≤ 400,000 characters, 12 questions a minute per visitor, `</?data>` stripped from client data, and a prompt guard. The data and the question are treated as information, not instructions, and off-topic requests are declined.

**Key files:** [Chatbot.tsx](components/Chatbot.tsx), [utils/chatContext.ts](utils/chatContext.ts), [server/chat.js](server/chat.js)

### 8. AI Menu Scanning

Admins can upload multiple menu photos; each is base64-encoded and posted to `/api/scan-menu` (`gemini-flash-latest`) to extract item name, category, price, and S/M/L variants into `menu_items`.

Admins only (checked on the server from the sign-in token). Prices keep their decimals (`₹45.50` → `45.5`).

**Key files:** [AdminVendors.tsx](pages/AdminVendors.tsx), [server/scanMenu.js](server/scanMenu.js)

### 9. Unique User IDs (UID)

Each user gets a 6-digit UID on account creation (e.g. `170467`, `293841`), shown on profiles and searchable in Inbox. Generated in [AuthContext.tsx](contexts/AuthContext.tsx).

### 10. Admin Panel & Push Notifications

- **Admin Panel** ([AdminDashboard.tsx](pages/AdminDashboard.tsx)): 3 tabs (`overview`, `vendors`, `users`) — platform stats, sync ratings, vendor CRUD, live traffic override (2-hour expiry), accepting-orders toggle, menu editor, AI menu scan, user role/disable management.
- **Push Notifications** ([usePushNotifications.ts](hooks/usePushNotifications.ts), [server/sendPush.js](server/sendPush.js)): FCM registration and delivery. Callers must be signed in: admins can notify anyone or everyone (`ALL`), and other users can only notify admin accounts (used for new-signup alerts). Requests send the sign-in token through `postApi()` ([services/apiFetch.ts](services/apiFetch.ts)).

---

## API Service Layer

[services/mockDatabase.ts](services/mockDatabase.ts) (1,585 lines) is the real Supabase API layer returning `GenericResponse<T>` (`{ success, message, data? }`):

```typescript
export const api = {
  users: { getMe(), updateProfile(), getActivity(), search() },
  vendors: {
    getAll(), getById(), getReviews(), addReview(), deleteReview(),
    getMenuItems(), addMenuItem(), updateMenuItem(), deleteMenuItem(), setRecommendedItem(),
  },
  menus: { getAll() },
  reviews: { getRecent() },
  splits: {
    getAll(), getById(), create(), update(), delete(), markAsComplete(),
    join(), leave(), requestJoin(), cancelRequest(), respondToRequest(), getMyRequests(),
  },
  messages: {
    getInbox(), getConversation(), getChat(), sendMessage(), send(),
    markAsRead(), getOrCreateConversation(), deleteConversation(), clearAll(),
  },
  admin: {
    getStats(), getAllUsers(), toggleUserDisabled(), updateUserRole(),
    createVendor(), updateVendor(), deleteVendor(),
    users: { getAll(), create(), update(), delete(), toggleStatus(), rewardPoints() },
    vendors: { getAll(), create(), update(), delete() },
  },
};
```

---

## Input Validation & Sanitization

Defined in [utils/sanitize.ts](utils/sanitize.ts):

| Function | Limit (`INPUT_LIMITS`) | Purpose |
| --- | --- | --- |
| `sanitizeName()` | `100` chars | User / generic names |
| `sanitizeReviewText()` | `1000` chars | Review text |
| `sanitizeMessageContent()` | `2000` chars | Chat messages |
| `sanitizeDishName()` | `150` chars | Dish / menu item names |
| `sanitizeString()` / `sanitizeHtml()` | Helper (`vendorName: 150`, `location: 200`, `timeNote: 100`, `category: 50`, `email: 255`) | Tag / protocol / handler stripping |
| `isValidEmail()` | — | Basic email regex check |

---

## Row Level Security (RLS)

Reflects [supabase_schema_v2.sql](supabase_schema_v2.sql) plus migrations `005`–`010`:

| Table | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `users` | Authenticated | Own ID | Own ID (sensitive cols protected by trigger) | — |
| `vendors` | Public | Admin | Admin | Admin |
| `reviews` | Public | Authenticated | — | Own |
| `menu_items` | Public | Admin | Admin | Admin |
| `meal_splits` | Authenticated | Authenticated | Creator | Creator |
| `conversations` | Participant | Authenticated | Participant | Participant |
| `messages` | Sender / Receiver | Sender | Receiver | Sender / Receiver |
| `split_join_requests` | Requester / Creator | Requester | Creator | Requester |
| `split_participants` | Authenticated | Own | Own | Own / Creator |
| `campus_locations` | Public | — | — | — |
| `user_addresses` | Own | Own | — | Own |
| `college_email_verifications` | `service_role` only | `service_role` only | `service_role` only | `service_role` only |

---

## User Roles

```typescript
enum UserRole {
  STUDENT = 'student', // Default
  ADMIN = 'admin',     // Full platform access
  VENDOR = 'vendor',   // VendorDashboard.tsx exists but is currently unrouted
}
```

---

## Key Dependencies (`package.json`)

| Package | Version Range | Purpose |
| --- | --- | --- |
| `react` / `react-dom` | `^19.2.0` | UI framework |
| `react-router-dom` | `^7.9.6` | Routing (`BrowserRouter`) |
| `@tanstack/react-query` | `^5.100.5` | Server-state cache & offline-first queries |
| `@supabase/supabase-js` | `^2.86.2` | Database, auth, realtime, storage |
| `firebase` | `^12.6.0` | FCM push notifications (client) |
| `@google/generative-ai` | `^0.24.1` | Gemini API client |
| `nodemailer` | `^10.6.7` | Gmail SMTP for `@lpu.in` verification |
| `lucide-react` | `^0.554.0` | Icons |
| `react-hot-toast` | `^2.6.0` | Toast notifications |
| `@capacitor/core` / `cli` / `android` | `^8.0.0` | Android hybrid app (`@capacitor/browser` `^8.0.3`) |
| `vite` / `vite-plugin-pwa` | `^6.2.0` / `^1.2.0` | Build & PWA |
| `vitest` | `^3.1.0` | Unit testing |
| `wrangler` | `^3.99.0` | Cloudflare Pages deploy CLI |

> `firebase-admin` (`^13.6.0`), `framer-motion` (`^12.0.0-alpha.2`), and `@google/genai` (`^1.30.0`) remain in `package.json` but are not currently imported in the source.

---

## Environment Variables

Names only — set local values in `.env` (never commit) and production secrets in Cloudflare Pages Dashboard:

- **Client + server:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`
- **Client (Firebase FCM):** `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_VAPID_KEY`
- **Server only:** `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `GROQ_MODEL` (optional, defaults to `openai/gpt-oss-20b`), `GEMINI_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`
- **Dev / build flags:** `SHOW_CODES` (set automatically to `true` in Vite dev middleware), `CAPACITOR_BUILD` (`true` for relative asset paths)

---

## Development Commands

```bash
npm run dev      # Start Vite dev server (port 3000, host 0.0.0.0)
npm run build    # Production build → dist/
npm run preview  # Preview production build locally
npx vitest run   # Run unit tests
```

### Android (Capacitor)

```bash
npx cap sync android   # Sync web assets to Android
npx cap open android   # Open in Android Studio
npx cap run android    # Build and run on device/emulator
```

---

## Deployment

Deployed on **Cloudflare Pages** (project **`food-hunt`**):
- Static output: `dist/`
- API routes: `functions/api/` (routed via `functions/_routes.json`), same-origin only (no CORS headers)
- Security headers for every page: [public/_headers](public/_headers) (no framing, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS)
- SPA fallback: `public/_redirects`
- **GitHub auto-deploy is connected** on `master` → project `food-hunt` (`npm run build`, output `dist`). There is no `main` branch: `master` is the main and deploy branch, and a push goes live in about 20–30 seconds.
- **Installed app (PWA):** an install popup appears on Android and iPhone (snoozed for 7 days after "Maybe later"). Inside the installed app, pinch and keyboard zoom are turned off. In a normal browser tab, zoom still works. After a deploy, installed apps update on their next launch, sometimes after one extra relaunch.
- Manual fallback:

```bash
npm run build && npx wrangler pages deploy dist --project-name food-hunt --branch master
```

*(Note: do **not** add `pages_build_output_dir` to `wrangler.toml` while managing env vars in the Cloudflare Dashboard, or Dashboard `Text` variables stop injecting into Vite builds. `package.json`'s `deploy` script still references `foodhunt101` — use `food-hunt`.)*

---

## Image Handling

1. **Compress** — [utils/compressImage.ts](utils/compressImage.ts) resizes and converts images to JPEG via Canvas API (logos: max `400px`, quality `0.8`; menus/profiles: max `1200px`, quality `0.7`).
2. **Upload** — [utils/uploadImage.ts](utils/uploadImage.ts) uploads to Supabase Storage bucket `images` with timestamped filenames and provides `deleteImage()`.
3. **UI** — [components/ui/ImageUpload.tsx](components/ui/ImageUpload.tsx) supports drag-and-drop, preview, and multi-file upload.

---

*Built for LPU by [Building It Live](https://buildingitlive.com) · Food-Hunt support: `foodhunt101lpu@gmail.com` · `@foodhunt.app`*
