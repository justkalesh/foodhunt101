# Food-Hunt — Design Document

> **Find Food. Find Friends.**
> Design system, UI architecture, and visual language for the Food-Hunt campus dining platform.

*Last updated: 2026-12-20*

---

## 1. Design Philosophy

Food-Hunt uses a custom **"sign-painter's enamel"** visual system defined entirely in [styles/app.css](styles/app.css) (replacing the earlier Tailwind CDN / glassmorphism / Framer Motion layout):

- **High-contrast colour bands**: Full-bleed flat zones (`orange`, `yellow`, `blue`, `plain`) anchor each area of the app.
- **Condensed bold display type**: Self-hosted variable `Anek Latin` with tight line height and narrow `font-stretch` (`75%–85%`).
- **Sharp enamel geometry**: Small radii (`4px` / `6px`), `2px`–`3px` solid borders, no drop-shadow glass cards.
- **Mobile-first ergonomics**: Fixed bottom `TabBar` on phones, bottom-sheet `Picker` dropdowns, `dvh` sizing for inbox/gates, `safe-area-inset-*` padding, and `prefers-reduced-motion` support.

---

## 2. Colour System & Tokens

Defined in `:root` and `:root.dark` inside [styles/app.css](styles/app.css):

### Brand Colours
| Token | Value | Usage |
| --- | --- | --- |
| `--orange` | `#f97316` | Home, Vendors, About zones; unread dots; highlights |
| `--blue` | `#16245c` | Profile & Admin zones; primary light ink; menu board; footer |
| `--yellow` | `#ffcf33` | Splits & Features zones; modal headers; FoodieBot button; selected states |
| `--white` | `#fff` | Light base and ink on dark/blue zones |

### Theme Surface Tokens
| Token | Light (`:root`) | Dark (`:root.dark`) |
| --- | --- | --- |
| `--bg` | `#fff` | `#0b1230` |
| `--fg` | `#16245c` | `#fff` |
| `--soft` | `#4b578a` | `#b3bce0` |
| `--line` | `#c9cfe4` | `#34427e` |
| `--panel` | `#eef1fa` | `#16245c` |
| `--field` | `#fff` | `#0b1230` |
| `--bad` | `#b3261e` | `#ff9c92` |
| `--good` | `#17693b` | `#7fdca5` |
| `--r` | `4px` | `4px` |

### Area Zones (`data-zone` in [App.tsx](App.tsx))
| Area | Zone | Band Background | Ink |
| --- | --- | --- | --- |
| `/`, `/vendors`, `/about` | `orange` | `#f97316` | `#16245c` |
| `/splits`, `/features` | `yellow` | `#ffcf33` | `#16245c` |
| `/profile`, `/admin` | `blue` | `#16245c` | `#fff` |
| All other pages (and signed-out `/inbox` & `/profile`) | `plain` | `--bg` | `--fg` |

---

## 3. Typography

- **Font**: Self-hosted `Anek Latin` variable woff2 ([styles/fonts/](styles/fonts/)) covering weights `100–800` and stretch `75%–125%`, fallback `system-ui, sans-serif`.
- **Body**: `500 18px/1.45` (inputs inherit `18px`, preventing iOS auto-zoom on focus).
- **Scale classes** (`styles/app.css`):
  - `.giant` — `clamp(58px, 8.8vw, 148px)` (mobile `<= 760px`: `clamp(46px, 15.5vw, 108px)`), `line-height: .9` (`.hero .giant`: `.92`), `font-stretch: 75%`, `overflow-wrap: break-word`
  - `.big` — `clamp(52px, 7vw, 104px)`, `line-height: .86`, `font-stretch: 75%`
  - `.mid` — `clamp(34px, 3.6vw, 50px)`, `line-height: .95`, `font-stretch: 78%`
  - `.small` — `25px`, `line-height: 1.05`, `font-stretch: 85%`
  - `.keep` — `white-space: nowrap` (resets to `normal` below `300px`) to keep short phrases and `for ₹{budget}?` from splitting awkwardly.
- **Numeric alignment**: `.num` applies `font-variant-numeric: tabular-nums`.

---

## 4. Theme & Motion

