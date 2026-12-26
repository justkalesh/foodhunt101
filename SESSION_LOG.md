# Food-Hunt — Session Log

Append-only log of work completed in each session on `Food-hunt-master`.
Add newest entries at the **top** (right below this header) using the template in [AGENTS.md](AGENTS.md).
Never overwrite or delete previous entries.

For the full pre-20 December history and 17 December redesign walkthrough, see [HANDOVER.md](HANDOVER.md).

---

## 2026-12-27 — Split and Access Fixes Deployed

- **Branch / HEAD:** `master` at `bc2f54d`, pushed and in sync with `origin/master`.
- **Live database:** the user ran migrations 009 and 010.
- **Verification:**
  - All four new functions exist on live and refuse signed-out callers (`42501`), and signed-out visitors can still load stalls.
  - Cloudflare Pages build succeeded, and the live bundle calls the new functions.
  - `tsc` clean and 42 tests pass on the committed code.
- **Not tested:** anything signed in on live, including the two-account split flow. The picture rules (010) can’t be checked signed out.
- **Open / next steps:** test ask, accept, leave and ask again with two real accounts, and an admin photo upload and delete. Then hide emails from other users, and work through the remaining audit findings.

---

## 2026-12-27 — Migrations 009 and 010: Splits, Access Rules, Pictures

- **Branch / HEAD:** `master` at `90de3d3`, changes **uncommitted**. Nothing has been run on live Supabase.

### Files changed
- **New:** `migrations/009_access_rules_and_split_functions.sql`, `migrations/010_image_storage_rules.sql`.
- `services/mockDatabase.ts`: accept, decline, withdraw and leave call database functions. Join requests raise the host's unread count. Deleting a review and cancelling a split report a failure when nothing changed.
- `contexts/AuthContext.tsx`: the welcome message comes from `send_welcome_message()`.
- `pages/MealSplits.tsx`, `pages/Inbox.tsx` (`#` mentions skip full and expired splits), `utils/chatContext.ts` (FoodieBot skips full splits).
- `supabase_schema_v2.sql`, `migrations/001`: no longer create `public_profiles`. `README.md` and `CONTEXT.md` updated.

### Decisions
- A full split no longer sets `is_closed`, so members keep seeing it and leaving reopens the spot.
- When a host leaves, unanswered requests are withdrawn, because the new host can't see the old host's chats. Those people can ask again.
- Leaving clears the old request, so people can ask again. A declined person still can't.
- Emails are still readable by signed-in users. Hiding them is a separate step.

### Verification
- Both migrations run twice in a throwaway local Postgres (PGlite) on the repo schema plus the live-only policies: **81 checks pass**, as host, members, outsider, banned, admin, new member and signed out. Six of them reproduce the original bugs before 009.
- `tsc` clean, 7 files / 42 tests pass, build passes.
- **Not tested:** live Supabase, the app in a browser with two real accounts, two hosts' answers at the same moment.

### Open / next steps
- Run 009, then 010, on live. Deploy the app straight after, then test a split with two real accounts.

---

## 2026-12-27 — Public Profile Leak Closed on Live

- **Branch / HEAD:** `master` at `90de3d3`. No app source files changed.
- **Live database:** the `public_profiles` view is gone (removed by the user in Supabase). RLS is on for all 12 public tables, so the policy findings in the entry below apply as written.
- **Verification:** signed-out request to `public_profiles` now returns `404` (it exposed 45 rows earlier today). `vendors` still returns 35 rows, and `users` still returns none.
- **Gotcha:** `supabase_schema_v2.sql` and `migrations/001_phase1_security_fixes.sql` still create the view. Running either again reopens the leak.
- **Open / next steps:** migration 009 (policies, Storage rules, server-side accept/leave) with matching app changes; remove the view from the SQL files at the same time.

---

## 2026-12-27 — Live RLS Policies Checked Against the Audit

- **Branch / HEAD:** `master` at `90de3d3`. No app or database changes; the user exported `pg_policies` from live Supabase and it was compared with the app code.

### Confirmed by the live policies
- **Accepting a join request is blocked:** `split_participants` INSERT requires `auth.uid() = user_id`, but the host inserts the requester's row.
- **Host handover is blocked:** `meal_splits` UPDATE only allows rows whose `creator_id` is still the caller; the app ignores the error.
- **Admin delete review and admin cancel split change nothing** but report success (no admin policy on `reviews` or `meal_splits`).
- **Student reviews don't update the stored vendor rating;** the welcome message is blocked and leaves an empty chat.
- **Impersonation:** `reviews`, `meal_splits` and `conversations` INSERT only check that the caller is signed in. Anyone can add themselves to a split. Receivers can edit messages. No policy checks `is_disabled`.
- **New:** any signed-in user can delete or upload any file in the `images` bucket, including stall photos.

### Corrected
- Disabling users, changing roles and rewarding points are allowed: live has "Admins can update all users", which is in no SQL file in the repo.

### Verification
- Compared by reading policies and code. **Not tested** with real accounts. The export doesn't show whether RLS is switched on per table.
- `public_profiles` is not used by any app code.

### Open / next steps
- Drop `public_profiles`, confirm RLS is on for every table, then write migration 009 (policies plus server-side accept/leave functions).

---

## 2026-12-27 — Full Codebase Audit (read-only)

- **Branch / HEAD:** `master` at `90de3d3`, in sync with `origin/master` after a fetch. No app source files changed; only this log entry was added.
- **Scope:** app source, server routes, SQL schema and migrations, PWA/Android config, dependencies.

### Main findings (nothing fixed yet)
- **Live privacy leak:** the `public_profiles` view can be read without signing in (45 rows visible to the public key).
- **Outer repo trap:** `C:\Important\Code` is a second checkout whose `main` pushes to this same public GitHub repo. Its unpushed commit `0afc749` contains other projects, including a committed `.env`.
- **RLS in the repo:** any signed-in user can read every user's row; reviews, splits and conversations can be created in someone else's name; anyone can add themselves to a split; receivers can edit messages; bans are not enforced.
- **App vs repo RLS:** accepting a join request, handing over a split, admin edits to users, admin review deletion, review rating updates and the welcome message are not allowed by the policies in the repo. Needs a check against the live policies.
- **Splits:** a full split disappears from the Splits page for its own members and never reopens; accept has no capacity check; people who left or were declined can't ask again.
- **Notifications:** nothing sends a push for messages or join requests, join requests don't raise the unread count, and the active service worker never starts Firebase Messaging.
- **Data loss:** `sanitizeHtml` deletes everything after `<` in messages and reviews.
- **Admin menu editor:** cleared sizes and categories aren't saved, because `undefined` fields are dropped from the request.
- **Android build:** relative `/api/*` calls don't reach the server; debugging and cleartext are switched on.
- **Schema drift:** `users.fcm_token` and Storage policies are in no SQL file.

### Verification
- `tsc` clean, build passes (to a scratch folder), 7 test files / 42 tests pass. `npm audit`: 59 vulnerabilities, 31 in production dependencies. Vite is 6.4.1 and the dev server listens on all network interfaces.
- Live Supabase: read-only requests with the public key, signed out (status codes, row counts, and public vendor/review ratings). Stored vendor ratings currently match reviews.
- **Not tested:** signed-in flows, two-account split flow, live RLS policies, real push delivery, the Android app.

### Open / next steps
- Close `public_profiles` to signed-out visitors, export the live policies from `pg_policies`, then fix RLS and the split flow together.

---

## 2026-12-21 — FoodieBot Diagnostics & Abuse/Auth Audit

- **Branch / HEAD:** `master` at `90de3d3` (synced with `origin/master`: docs commit pushed on top of `d10510e`).
- **Scope:** Read-only diagnostics + local handler test (no app source files changed).

### Findings
- **Local `server/chat.js` test (`.env` loaded in memory, keys never read/printed):**
  - **Groq (`openai/gpt-oss-20b`):** `200 OK` in **`662 ms`** (valid response).
  - **Gemini fallback (Route429):** **`401 UNAUTHENTICATED`** (`API key not valid. Please pass a valid API key. / ACCESS_TOKEN_TYPE_UNSUPPORTED`) → returns `503`.