- **Theme**: Managed by [ThemeContext.tsx](contexts/ThemeContext.tsx) (`light`, `dark`, `system`), toggling `.dark` on `<html>` and initialized synchronously in [index.html](index.html) before React mounts to avoid flash.
- **Motion**: Pure CSS transitions and keyframes (`.slide` nav/tab/switch underline, `.sk` pulse skeletons, `.spin` loader, `@keyframes drop` / `rise` for `Picker`). Respects `@media (prefers-reduced-motion: reduce)`. (`framer-motion` is no longer used.)
- **Zoom & scrollbars**: `html, body` hide the default root vertical scrollbar (`scrollbar-width: none`, `::-webkit-scrollbar { display: none }`, `-ms-overflow-style: none`) so viewport width stays constant across short/tall pages and modals. In a browser tab, `html` sets `touch-action: manipulation`, which stops double-tap zoom only, so pinch-zoom still works there for accessibility. **In the installed app** (`html.app`, set by an inline script in `index.html`), zoom is locked: the viewport uses `maximum-scale=1, user-scalable=no`, `html.app, html.app body` use `touch-action: pan-x pan-y`, and iOS pinch gestures and Ctrl/⌘ zoom are blocked. See `CONTEXT.md`, decision 11.

---

## 5. Responsive Breakpoints

Breakpoints actually defined in [styles/app.css](styles/app.css):

| Query | Key Layout Shifts |
| --- | --- |
| `max-width: 1000px` | Single-column vendor/profile columns, 3-column fact tiles, 2-column home picks & footer |
| `max-width: 760px` | Bottom `TabBar` visible; mobile `body` bottom padding; 2-column stall grid; single-column splits cards; full-height inbox toggling list vs thread; bottom-sheet `Picker`; `foldbtn` hides secondary filters; `.maker` stacks vertically with `aspect-ratio: 1` |
| `max-width: 420px` | Single-column footer places; keeps `.two` side-by-side (`minmax(0, 1fr) minmax(0, 1fr)`) |
| `max-width: 300px` | Resets `.keep` to `white-space: normal` so ultra-narrow screens don’t overflow |
| `max-width: 359px` / `350px` | Compact studio credit font and 2×2 `.mefacts` grid on profile |

---

## 6. Component Inventory

### Core UI Primitives (`components/ui/`)
| Component | Role |
| --- | --- |
| [Field.tsx](components/ui/Field.tsx) | `Field`, `Area`, and `Choice` accessible labeled inputs |
| [Picker.tsx](components/ui/Picker.tsx) | Custom dropdown (menu on desktop, bottom sheet on mobile) backed by a hidden `<select>` |
| [Modal.tsx](components/ui/Modal.tsx) | Focus-trapped portal dialog (`wide`, `corner`, `bare`, `action`, `locked`) |
| [ConfirmationModal.tsx](components/ui/ConfirmationModal.tsx) | Destructive/confirm dialog wrapper |
| [ImageUpload.tsx](components/ui/ImageUpload.tsx) | Drag-and-drop upload zone with compression, preview, and multi-upload |
| [LoadingSpinner.tsx](components/ui/LoadingSpinner.tsx) | `PageLoading` spinner and `RowSkeletons` |

### Layout & Feature Components (`components/`)
| Component | Scope | Role |
| --- | --- | --- |
| [Navbar.tsx](components/Navbar.tsx) | Global | Top bar (`.bar`) with animated `.slide` underline + mobile bottom `TabBar` |
| [MegaFooter.tsx](components/MegaFooter.tsx) | Home / Inner | Full `MegaFooter` on `/`; `MiniFooter` elsewhere except `/inbox`; includes *"Made by Building It Live"* credit |
| [Band.tsx](components/Band.tsx) | Pages | Coloured top `.zone` header and `Reading` wrapper for prose pages |
| [Gate.tsx](components/Gate.tsx) | Auth | Split poster + form layout for `/login`, `/register`, `/complete-profile`, `/reset-password` |
| [Stall.tsx](components/Stall.tsx) | Home / Vendors | `VendorFace` (wide photo vs painted enamel sign fallback), `Rating`, `busyWord`, `StallCard` |
| [Chatbot.tsx](components/Chatbot.tsx) | Most pages | Floating FoodieBot FAB + corner modal (hidden on `/inbox` and `/complete-profile`, CSS-hidden on admin/auth/mobile vendor) |
| [CollegeEmailVerification.tsx](components/CollegeEmailVerification.tsx) | Profile | `@lpu.in` 6-digit email verification flow (mentions Junk / Quarantined emails) |
| [VerifiedBadge.tsx](components/VerifiedBadge.tsx) | Splits / Profile | Yellow/navy verified LPU student seal SVG |
| [LocationSelector.tsx](components/LocationSelector.tsx) | Vendors / Splits | Campus / saved address / GPS selector |
| [InstallAppPopup.tsx](components/InstallAppPopup.tsx) | Global | Native install prompt or iOS/Android/in-app instructions (7-day `localStorage` snooze) |
| [CookieBanner.tsx](components/CookieBanner.tsx) | Global | Cookie consent banner |
| [OfflineBanner.tsx](components/OfflineBanner.tsx) | Global | Shown when browser reports offline |
| [ScrollToTop.tsx](components/ScrollToTop.tsx) | Global | Scrolls window to top on route change |
| [ConfirmationModal.tsx](components/ConfirmationModal.tsx) | Legacy | Earlier dialog kept alongside `components/ui/ConfirmationModal.tsx` |

---

## 7. App Shell & Routes

### Render Hierarchy
```text
QueryClientProvider
  └── ThemeProvider
        └── AuthProvider
              └── BrowserRouter
                    └── LocationProvider
                          └── ScrollToTop
                          └── AppContent
                                ├── Skip link + OfflineBanner
                                ├── Navbar
                                ├── main#main > Suspense > Routes
                                ├── MegaFooter (/) | MiniFooter (except /inbox)
                                ├── TabBar (mobile)
                                ├── Chatbot (except /inbox, /complete-profile)
                                ├── CookieBanner + InstallAppPopup
                                └── Toaster (react-hot-toast, bottom-center)
```

### Routes (22 paths across 18 routed page files)
| Route | Page | Notes |
| --- | --- | --- |
| `/` | [Home.tsx](pages/Home.tsx) | Eagerly loaded landing page |
| `/login`, `/register` | [Login.tsx](pages/Login.tsx), [Register.tsx](pages/Register.tsx) | Email/password + Google OAuth |
| `/complete-profile`, `/reset-password` | [CompleteProfile.tsx](pages/CompleteProfile.tsx), [ResetPassword.tsx](pages/ResetPassword.tsx) | Post-OAuth setup & password reset |
| `/vendors`, `/vendors/:id` | [VendorList.tsx](pages/VendorList.tsx), [VendorDetail.tsx](pages/VendorDetail.tsx) | Discovery + stall detail/menu/reviews/photos |
| `/splits` | [MealSplits.tsx](pages/MealSplits.tsx) | Meal split feed + create/join/cancel |
| `/inbox` | [Inbox.tsx](pages/Inbox.tsx) | Renders `<Login stay />` in place when signed out |
| `/profile`, `/profile/:userId` | [Profile.tsx](pages/Profile.tsx) | `/profile` renders `<Login stay />` in place when signed out |
| `/admin`, `/admin/vendors`, `/admin/users` | [AdminDashboard.tsx](pages/AdminDashboard.tsx) | Single component switched via `tab` prop |
| `/features`, `/faq`, `/about`, `/team`, `/careers`, `/help`, `/terms`, `/privacy` | Respective files in `pages/` | Info, support, and legal pages |
| `*` | Redirect | Redirects to `/` |

*Unrouted legacy page:* `pages/VendorDashboard.tsx`.

---

## 8. Key Page Notes