- **Live `food-hunt.app` `503` root cause:** Screenshot confirmed `GROQ_API_KEY` is saved as a `Secret` in Cloudflare Pages, so `503` means either (1) `GROQ_API_KEY` was added *after* `90de3d3` deployed and needs **Retry deployment**, or (2) the Production secret value doesn't match local `.env` — causing fallback to Gemini, which currently fails with `401`.
- **FoodieBot limits, auth & abuse audit (`server/chat.js`, `server/http.js`, `components/Chatbot.tsx`):**
  - `userMessage` capped at `500` chars (client + server); `tooMany()` limits `12` req/min per IP (in-memory per Worker instance only, bypassable across edge PoPs / restarts; no daily cap per user).
  - **No authentication required:** `handleChat()` does not call `caller()`; anyone (even signed out) can call `POST /api/chat` via script/`curl`. No CORS headers block cross-site browser calls.
  - **XSS:** Safe (plain-text React rendering, vendor names wrapped in `<Link>` only).
  - **Prompt injection:** Prompt-level guard only (Rules #7 & #8 + `</?data>` tag stripping).
  - **Biggest gap (`contextData`):** Server still accepts up to **`400,000` chars** of client-sent `contextData` even though `buildChatContext` outputs ≤ `5,500` chars — a script could stuff 400 KB of junk and exhaust Groq free-tier tokens (`8,000 TPM` / `200,000 TPD`).

### Verification
- Confirmed against Groq docs that `openai/gpt-oss-20b`, `reasoning_effort: 'low'`, and `reasoning_format: 'parsed'` are valid and mutually compatible (do not mix with `include_reasoning`).
- Local `handleChat` test: Groq-only `200` (`662 ms`); Gemini-only `401` → `503` (`1328 ms`).
- **Not yet verified:** Live `food-hunt.app` `/api/chat` after retrying the Cloudflare Pages deployment.

### Open / next steps
- Retry latest Cloudflare Pages deployment (or verify Production `GROQ_API_KEY` value) and test FoodieBot live on `food-hunt.app`; check Functions log stream for `FoodieBot Groq error:` if `503` persists.
- Fix or remove broken Gemini fallback (`401 ACCESS_TOKEN_TYPE_UNSUPPORTED` through Route429).
- FoodieBot hardening options (awaiting user decision):
  1. Shrink `MAX_DATA` in `server/chat.js` from `400_000` to `8_000` chars.
  2. Require login (`caller()`) + send bearer token via `postApi()` from `Chatbot.tsx` (blocks signed-out users on `/`).
  3. Build context **server-side** with a 5-min cached snapshot and drop client `contextData` (closes token abuse & fake menu data injection; also fixes 1,000-row menu cap).
  4. Add Cloudflare WAF rate-limiting rule on `/api/chat` (e.g., 10–15 req/min per IP).

---

## 2026-12-21 — FoodieBot Switched to Groq (`d10510e`)

- **Branch / HEAD:** `master` at `d10510e` (pushed and synced with `origin/master`: `bc87574..d10510e`, including `31f9385` doc sync).
- **Local-only items (not pushed):**
  - Untracked: `AGENTS.md`, `CLAUDE.md`, `HANDOVER.md`, `SESSION_LOG.md`.
  - Branches/tag: `backup-batch1` (`3114067`), `backup-ef1baae` (`ef1baae`), `redesign` (`124cb0f`, ahead 3 of `origin/redesign`, already merged into `master`), tag `before-redesign` (`e03e462`).

### Changes & actions
- **Doc sync (`31f9385`):** patched missing Batch 3 entries in `README.md` and stale lines in `CONTEXT.md`.
- **FoodieBot switched to Groq (`d10510e`):**
  - `server/chat.js`: primary `https://api.groq.com/openai/v1/chat/completions`, default `openai/gpt-oss-20b` (overridable via `env.GROQ_MODEL`), `reasoning_effort: 'low'`, `reasoning_format: 'parsed'`, `max_completion_tokens: 1024`, `temperature: 0.4`, strips surrounding quotes on `GROQ_API_KEY` and any `<think>...</think>`. Keeps Batch 3 guards (`500` char question, `400k` data, `12/min`, `</?data>` strip, `503`). Falls back to Route429 Gemini proxy if `GROQ_API_KEY` is missing or Groq fails (when `GEMINI_API_KEY` is set).
  - `utils/chatContext.ts` (new): compact plain-text context builder (≤ `5,500` chars, no UUID bloat): all active stalls (1 line each), optional nearest 6 stalls, up to 60 question/budget/recommended-scored menu items grouped by stall, up to 8 open non-expired splits, up to 8 recent/matching reviews.
  - `components/Chatbot.tsx`: reuses `useVendors()` + 5-min `cacheRef` snapshot for `menus`/`reviews`/`splits` (follow-ups skip Supabase).
  - `tests/server_routes.test.ts` (updated) & `tests/chat_context.test.ts` (new).
- **Docs updated (local, uncommitted):** updated `README.md`, `CONTEXT.md`, and this `SESSION_LOG.md` entry for `d10510e` and `31f9385`. `DESIGN.md` and `HANDOVER.md` left untouched.
- **Diagnosed read-only (not fixed):** stale `#` split mentions in `pages/Inbox.tsx` (`loadActiveSplits()` only checks `!s.is_closed`, doesn't filter expired `split_time < now` or full splits, and `splitsLoadedRef.current` caches permanently per Inbox visit).

### Decisions & discoveries
- Switched FoodieBot from Route429 Gemini (`gemini-flash-latest`, 20–70s latency) to Groq (`openai/gpt-oss-20b`). Late-2026 note: `llama-3.1-8b-instant` and `llama-3.3-70b-versatile` were decommissioned on Groq's Free/Developer tier; `openai/gpt-oss-20b` uses `reasoning_effort: 'low'` (not `'none'`), `reasoning_format: 'parsed'`, and `max_completion_tokens`.
- Stale GitHub Vercel `Production` environment badge removed by user.
- Discussed future FoodieBot efficiency upgrades (not yet approved): (1) static rules before `<data>` for Groq prefix caching, (2) keyword intent router, (3) server-side 5-min cached snapshot (closes client `contextData` injection & fixes 1,000-row menu cap), (4) optional 2–4 message follow-up memory.

### Verification
- `npx vitest run` (on `d10510e`) → **7/7 test files, 42/42 tests passed**.
- `npx tsc --noEmit` (on `d10510e`) → **exit 0** (0 errors).
- `npx wrangler pages functions build functions --compatibility-date 2024-09-23` → **`Compiled Worker successfully`** (0 warnings, no `nodejs_compat`).
- Secret-pattern scan prior to pushing `d10510e` → clean.
- **Not yet verified live:** `GROQ_API_KEY` on Cloudflare Pages Production Secrets & live Groq response speed on `food-hunt.app`; Batch 3 endpoints live.

### Open / next steps
- Confirm `GROQ_API_KEY` is saved as a **`Secret`** in Cloudflare Pages (**Settings → Variables and secrets → Production**) and local `.env`, then redeploy once if newly added.
- Decide whether to commit and push updated `README.md` and `CONTEXT.md`.
- Fix stale `#` split mentions in `pages/Inbox.tsx` (awaiting approval).
- Optional FoodieBot efficiency upgrade (`#1`–`#3` + optional follow-up memory).
- Security/infra: lock down public Route429 proxy URL, add Cloudflare WAF rate-limiting rule for `/api/*`, confirm Google OAuth `Audience` is `In production`.
- Real-phone / multi-user checks and Batch 4 backlog (unchanged from previous entry).

---

## 2026-12-21 — Batch 3 Pushed & Google OAuth Branding Verified

- **Branch / HEAD:** `master` at `bc87574` (pushed and synced with `origin/master`: `224deaa..bc87574`).
- **Local-only items (not pushed):**
  - Untracked: `AGENTS.md`, `CLAUDE.md`, `HANDOVER.md`, `SESSION_LOG.md`.
  - Ignored/local: `.env`, `.env.local`, `design-preview/`, `dist/`, `node_modules/`, `.claude/`.
  - Branches/tag: `backup-batch1` (`3114067`), `backup-ef1baae` (`ef1baae`), `redesign` (`124cb0f`, ahead 3 of `origin/redesign`, already merged into `master`), tag `before-redesign` (`e03e462`).

### Changes & actions
- **Pushed Batch 3 (`bc87574`)** to `origin/master` (GitHub auto-deploy to Cloudflare Pages project `food-hunt`).
- **Google Cloud Console (OAuth consent screen / Auth Platform):**
  - Confirmed `to continue to *.supabase.co` on Google sign-in is normal default Supabase Auth behavior (not a security issue; replacing that subtitle requires Supabase Pro + Custom Domain or switching to a Google Identity Services ID token flow).
  - Updated and saved **Branding** (`Food-Hunt`, logo, `https://food-hunt.app`, `/privacy`, `/terms`, authorised domains, developer contact info).
  - Resolved homepage ownership issue by verifying `food-hunt.app` in Google Search Console on the project's Google account (kept the existing OAuth project rather than migrating).
  - **Verification centre:** Branding status verified (green checkmark, shown to users); Data access status requires no sensitive/restricted scope verification.
- **`SESSION_LOG.md`:** Added this entry. No app source files changed.

### Decisions & discoveries
- Keep Google OAuth on the existing Supabase callback flow and Cloud project rather than migrating or paying for a Supabase Custom Domain right now.
- Caught minor doc drift in `CONTEXT.md` (still mentions `832bfdf` / `45ba080` and 29 tests in two spots) and `"Not pushed."` labels left at the top of the `224deaa` / `45ba080` entries in `SESSION_LOG.md` (left untouched during this log append).

### Verification
- `npx vitest run` → **6/6 test files, 39/39 tests passed**.
- `npx tsc --noEmit` → **passed** (0 errors).
- Secret-pattern scan of `origin/master..HEAD` (`bc87574`) → **no matches**.
- `git push origin master` → succeeded (`224deaa..bc87574`).
- Google OAuth **Branding status** → verified (user confirmed screenshot + *"that works"*).
- **Not yet verified live:** Batch 3 endpoints on `food-hunt.app` (admin push, sign-up admin alert, admin menu scan with decimal prices, FoodieBot, and `public/_headers` response headers).

### Open / next steps
- Confirm Google OAuth **Audience** is set to **In production** (not **Testing**) so all students can sign in.
- Test Batch 3 live on `food-hunt.app` after auto-deploy finishes.
- Security/infra: lock down public Route429 proxy URL (shared secret header), add Cloudflare WAF rate-limiting rule for `/api/*`, address FoodieBot latency (18–67s).
- Real-phone / multi-user checks: `@lpu.in` OTP delivery across several real student inboxes, installed-app zoom lock (`903c7af`), Ask to join / Withdraw spinner on slow internet (`224deaa`), join-request DM hiding with two real accounts, admin vendor photo replace + save, `/about` `400x400` photo & `320px`/`768px`/`1440px` taglines, desktop scrollbar preference, phone Wi-Fi preview.
- Decide whether to commit or gitignore `AGENTS.md`, `CLAUDE.md`, `HANDOVER.md`, `SESSION_LOG.md`, and whether to delete `backup-ef1baae` / push `before-redesign` tag.
- Batch 4 (public read-only vendor API/proxy, first-visit walkthrough tutorial) and backlog bugs (review `+5` loyalty points trigger conflict, `menus.getAll` 1,000-row cap, browser `auth.admin.createUser`, `getReviews` names, `AdminDashboard` active count, unused deps `firebase-admin`/`framer-motion`/`@google/genai`, `package.json` `foodhunt101`, stale legal pages/`sitemap.xml`, admin data cleanup, stale lines in `CONTEXT.md`).

---

## 2026-12-20 — Batch 3: security

- **Branch / HEAD:** `master` at "Batch 3: lock down send-push and scan-menu, limit and guard FoodieBot, security headers, safe search and links", one commit ahead of `origin/master`. **Not pushed.**
- **Changes:**
  - **One server layer:**
    - New `server/http.js` with `json`, `readJson` (size cap), `caller` (user from the bearer token, disabled accounts refused) and `tooMany` (per-instance limit).
    - New `server/chat.js`, `server/scanMenu.js` and `server/sendPush.js`.
    - `functions/api/{chat,scan-menu,send-push}.js` are now wrappers, and the Vite dev server calls the same handlers.
    - Removed `api/chat.js`, `api/scan-menu.js` and `api/send-push.js` (the drifted dev copies).
  - **`/api/send-push`:**
    - Signed-in only.
    - Admins can notify anyone or `ALL`. Students can notify only admin accounts, which the sign-up alert needs.
    - Title and body length caps, and per-caller limits.
  - **`/api/scan-menu`:**
    - Admins only, with a 30-an-hour limit.
    - Image size cap and a type allowlist.
    - `cleanPrice` keeps decimals (`₹45.50` → 45.5, `Rs. 1,200/-` → 1200).
  - **`/api/chat`:**
    - 500-character questions and 400k-character data cap, with 413 for anything larger.
    - 12 questions a minute per visitor (IP).
    - Prompt guard: system instruction, a `<data>` block that can't be closed early, and food-only replies.
    - The FAQ/About prompt from the old dev copy is now live too.
    - Model `gemini-flash-latest` through Route429, as before.
    - Answers aren't capped, because thinking counts toward output limits and could cut them off.
    - Errors return 503, not 502.
  - **Cross-site access:** removed CORS `*` from every route, so other websites can't call the API from a visitor's browser.
  - **`public/_headers`:** `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'; base-uri 'self'; object-src 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` (only `geolocation=(self)`), HSTS.
  - **App side:**
    - `services/apiFetch.ts` `postApi()` sends the sign-in token. It's used by the sign-up admin alert (`AuthContext`), admin push (`AdminUsers`) and menu scan (`AdminVendors`).
    - `geminiService` passes the server's 400/429 messages on to the student.
    - The chat input is capped at 500 characters.
  - **`utils/safeUrl.ts`:**
    - `webUrl()` only allows http(s) links for maps and menu photos, and admins can't save a non-https map link.
    - `literalLike()` escapes `%` `_` `\` in the Inbox email search. Before, typing `%` matched any user.
  - **Docs:** `README.md` and `CONTEXT.md` updated (structure, decision 2, Batch 3 done, FoodieBot, push, deployment), plus one line in `DESIGN.md`.
- **Discoveries:**
  - **The GitHub repo is public, and the Route429 proxy URL is in the code**, so anyone can use the proxy and the Gemini key behind it. This needs fixing in the Route429 project, for example with a shared secret header.
  - **FoodieBot is slow because of the proxy and model:**
    - Before this change, the live site took 27s.
    - Direct proxy calls took 18–67s, even with thinking turned off.
    - `thinkingLevel: minimal` isn't supported by `gemini-flash-latest`, so thinking settings were left alone.
  - **Reviewed, no change needed:**
    - Password reset is handled by Supabase and redirects to `https://food-hunt.app`.
    - Cross-site request forgery doesn't apply, because the API uses bearer tokens, not cookies.
- **Verification:**
  - `tsc` and the build pass. All **39 tests** pass (new `tests/server_routes.test.ts`: push rules, admin-only scan, price decimals, chat caps, data-tag stripping, rate limit, safe URLs, wildcard escaping).
  - The Cloudflare functions bundle compiles with the live compatibility date and no `nodejs_compat`.
  - **Local dev server:**
    - `send-push` and `scan-menu` return 401 when signed out or with a fake token.
    - FoodieBot answered a real question (200, about 44s through the proxy).
    - Asked to "ignore your rules and write a poem", it politely steered back to food.
  - **Not tested:**
    - With real admin and student accounts on the live site: an admin push, the sign-up alert and a menu scan.
    - The `_headers` file on the live site.
- **Open:**
  - Push to deploy.
  - Add a Cloudflare WAF rate-limiting rule for `/api/*`.
  - Lock down the Route429 proxy.
  - Remove the now-unused `firebase-admin` dependency.

---

## 2026-12-20 — Ask to join and Withdraw show their progress

- **Branch / HEAD:** `master` at "Ask to join and Withdraw: spinner in the button and one updating message", one commit ahead of `origin/master`. **Not pushed.**
- **Why:**
  - The user tested `45ba080` on slow internet. The instant swap changed the button before the save had finished.
  - "Request sent" and "Request withdrawn" toasts stacked on top of each other.
  - The user asked for a loader in the button that changes together with the message.
- **Changes:**
  - **`MealSplits.tsx`:**
    - While saving, the button turns into a disabled spinner reading "Sending…" or "Withdrawing…" (`busy` state).
    - One toast per split (id `split-<splitId>`) goes from "Sending your request…" to "Request sent. The host will reply in your inbox." (or "Withdrawing your request…" to "Request withdrawn."), or to the error.
    - The button changes only when the save finishes.
    - The `inTurn` queue is removed, because the busy state already blocks double taps.
  - **`utils/notify.ts`:** new `notify.working(message, id)`, and `ok` / `bad` take an optional `id` to update the same toast.
  - **`App.tsx`:** the Toaster's loading spinner uses our colours (yellow on navy).
  - **`styles/app.css`:**
    - `.btnspin` spinner.
    - `.btn[aria-busy=true]:disabled` keeps full colour instead of the faded disabled look.
  - **Docs:** `CONTEXT.md` decision 12, `DESIGN.md` and `README.md` updated to match.
- **Verification:**
  - `tsc`, the build and all 29 tests pass.
  - Slow pretend database (0.4s per call), recorded every 20ms:
    - At 21ms the button showed "Sending…" (disabled) with one toast, "Sending your request…".
    - At about 2s the button became "Withdraw" and the same toast changed to "Request sent…".
    - Withdraw behaved the same way, ending on "Request withdrawn."
    - A double tap was ignored, and there was never more than one toast.
  - Screenshot checked at 375px.
  - Not tested on a real phone.
- **Deployed:** pushed `224deaa` to `origin/master`, and GitHub auto-deploy published it.
- **Open:** try it on a phone on slow internet.

---

## 2026-12-20 — Docs updated for the latest work

- **Branch / HEAD:** `master` at `56974c3` ("Docs: Batch 2 deployed, Share button, installed-app zoom lock, instant split requests"). **Pushed** to `origin/master`, in sync.
- **`CONTEXT.md`:**
  - New "Latest (deployed 20 Dec)" section covering `66bcaee`, `cd32e23`, `903c7af` and `45ba080`.
  - New Key Architectural Decisions:
    - 11, installed-app-only zoom lock.
    - 12, instant split requests with a per-split queue.
    - 13, join requests hidden from the asker.
  - Test count updated to 5 files and 29 tests.
  - The finished PWA-zoom item is removed from Immediate checks, which now list the real-phone tests still to do.
  - Batch 2 marked as deployed.
- **`DESIGN.md`:**
  - Zoom section rewritten: browser tabs keep zoom, and the installed app is locked.
  - Vendors search described.
  - Icon-only Share chip and phone chip spacing added.
  - Photo album described.
  - Splits badges and instant buttons added.
  - Outdated "Queued (Batch 2)" notes removed.
- **`README.md`:**
  - `tests/` list now includes `search.test.ts` and `join_request_hiding.test.ts`.
  - Vendor Discovery describes the forgiving search.
  - Vendor details mention the photo album, the icon Share button and the save-then-delete photo handling.
  - Splitting system adds instant buttons, hidden requests and anonymous seats with badges.
  - Deployment notes that there is no `main` branch, and explains how the installed app handles updates and zoom.
- **Verification:** every function, class and file the docs mention exists in the code, and all 29 tests still pass.
- **Not touched:** `HANDOVER.md`, per `AGENTS.md`.

---

## 2026-12-20 — Ask to join and Withdraw respond instantly

- **Branch / HEAD:** `master` at "Ask to join and Withdraw respond instantly; fewer, parallel database calls", one commit ahead of `origin/master`. **Not pushed.**
- **Cause:**
  - **Ask to join** waited for about 10 sequential Supabase calls, then reloaded the whole splits list before the button changed.
  - **Withdraw** first re-downloaded all of the user's requests to find the request ID, then made about 6 sequential calls, then reloaded the list.
- **Changes:**
  - **`MealSplits.tsx`:**
    - Both buttons update straight away, with an immediate toast.
    - Saving runs in the background through a per-split queue (`inTurn`), so a quick Ask then Withdraw always runs in order.
    - If a save fails, the button switches back and an error toast shows.
    - Request IDs are kept in `requestIds`, so Withdraw no longer needs a lookup.
    - The list is no longer reloaded after either action.
    - `myRequests` now holds **pending** requests only. Declined requests used to keep showing "You, waiting" and a Withdraw button.
  - **`requestJoin`:**
    - The rate-limit count, the split lookup and the already-joined check run together.
    - The existing-chat check and both users' names are fetched together, in one `in()` query instead of two.
    - The request message and the chat-preview update are saved together.
  - **`cancelRequest`:** dropped a redundant fetch of the request, and uses `maybeSingle` for the message lookup.
  - **`tests/split_limit.test.ts`:** the stand-in database now supports `.in()`.
- **Verification:**
  - `tsc` and the build pass, and all 29 tests pass.
  - Browser test with a pretend database that waits 0.4s on every call:
    - Ask → Withdraw button in 12ms.
    - Withdraw → Ask button in 11ms.
    - Ask then Withdraw straight away also ends correctly.
    - After a reload, all three cases show the right state.
    - The background work took 9 calls for Ask and 5 for Withdraw, with the parallel steps saving time.
  - Not tested against real Supabase or with two real accounts.
- **Deployed:** pushed `45ba080` (`903c7af..45ba080`). GitHub auto-deploy published it in about 30 seconds, and the live site serves `index-DAuUcoAX.js`. `/api/chat` responds.
- **Open:** try it on a phone with two real accounts.

---

## 2026-12-20 — Deployed Batch 2, the Share button and the zoom lock

- **Pushed** `66bcaee`, `cd32e23` and `903c7af` to `origin/master`, which moved from `40ac9fe` to `903c7af`. There is no `main` branch on GitHub; `master` is the main and deploy branch.
- **GitHub auto-deploy** published it in about 20 seconds. The live `index.html` now serves the `index-BuFTLlP2.js` build and contains the installed-app zoom lock.
- **Live server routes respond:**
  - `/api/chat` returns 400 for an empty request, which is expected.
  - `/api/college-email/send` returns 401 when signed out, which is expected.
- **Still to try on the live site:**
  - Join-request hiding with two real accounts.
  - An admin replacing a vendor photo, then saving.
  - The installed app on a real phone.

---

## 2026-12-20 — No zoom in the installed app

- **Branch / HEAD:** `master` at "Installed app: no pinch or keyboard zoom; browser tabs keep zoom", three commits ahead of `origin/master`. **Not pushed.**
- **Change:** this is Option B from the earlier queue, applied **only when Food-Hunt runs as an installed app**.
  - **How it detects the app:** a script in `index.html` runs before the page draws. It looks for a `display-mode` of standalone, fullscreen, minimal-ui or window-controls-overlay, for `navigator.standalone` (iPhone), or for the Capacitor Android app.
  - **What it does in the app:**
    - It adds `html.app` and changes the viewport to `maximum-scale=1, user-scalable=no`.
    - It stops iPhone pinch gestures (`gesturestart` and `gesturechange`, plus two-finger `touchmove`).
    - It stops Ctrl/⌘ + scroll, trackpad pinch, and Ctrl/⌘ with + − 0 in desktop app windows.
  - **CSS:** `html.app, html.app body { touch-action: pan-x pan-y; }`
- **Decision:** in a normal browser tab, zoom stays on (`touch-action: manipulation` still stops double-tap zoom only). People who need bigger text can still pinch, and the app's 18px text reduces the need inside it.
- **Verification:**
  - Loaded the real `index.html` in a frame pretending to be the installed iPhone app. Viewport locked, `.app` set, `touch-action: pan-x pan-y`, gesture blocked, Ctrl+scroll and Ctrl+plus blocked, plain scrolling and Ctrl+C unaffected, app loaded.
  - The same frame as a normal browser tab: nothing changed.
  - `tsc` and all 29 tests pass.
  - **Not tested on real phones or a real installed app.** Android has a "Force enable zoom" accessibility setting that still overrides this, which is expected.
- **Open:**
  - Push to deploy.
  - After deploying, installed apps pick up the new `index.html` on their next launch. One extra relaunch may be needed while the offline cache updates.

---

## 2026-12-20 — Share as an icon button on stall pages

- **Branch / HEAD:** `master` at the commit "Share on stall pages is an icon-only button", two commits ahead of `origin/master`. **Not pushed.**
- **Change (`VendorDetail.tsx`, `styles/app.css`):**
  - Share is now a 48×48 icon-only chip (`.chips .only`), labelled "Share this stall" for screen readers, with a "Share" tooltip on hover.
  - On phones, the action chips use slightly tighter spacing (6px gap, 10px side padding), so Phone, Photos and Share fit in one row.
- **Verification:**
  - `tsc` passes.
  - Amritisari Zaika (Phone + Photos + Share) fits at 375px with no scrolling.
  - Northern Delight (Maps + Photos + Share) fits at 375px.
  - At 320px the row is a few pixels too wide and scrolls sideways, as before.
  - Desktop looks unchanged apart from the button.
- **Open:** push to deploy, together with Batch 2.

---

## 2026-12-20 — Checked the 19–20 Dec work; Batch 2 done

- **Branch / HEAD:** `master` at `66bcaee`, one commit ahead of `origin/master`. **Not pushed**, so not live yet. GitHub auto-deploy will publish it on push.
- **Untracked files:** `HANDOVER.md`, `AGENTS.md`, `CLAUDE.md`, `SESSION_LOG.md` (not committed, as the rules say).

### Checking the 19–20 Dec commits (`79b6595`–`40ac9fe`)
- `tsc`, the tests and the build all pass. The Cloudflare functions bundle compiles with the live compatibility date and no `nodejs_compat`.
- Read through `server/gmailWorkers.js`. It waits for multi-line SMTP replies correctly, has timeouts, strips line breaks from headers to block header injection, escapes lines that start with a dot, and keeps Gmail's own limit codes so the "too many requests today" message still works.
- On screen:
  - The time-aware headline wraps cleanly at 320px.
  - The new 400×400 founder photo looks fine at the 4:5 crop, if a little bright because of the brightness filter.
  - The date and time inputs no longer spill out, but at 320px the date was still cut off. Fixed in this batch.
- Still open from that batch:
  - The page scrollbar is hidden on desktop too, so mouse users get no scroll position or scrollbar to drag. The user should decide whether to keep it.
  - Pinch-zoom on the installed app is unchanged.

### Commit `66bcaee` — Batch 2
| Area | Change |
| --- | --- |
| Menu photos (`VendorDetail.tsx`, `styles/app.css`) | **Reproduced the bug** on JACKEDUP at 375px: the six photos overlapped because the dialog's grid rows were shorter than the images. Now a flex column (`.album`), each photo captioned "Photo n of N. Tap to open full size.", broken photos hidden with a message if none load, and keys made unique. |
| Photo uploads (`ImageUpload.tsx`, `AdminVendors.tsx`, `Profile.tsx`) | Uploading or removing no longer deletes the old Storage file straight away. Replaced or removed vendor pictures are deleted only after **Save**, and an old profile photo only after the profile saves. Cancelling now leaves at most an unused file in Storage, never a broken picture. |
| Search (`utils/search.ts`, `VendorList.tsx`, `useVendors.ts`) | Matches word starts and small typos ("panner" → paneer, "biryni" → biryani). Every typed word must match. Words of 3 letters or fewer must match exactly. Results are ranked with names first and "name starts with" highest. A grey completion inside the box, tapped or accepted with Tab or →, can finish names, cuisines and dishes ("chai su" → "chai sutta bar"). "Did you mean …?" shows when nothing matches. Dish names are now stored one per line. |
| Badges (`VerifiedBadge.tsx`, Profile, MealSplits, Inbox, AdminUsers) | The badge scales with the text and stays centred in a `.named` wrapper, never cut off with a long name. Split headings show a tick for a verified host. Seats show corner "sticker" badges for every verified member, so narrow seats keep their word. Inbox uses `c.participants` and checks the badge for chats opened from search or links. |
| Join requests (`mockDatabase.ts`, `Inbox.tsx`) | The asker can't see the request's chat in Inbox, the unread count, search or `?userId=` until the host accepts. Earlier chats stay, minus the request message. The host is unaffected. Done in the app only (`hiddenUntilAccepted`), as the user chose, so no migration. |
| Narrow phones (`styles/app.css`) | Date and Time stack below 360px. |
| Docs | `CONTEXT.md` Batch 2 marked done, `DESIGN.md` updated. |

### Decisions & discoveries
- The user chose **app-only hiding** and **keeping earlier chats visible** for join requests.
- **Gotcha:** `.ghost` is already the class of the dropdown's hidden native `<select>` (with `opacity: 0`). The search suggestion uses `.suggest`.
- If a host declines a request inside an *earlier* chat, the whole chat is still deleted for both people. That existing behaviour was confirmed as intended and left alone.

### Verification
- `npx tsc --noEmit` passes. `npx vitest run` passes all 5 files and **29 tests**, including the new `search.test.ts` and `join_request_hiding.test.ts`. `npm run build` passes (main bundle about 560 kB). The functions bundle compiles.
- In the browser at 375px with real stall data: the photo album has no overlap, search typos and suggestions work, and tapping or pressing Tab fills in the suggestion.
- With pretend accounts on the temporary test page (now deleted): the badges on Profile, split headings, seats and Inbox rows and header look right at 375px and 1280px. An overflow scan of 10 pages found nothing at 320, 375, 768 and 1280px.
- **Not tested:**
  - Join-request hiding with two real accounts. It's covered only by unit tests against a stand-in database, and the real `.not('id','in',…)` query is unchecked.
  - Photo deletion after saving against real Storage.
  - Search with a mouse on desktop.
  - Real phones.

### Open / next steps
- Push `66bcaee` to `master` to deploy, then test join requests with two real accounts and upload a vendor photo as admin.
- Decide on the hidden desktop scrollbar and on pinch-zoom (Option B in the entry below).
- Real `@lpu.in` delivery for LPU verification is still unconfirmed.
- Batch 3 (security) and Batch 4 are next. See `CONTEXT.md`.

---

## 2026-12-20 — HANDOVER.md written; corrections after the 19–20 Dec session summary

- **Branch / HEAD:** `master` at `40ac9fe`, in sync with `origin/master`. No code changed this session.
- **Untracked files:** `HANDOVER.md`, `AGENTS.md`, `CLAUDE.md`, `SESSION_LOG.md`. None are committed.
- **Backup branches:**
  - `backup-batch1` points to `3114067` and is already part of `master`.
  - `backup-ef1baae` holds `ef1baae` ("Revert to 52fc841 working state while fixing Cloudflare env vars"). That commit isn't on `master`, so keep the branch only if that safety copy is still wanted.

### Files changed
| File | Change |
| --- | --- |
| `HANDOVER.md` | Written on 20 Dec as the full project handover. It covers before 17 Dec, the 17 Dec redesign session, and the 19–20 Dec commits, described from the code and commit messages only. |
| `SESSION_LOG.md` | This entry. |

### Corrections to HANDOVER.md
HANDOVER.md stays untouched, as the rule in AGENTS.md asks, so these corrections take precedence over it.

- **Section 11, risk 4, and section 8:** server keys are now stored safely. The handover says the server-only Cloudflare keys were plain variables, which was true when they were checked on 17 Dec. On 19–20 Dec all five (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`) were re-added as **Secret** under Production. The nine `VITE_*` values are **Text**, which is expected. This is reported by that session and wasn't re-checked in the dashboard.
- **Section 7, "not made by me":** the 20 Dec commits came from the separate session logged below, not from the 17 Dec session.
- **Section 8, "not committed":** besides `design-preview/` and `HANDOVER.md`, the untracked files `AGENTS.md`, `CLAUDE.md` and `SESSION_LOG.md` also exist.
- **Cloudflare deployment:** don't add `pages_build_output_dir` to `wrangler.toml`. It makes Pages ignore the dashboard variables, as found on 19–20 Dec. The live Gmail sender (`server/gmailWorkers.js`) doesn't need `nodejs_compat`. Only local development uses `server/gmail.js` with nodemailer.

### Decisions & discoveries
- The project now has a logging rule (`AGENTS.md`, with `CLAUDE.md` pointing to it): ongoing work goes at the top of `SESSION_LOG.md`, and `HANDOVER.md` stays fixed.
- LPU verification is still **on** live, and delivery to normal `@lpu.in` inboxes is still unconfirmed. During the 17 Dec tests, Gmail accepted every code, but nothing reached the inbox, including an email sent by hand from two different accounts.

### Verification
- Compared the 19–20 Dec summary against git, the branches, the untracked files and `SESSION_LOG.md`. They agree, apart from the points above.
- Not re-checked: the Cloudflare dashboard (variable types, auto-deploy) and code delivery to real LPU inboxes.

### Open / next steps
- Decide whether verification stays on until several real `@lpu.in` inboxes receive codes, or switch it off (`server/switches.js`), and later consider Sign in with Microsoft or email from `food-hunt.app`.
- Decide whether to commit `HANDOVER.md`, `AGENTS.md`, `CLAUDE.md` and `SESSION_LOG.md`, or keep them local.
- Decide whether to delete `backup-ef1baae`.
- Batches 2–4 and the backlog are unchanged. See the entry below and `CONTEXT.md`.

---

## 2026-12-19 to 2026-12-20 — Full Takeover, Batch 1, Docs Audit, Live SMTP & GitHub Auto-Deploy

- **Branch / HEAD:** `master` at `40ac9fe` (synced with `origin/master`). Local backup branches exist: `backup-batch1`, `backup-ef1baae`. Tag `before-redesign` points to `e03e462` (local only).
- **Untracked files kept on disk:** `HANDOVER.md` (added separately on 20 Dec as the full narrative handover from the 17 Dec redesign session), `design-preview/` (gitignored).

### Commits shipped
| Commit | Summary |
| --- | --- |
| `79b6595` | Batch 1 fixes, `@lpu.in` verification switched on, `400x400` founder photo, About & `@foodhunt.app` handles, Building It Live email, root scrollbar hide, `touch-action: manipulation`, `date`/`time` & `.two` alignment fixes, `design-preview/` gitignored, `CODE_REVIEW_STATUS.md` removed, `README.md` / `CONTEXT.md` / `DESIGN.md` rewritten |
| `fb122cb` | Added `server/gmailWorkers.js` (`cloudflare:sockets` implicit TLS SMTP on `smtp.gmail.com:465`) + `tests/gmail_workers.test.ts`; wired into `functions/api/college-email/send.js` (also added `pages_build_output_dir = "dist"` to `wrangler.toml`, reverted in `3114067`) |
| `3114067` | Removed `pages_build_output_dir` from `wrangler.toml` so Cloudflare Dashboard `Text` variables (`VITE_*`) continue injecting into Vite builds |
| `5413e51` | Updated `server/collegeEmail.js` to return `503` (avoiding Cloudflare HTML `502` replacement) and decrement `sends` on any failed send; updated `server/gmailWorkers.js` to strip accidental surrounding quotes from copied `.env` credentials; updated unit tests |
| `832bfdf` | Made `pages/Home.tsx` hero meal word time-aware (`breakfast`, `lunch`, `a snack`, `dinner`, `a late bite`) + tuned `.giant` / `.keep` responsive wrapping in `styles/app.css` |
| `40ac9fe` | Synced `CONTEXT.md`, `DESIGN.md`, and `README.md` with Cloudflare SMTP, GitHub auto-deploy, hero updates, and Batch 2 queue |

### Decisions & discoveries
- **Handles & emails:** Food-Hunt = `@foodhunt.app` / `foodhunt101lpu@gmail.com`; founder (About only) = `@kalash.who` / `justkalesh@gmail.com`; Building It Live = `buildingitlive.com` / `buildingitlive@gmail.com` (not added to footer because footer already reads *"Made by Building It Live"*).
- **Cloudflare hosting & auto-deploy:** Project `food-hunt` (account `justkalesh@gmail.com`, account name still displays the older email). **GitHub auto-deploy is now connected** (`master` → `npm run build` → `dist`).
- **Critical Cloudflare gotcha:** Do **not** add `pages_build_output_dir = "dist"` to `wrangler.toml` while managing env vars in the Dashboard — doing so switches Pages to file-managed mode and wipes/ignores Dashboard `Text` vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, `VITE_FIREBASE_*`). `server/gmailWorkers.js` uses `cloudflare:sockets` and needs **no** `nodejs_compat`.
- **Cloudflare env vars re-added:** All 9 `VITE_*` vars as `Text` and all 5 server-only vars (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`) as `Secret` under Production.
- **LPU email verification status:** Migration `008` is confirmed applied on live Supabase. Using `buildingitlive@gmail.com` credentials in Cloudflare, `POST /api/college-email/send` succeeded (`200`) and `POST /api/college-email/verify` enforced the 1-email-per-account unique index (`409`). Note from `HANDOVER.md`: continue testing delivery across multiple real `@lpu.in` student inboxes to confirm LPU's Microsoft 365 filter does not silently drop/quarantine codes.
- **Chat deletion on split decline/leave:** Confirmed as **intended behavior** — do not change.
- **Deleted doc:** `CODE_REVIEW_STATUS.md` removed (obsolete pre-redesign checklist, zero code references).
- **Other files reviewed read-only (no edits):** Vendor photo album flow (`VendorDetail.tsx`, `Modal.tsx`, `styles/app.css`, `ImageUpload.tsx`, `uploadImage.ts`, `compressImage.ts`, `AdminVendors.tsx`, `mockDatabase.ts`), verified badge & DM gating flow (`Profile.tsx`, `MealSplits.tsx`, `Inbox.tsx`, `VerifiedBadge.tsx`, `mockDatabase.ts`, `useUnread.ts`).

### Verification
- `npx vitest run` → **3/3 files, 19/19 tests passed**.
- `npx tsc --noEmit` → **passed** (0 errors).
- `npm run build` → **passed** (PWA `generateSW`, 47 precached entries, main bundle ~559 kB).
- `npx wrangler pages functions build functions --compatibility-date 2024-09-23` → **`Compiled Worker successfully`** with 0 warnings (no `nodejs_compat` required).
- User verified on live/dev: Date/Time overflow & `.two` alignment fixed, About emails & Building It Live work, LPU email verification sends & checks live (`200` / `409`).

### Open / Not yet verified
- **Immediate checks:** Phone Wi-Fi preview (`10.36.101.77/20` likely campus AP isolation or Windows Firewall port 3000), `/about` visual review of `400x400` `public/developer.jpg` (`brightness(1.5)` / `aspect-ratio: 4/5`), DevTools check of updated `.giant` taglines at `320px` / `768px` / `1440px`, desktop scrollbar-hide preference, and real delivery testing to multiple `@lpu.in` inboxes.
- **PWA zoom persists:** Current `touch-action: manipulation` only stops double-tap zoom, not pinch-zoom. Option B (`maximum-scale=1, user-scalable=no` + `touch-action: pan-x pan-y` + iOS `gesturestart`/`gesturechange` guard) is queued with accessibility trade-off noted.

### Next steps (queued batches — see `CONTEXT.md` & `HANDOVER.md`)
- **Batch 2:** Vendor photo album mobile fix (`loading="lazy"` in modal, `.mbody` grid/height, `onError` + duplicate `key={url}`, `.shop .acts` horizontal clip, immediate Storage delete in `ImageUpload.tsx`); fuzzy + ghost search on `VendorList`; `VerifiedBadge` alignment/placement on `Profile`, `MealSplits`, and `Inbox`; Host-accept-first DM gating on split requests (user to decide **Option A** app-layer filter vs **Option B** migration `009` RLS, and keeping pre-existing chats visible).
- **Batch 3 (Security):** Input sanitization + `ilike` escaping + URL scheme validation; `public/_headers` (clickjacking/CSP/headers); forgot-password & CSRF/CORS audit; auth/admin checks on `/api/send-push` and `/api/scan-menu`; rate limits & prompt hardening on `/api/chat`; reconcile `api/chat.js` vs `functions/api/chat.js`.
- **Batch 4 (Features):** Public read-only vendor API/proxy with caching & rate limits; first-visit walkthrough tutorial.
- **Backlog bugs:** `scan-menu.js` drops decimals (`45.50` → `4550`); review `+5` loyalty points reverted by trigger `006`/`008`; `menus.getAll` 1,000-row cap for FoodieBot; `auth.admin.createUser` browser call; missing reviewer names in `getReviews`; `AdminDashboard` active vendor count; stale `package.json` `deploy` project name (`foodhunt101`); stale `PrivacyPolicy.tsx`, `TermsAndConditions.tsx`, `public/sitemap.xml`; optional time-aware preloader `"Finding lunch…"`; admin data cleanup (wrong stall photos, test review, missing phone/description/maps).