- **Home (`Home.tsx`)**: Hero meal heading changes by local browser hour (`breakfast` 5–10, `lunch` 11–15, `a snack` 16–18, `dinner` 19–22, `a late bite` 23–4), with `{meal}` and `for ₹{budget}?` wrapped in `.keep`.
- **Vendors (`VendorList.tsx`)**: Text search (name, cuisine, origin, dishes), max meal price filter, campus place chips, origin filters, hidden gems toggle, collapsible secondary filters on mobile, sort options (`Our picks`, `Nearest to me`, `Cheapest meal`, `Priciest meal`, `Best rated`, `Lowest rated`, `Least busy`). The search forgives typos (`utils/search.ts`): word starts and small typos match, and results are ranked with names first. A grey `.suggest` completion appears inside the box (tap it, or press Tab or →), and "Did you mean …?" shows when nothing matches. *Don't reuse `.ghost`: it is the Picker's hidden native `<select>`.*
- **Vendor detail (`VendorDetail.tsx`)**: Wide signboard face (or `.paint` fallback), action chips (`Phone`, `Maps`, `Photos (N)`, and an icon-only 48×48 Share chip, `.chips .only`; on phones the chips use a 6px gap and 10px side padding), fact tiles, Menu/Reviews animated `.switch`, multi-column navy menu board with checkbox plate builder and sticky yellow split bar, review star selector modal, and a menu photo modal (`.album`: a flex column of full-width captioned photos, each opening full size, with broken ones hidden).
- **Splits (`MealSplits.tsx`)**: Split cards with `.seats` visual blocks, `Start a split` modal with `.two` aligned grid (`align-items: end; minmax(0, 1fr)`) and fixed `date`/`time` inputs (`-webkit-appearance: none; height: 50px; min-width: 0; max-width: 100%`). Verified hosts get a tick before the dish title, and every verified member gets a corner "sticker" badge on their seat. While **Ask to join** or **Withdraw** saves, the button shows a spinner (`.btnspin`, "Sending…" / "Withdrawing…") and one toast updates in place from "Sending your request…" to the result. The toast's loading spinner is yellow on navy, set in `App.tsx`'s Toaster `loading.iconTheme`. Date and Time stack below 360px.
- **Profile & Inbox (`Profile.tsx`, `Inbox.tsx`)**: `VerifiedBadge` sits in a `.named` flex wrapper, scales with the text (`.vbadge`), and stays outside the truncated `.cut` name. Split seats show it as a corner sticker.
- **Vendor search**: grey completion inside the search box (`.suggest`), tapped or accepted with Tab or →.
- **Menu photos**: `.album`, a flex column of full-width photos with captions, each opening full size.
- **About (`AboutUs.tsx`)**: Orange hero, 3 stat `.sign` tiles, navy `.maker` section with founder photo (`public/developer.jpg`, now `400x400`), Building It Live link + email, and 4 contact links (`LinkedIn`, `GitHub`, `@kalash.who`, `justkalesh@gmail.com`). *Visual review note:* `.maker img` in `styles/app.css` still has `aspect-ratio: 4/5` (desktop; `1` on mobile) and `filter: brightness(1.5) contrast(1.05)` from the previous portrait.

---

## 9. Input Limits & Sanitization ([utils/sanitize.ts](utils/sanitize.ts))

| Field Key (`INPUT_LIMITS`) | Max Length |
| --- | --- |
| `name` | 100 |
| `email` | 255 |
| `reviewText` | 1000 |
| `messageContent` | 2000 |
| `dishName` | 150 |
| `vendorName` | 150 |
| `location` | 200 |
| `timeNote` | 100 |
| `category` | 50 |

---

## 10. Image Pipeline, PWA & SEO

- **Images**: `ImageUpload.tsx` → `compressImage.ts` (Canvas API JPEG) → `uploadImage.ts` (Supabase Storage bucket `images`; logos max `400px` q`0.8`, menus/profiles max `1200px` q`0.7`).
- **PWA**: `vite-plugin-pwa` (`registerType: 'autoUpdate'`, `skipWaiting`, `clientsClaim`, precaches `js,css,html,woff2`, imports Firebase Messaging compat v9 scripts). Standalone manifest (`#f97316`), `InstallAppPopup` snoozed 7 days in `localStorage`.
- **SEO**: Meta tags, Open Graph, Twitter Card, `WebSite` + `Organization` JSON-LD in [index.html](index.html) (`sameAs` uses `@foodhunt.app`, `contactPoint` `foodhunt101lpu@gmail.com`), dynamic per-route tags via [usePageMeta.ts](hooks/usePageMeta.ts), `VendorDetail` injects `Restaurant` JSON-LD, SPA fallback via `public/_redirects`.

---

## 11. Security & RLS Summary

From [supabase_schema_v2.sql](supabase_schema_v2.sql) + migrations `005`–`008`:

| Table | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `users` | Authenticated | Own ID | Own ID (sensitive cols reverted by trigger) | — |
| `vendors` | Public | Admin | Admin | Admin |
| `reviews` | Public | Authenticated | — | Own |
| `menu_items` | Public | Admin | Admin | Admin |
| `meal_splits` | Authenticated | Authenticated | Creator | Creator |
| `conversations` | Participant | Authenticated | Participant | Participant |
| `messages` | Sender / Receiver | Sender | Receiver | Sender / Receiver |
| `split_join_requests` | Requester / Creator | Requester | Creator | Requester |
| `split_participants` | Authenticated | Own | Own | Own / Creator |
| `campus_locations` (`005`) | Public | — | — | — |
| `user_addresses` (`005`) | Own | Own | — | Own |
| `college_email_verifications` (`008`) | `service_role` only | `service_role` only | `service_role` only | `service_role` only |

*See [CONTEXT.md](CONTEXT.md) for queued security hardening (Batch 3: headers, API auth/rate limits, injection audit, CORS, JWT checks).*
