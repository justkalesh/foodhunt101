# Food-Hunt: complete project handover

Written 20 December 2026. This covers the Food-Hunt project from where it stood before the redesign up to the current `master` branch (`40ac9fe`). It explains what was there, what changed and why, how the pieces fit together now, what was tested, what is still open, and where I think the project should go next.

**Who did what.** Three sets of work are described here, and the document keeps them apart:

- **Before 17 December.** The project as it was. Everything up to commit `e03e462`, tagged `before-redesign`.
- **My session, 17 December.** Commits `851f302` to `52fc841`: the redesign, phone layouts, the new verification system, the install popup, deployment and the fixes you asked for.
- **After my session, 20 December.** Commits `79b6595` to `40ac9fe`, which I didn't make. I describe them from the code and their commit messages only.

---

## Contents

1. [Summary](#1-summary)
2. [What Food-Hunt is](#2-what-food-hunt-is)
3. [The starting point, before 17 December](#3-the-starting-point-before-17-december)
4. [Timeline of my session](#4-timeline-of-my-session)
5. [The work in detail](#5-the-work-in-detail)
6. [Structural changes](#6-structural-changes)
7. [Work done after my session (20 December)](#7-work-done-after-my-session-20-december)
8. [Where things stand now](#8-where-things-stand-now)
9. [How the main flows work now](#9-how-the-main-flows-work-now)
10. [What was tested, and what wasn't](#10-what-was-tested-and-what-wasnt)
11. [Known issues and risks](#11-known-issues-and-risks)
12. [My view of the project](#12-my-view-of-the-project)
13. [Reference](#13-reference)

---

## 1. Summary

Food-Hunt is a campus food app for Lovely Professional University (LPU). Students browse every food stall on campus with menus and prices, split big orders with other students, chat, review stalls, and ask an AI assistant (FoodieBot) what to eat. It runs as a website at https://food-hunt.app, can be installed as a phone app (PWA), and has an Android wrapper built with Capacitor.

In my session I:

- **Replaced the whole look.** The old dark "glass" style, built on Tailwind loaded from a CDN, became a bold sign-painter style in orange, navy, yellow and white. It uses one hand-written stylesheet and a self-hosted font.
- **Rebuilt every page for phones first**, with a bottom tab bar, a sliding tab indicator, bottom-sheet dropdowns, skeleton loading and a simpler home page.
- **Made the app load faster.** The main JavaScript file shrank from about 1,252 KB to about 553 KB. The vendor list went from 38 database requests to 3, and returning visitors see saved stalls instantly.
- **Fixed bugs that would have shown up in a presentation:** a failed login losing its error message, inbox delete deleting nothing, broken footer links, an unasked-for location request, and overflow on narrow phones.
- **Made splits anonymous**, added "How it works", rebuilt the About page and the phone profile, and gave the footer a full version on Home and a short version elsewhere.
- **Replaced the fake Aadhaar check** with real LPU email verification, protected by new database rules. Because LPU's mail filter didn't deliver the codes, I then paused it.
- **Brought back a working install popup** for Android and iPhone.
- **Merged to `master` and deployed by hand**, because Cloudflare had lost its GitHub connection. I kept the live server code compatible with Cloudflare's settings.
- **Fixed the signed-out Inbox/Profile glitch** on phones.

After my session, on 20 December, someone else's commits switched verification back on with a Cloudflare-native way of sending Gmail. They also reconnected automatic deployment from GitHub, made the home headline change with the time of day, and rewrote `README.md`, `CONTEXT.md` and `DESIGN.md`.

---

## 2. What Food-Hunt is

### Purpose
LPU has dozens of food stalls spread across blocks and food courts. Students don't know prices, menus or which places are good, and big dishes are often too much, or too expensive, for one person. Food-Hunt does two things:

1. **Find food:** every stall, its real menu with prices, ratings, reviews, how busy it is, and where it is.
2. **Find friends:** post or join a "meal split" to share a dish and its cost, then chat to arrange it.

### Who's behind it
Kalash Mani Tripathi (GitHub `justkalesh`), a Computer Science undergraduate, builds it under his studio name **Building It Live** (buildingitlive.com). The public contact is `foodhunt101lpu@gmail.com`, and Instagram is `@foodhunt.app`.

### Main features
| Feature | What it does |
|---|---|
| Vendors | Every stall with a photo or painted sign, average meal price, rating, how busy it is, and location. Search, filters (place, price, cuisine, hidden gems) and sorting. |
| Vendor page | Menu grouped by category with prices and sizes, reviews, phone, map, photos, and a "plate" to total chosen dishes and start a split from them. |
| Meal splits | Post a split (dish, stall, total, number of people, time). Others ask to join, the host accepts in chat, and everyone pays a share. Share links use a 6-character code. |
| Inbox | Real-time one-to-one chat. `@` mentions a stall and `#` mentions a split. Join requests arrive as Accept/Decline cards. Unread counts show on the tab. |
| FoodieBot | AI assistant (Gemini) that knows the stalls, menus, reviews and open splits, and links stall names in its answers. |
| Profile | Name, semester, a 6-digit friend ID, loyalty points and level, recent splits and reviews, theme, notifications, help, and the verified badge. |
| Admin | Overview stats, a vendor editor (including a menu scanner that reads a photographed menu with Gemini), user management, and rewards. |
| Extras | Light/dark/auto theme, push notifications (Firebase), offline support (PWA cache), install prompt, cookie notice, Android app (Capacitor). |

### Technology
| Layer | Technology |
|---|---|
| Front end | React 19, TypeScript, Vite 6, React Router 7, TanStack Query 5 (offline-first cache), lucide-react icons, react-hot-toast |
| Styling | **Now:** one stylesheet, `styles/app.css`, plus the self-hosted Anek Latin font. **Before:** Tailwind from a CDN, Plus Jakarta Sans and Inter from Google Fonts, and framer-motion |
| Data and sign-in | Supabase: PostgreSQL with row-level security, email/password and Google sign-in, real-time updates, and an `images` storage bucket |
| Push notifications | Firebase Cloud Messaging only. The Firestore files in the repo are leftovers. |
| AI | Gemini, through `/api/chat` (FoodieBot) and `/api/scan-menu` (admin menu scanner) |
| Hosting | Cloudflare Pages, project `food-hunt`, domain `food-hunt.app`, with server routes in `functions/api/*` |
| Local server routes | `vite.config.ts` middleware runs the `api/*.js` handlers during `npm run dev` |
| Phone | PWA through vite-plugin-pwa, plus a Capacitor Android app (`com.foodhunt.app`) |

One naming quirk: `services/mockDatabase.ts` isn't a mock. It's the real data layer that talks to Supabase (`api.users`, `api.vendors`, `api.menus`, `api.reviews`, `api.splits`, `api.messages`, `api.admin`).

---

## 3. The starting point, before 17 December

### Git
- Branch `master`, last commit `e03e462` "fixed bugs" from 7 December 2026, the same as `origin/master`. I tagged it `before-redesign` on your computer. The tag isn't on GitHub.
- 161 commits of history, from an early Firebase version, through a move to Supabase and a UUID database migration, to the install prompt (July), Route429 proxying for FoodieBot (August to September) and library updates (December).
- The last Cloudflare deployment was `a5a3a42` from September. The two December commits had never been deployed.

### Look and feel
- A dark slate "glass" style: translucent cards, blurred backgrounds, coloured gradient blobs, rounded-3xl corners and orange gradient buttons.
- Tailwind was loaded **from a CDN at runtime**, with its settings written inside `index.html`. Fonts came from Google Fonts, and many components animated with framer-motion.
- Shared building blocks lived in `components/ui/` (`Button`, `Card`, `Input`, `Select`, `index.ts`) and `components/PageTransition.tsx`.
- The home page had a parallax hero, animated stats, a tech-logo marquee, a "How it works" section, a floating action bar and fading page transitions.

### Problems I found before changing anything
- **Bundle size:** the main JavaScript file was about 1,252 KB, and every page was in it.
- **Vendor list:** loading stalls took 38 database requests, one for each stall's details.
- **Bugs that would show in a presentation:**
  - A failed login re-mounted the whole app, so the error message disappeared.
  - Deleting a chat in the Inbox passed its arguments in the wrong order and deleted nothing.
  - Footer location links were ignored by the Vendors page, and "34 Block" appeared twice because of a trailing space in the data.
  - The Vendors page asked for GPS location as soon as it opened, which contradicted the "no location tracking" wording.
  - Content overflowed on narrow phones.
- **Aadhaar verification** was a simulation (`api/aadhaar-mock-engine.js`) with hard-coded test profiles. It ran on your computer, but its server part was never copied to `functions/api/`, so it failed on the live site. Every "verified" badge was meaningless.
- **Data quality,** to fix in the admin panel:
  - Fun Bytes' photo is a stock picture of the Golden Gate Bridge, and Vrindavan's is a temple.
  - Northern Delight has a review that says "This is a test review".
  - Many stalls have no phone number, description or map link.
- **Other issues:**
  - `menus.getAll` returns at most 1,000 of about 1,546 menu items, so FoodieBot can't see some dishes.
  - `npm audit` reported 58 vulnerabilities in dependencies.

---

## 4. Timeline of my session

Your requests in order, with what I did for each.

| # | You asked | What I did |
|---|---|---|
| 1 | Analyse the project and make sure it's running | Read the whole codebase, set up `.claude/launch.json` (dev server on port 3000, built-site preview on 4173) and got it running. |
| 2 | List what needs testing | Wrote a test checklist covering signed-out use, accounts, splits, chat, admin and phone. |
| 3 | Run those tests | Ran the signed-out checks in the browser. |
| 4 | Fix bugs that could hurt the presentation | Fixed the login error, inbox delete, footer links, duplicate locations, the GPS request and overflow. |
| 5 | Leave Aadhaar aside | Restyled its screens only. |
| 6 | Use design skills (ui-ux-pro-max, impeccable, Vercel's React skills and others) | Installed them as guidance only and used them for the redesign. |
| 7 | Show an example first | Built HTML mock-ups in `design-preview/`, which aren't committed. |
| 8 | Show the rest of the screens in the same style | Extended the mock-ups to every screen. |
| 9 | Calm the landing page and fix the footer. Does it cover everything the old design had? | Reduced the home page to four stalls, rebuilt the footer with locations, and checked it against the old design. |
| 10 | Build it | Rebuilt every page in the real app. Commit `851f302`. |
| 11 | A long fix list: phone first, fast loading, safe rollback, sliding underline, themed dropdowns, header, empty space, footer, split layout, admin on phones, vendor page, skeletons | Delivered all of it on branch `redesign`. Commit `dae8f56`. |
| 12 | Twelve more points: how-it-works, anonymous splits, a way home, a smaller footer, FoodieBot overlapping the credit, the theme switch, the phone profile, the About page, logos, branding, the sticky underline | Commit `f6291e9`. |
| 13 | Centre the footer credit on phones, then remove the Phagwara line | Commits `8ab0109` and `c5192a1`. |
| 14 | Start FoodieBot fresh each visit | Commit `82d10e0`. |
| 15 | Push | Pushed branch `redesign`. `master` stayed untouched. |
| 16 | Replace Aadhaar with an OTP to the student's @lpu.in email | Built it with new database rules. Commit `072ba15`. |
| 17 | Use a Gmail app password, like your other projects | Switched to Gmail. Commit `4817a11`. |
| 18 | Add a daily-limit message and bring back the install popup on Android and iPhone | Commit `f39caf9`. |
| 19 | "I didn't get any mail" | Found the password wasn't set up, made the screen say so, and fixed `.env` reloading. Commits `1541b6d` and `f020713`. |
| 20 | Codes still not arriving, even from a second Gmail account | Showed that Gmail accepted them but LPU's filter held them back. Compared with Fotobooth, which only emails Gmail inboxes. |
| 21 | Stop verification and show "work in progress" | Switched it off in both the app and the server. Commit `508107c`. |
| 22 | Push, then merge to master | Pushed, then merged with `--no-ff` as `82dae77`. |
| 23 | "We have to deploy it manually on Cloudflare" | Found the missing `nodejs_compat` flag, kept Gmail code out of live functions (`b19bf30` and `124cb0f`), tested on a preview link, then deployed to food-hunt.app. |
| 24 | Inbox glitches when signed out on phones | Showed sign-in in place. Commit `52fc841`, deployed. |

---

## 5. The work in detail

### 5.1 The design system: "sign-painter's enamel"

The idea is a campus food stall's hand-painted signboard: solid flat colours, heavy condensed lettering and strong contrast. It replaces translucent cards and gradients.

- **Colours:** orange `#f97316`, navy `#16245c`, yellow `#ffcf33` and white. Dark mode swaps the background to `#0b1230`. Variables: `--bg`, `--fg`, `--soft`, `--line`, `--panel`, `--field`, `--bad`, `--good`.
- **Colour zones:** each area of the app has its own band colour, set through `data-zone` in `App.tsx`. Home, Vendors and About are orange. Splits and Features are yellow. Profile and Admin are navy. Everything else is plain. `--zone` is the band colour and `--ink` is the text on it.
- **Typography:** Anek Latin, a variable font with adjustable width, self-hosted as two `woff2` files in `styles/fonts/`. Headline sizes are `.giant`, `.big`, `.mid` and `.small`, using narrowed letterforms (`font-stretch: 75–85%`).
- **One stylesheet:** `styles/app.css` (about 330 lines of short, dense rules) replaces Tailwind entirely. It's organised as theme, type, controls, bands, then a section per page, then "second pass" and "third pass" additions for phone fixes.
- **Shared pieces:**
  - `Band` and `Reading`: the coloured page header, and the plain layout for text pages.
  - `Gate`: the two-column sign-in and sign-up layout.
  - `Stall`: `StallCard` and `VendorFace`. Photos at least 1.7 times wider than tall are treated as signboards. Other stalls get a painted yellow name sign.
  - `ui/Modal`: a dialog that keeps keyboard focus inside it and supports Escape and stacking.
  - `ui/Field`: text fields (`Field`, `Area`) and the `Choice` dropdown.
  - `ui/Picker`: a themed dropdown that becomes a bottom sheet on phones. A hidden native `<select>` keeps forms working.
  - `ui/LoadingSpinner`: `PageLoading`, `StallSkeletons` and `RowSkeletons`.
- **Motion:** only a few purposeful effects. These are the sliding underline under the current page, the sliding tab-bar indicator, the Menu/Reviews switch, a gentle lift on stall cards, sheets rising from the bottom, and FoodieBot's button hiding while you scroll down. Everything respects "reduce motion".
- **Hover only with a mouse:** every `:hover` rule sits inside `@media (hover: hover)`, so a tap on a phone never leaves an underline or colour stuck on. This fixed your "underline never goes away" report.

### 5.2 Phones first
- **Bottom tab bar** on screens 760 px and narrower: **Home, Vendors, Splits, Inbox, You**. It has a sliding yellow indicator and an unread-count dot on Inbox. Home was added later, at your request.
- **Top bar:** on phones it only appears on Home. On desktop it's a slim dark-navy bar with a sliding underline.
- **Admin on phones:** an **Admin** button on the You tab for admins.
- **Filters fold away** behind a "Filters" button on phones, on both Vendors and Splits.
- **Splits** are cards on phones, laid out as dish and price, time, stall, seats, button, then actions.
- **Inbox** fills the screen on phones and switches between the list and a conversation.
- **Profile on phones:** separate labelled boxes for Points (yellow), Level, Semester and ID, and a card for each section with an icon and a shaded heading. Desktop kept its two-column layout.
- **No sideways scrolling:** every page was checked at 320, 340, 360, 375, 390, 768, 1024, 1280 and 1440 px wide for anything sticking out. Everything found was fixed, including long emails, long names, footer place names, the split date field and the tab bar on 320 px phones.

### 5.3 Speed
- Every page except Home loads only when it's first opened (`React.lazy`).
- Removed the Tailwind CDN, Google Fonts and framer-motion. The font is self-hosted and saved for offline use.
- `api.vendors.getAll` uses 3 database requests instead of 38.
- `useVendors` keeps the stall list in `localStorage` under `fh_vendors`. Returning visitors see stalls immediately while fresh data loads.
- Firebase is loaded only when notifications are needed.
- Main JavaScript file: about **1,252 KB before, 629 KB after the first pass, about 553 KB after the second**. It's about 559 KB on the current `master`.
- The app waits only for the first session check before appearing. An orange "Finding lunch…" loading screen in `index.html` covers that moment.

### 5.4 Bugs fixed during the redesign
| Bug | Fix |
|---|---|
| A failed login lost its error message, because the whole app re-mounted | `App.tsx` uses a `ready` state, so only the very first session check hides the app |
| Inbox delete passed its arguments in the wrong order, so nothing was deleted | Calls `deleteConversation(convId)` correctly. It deletes for both people, and the dialog says so. |
| Footer location links did nothing, and "34 Block" appeared twice | Vendors now reads `?location=`, `?hiddenGems=true`, `?max=` and `?q=`, and `place()` trims names |
| The Vendors page asked for GPS straight away | Location is only requested when you tap "Where are you?". The privacy wording was corrected to match. |
| Overflow on narrow phones (footer, split date, email, inbox names) | Fixed and checked at 320 px |
| A tapped link stayed underlined on touch screens | Hover styles only apply to devices with a real mouse |
| Split request messages used US dates like "4/12" | New messages say "12 April". Old messages keep their original date. |
| Signed-out users tapping Inbox or You saw a flash, a tab jump and a Back-button loop | Sign-in shows in place on that page (see 5.12) |

### 5.5 Page by page

**Home.** A big orange headline, "What's lunch for ₹50?", with a budget slider whose range comes from real stall prices. It shows four stalls within the budget, signboard photos first, and links to the full list. Below that is a yellow "Too much for one? Split it." section with a live split calculator, a points line and the full footer. The old stats, tech marquee, parallax and floating bar were removed to calm the page.

**Vendors.** Search by name, dish or cuisine. Folding filters cover place chips, price, cuisine, hidden gems and "within 1 km", plus a themed sort dropdown and skeletons while loading. Each stall card shows its sign or photo, name, place, rating or "No reviews yet", average price per meal, and a busy word: "Quiet now", "Steady now" or "Busy now".

**Vendor page.**
- Header: sign or photo, name, place, and action chips (call, map, photos, share).
- Fact tiles for price, rating, hours and so on.
- A sliding **Menu / Reviews** switch.
- Category buttons, and a navy menu board with dotted leaders between dish and price.
- **Only 8 dishes show at first**, with "Show all" below, so reviews aren't pushed far down.
- Tick dishes to add them to a "plate" with a total, then **Split this order** opens the Splits page with the form filled in.

**Meal splits.**
- A yellow header with search by dish, stall or share code, a Day filter, Sort and "within 1 km".
- Cards show time and day, dish, stall link and place, total, seats, and price each.
- **Anonymous seats:** they show **Host**, **Taken**, **You**, **You, waiting** or **Open**. Names were removed, and so were the profile lookups.
- Hosts can Share, Edit (people and time), Leave, Cancel and Mark as done.
- A yellow **How it works** section has three steps: find, ask to join (it explains that names only appear in chat), and share and save.
- Shared links use `?search=CODE`, and Share uses the phone's share sheet.

**Inbox.** A conversation list with unread counts, search by 6-digit ID or email, Select and Clear all, and a conversation view with `@stall` and `#split` mentions. Join requests show Accept/Decline cards, messages are grouped by day, and a jump-to-latest button appears when scrolled up. It shows sign-in in place when signed out.

**Profile.**
- **Your own:** photo, name and badge, semester, ID, email, buttons (Admin, Edit profile, Copy ID), points and level, your split, recent splits and reviews, the verified badge section, theme, notifications, help (chat with the team or email) and log out.
- **Someone else's:** a "Message" button. Their open split is hidden, because showing it would reveal who hosts which split.

**About.** Rebuilt from a plain text page into:
- An orange headline, "Good food. Good company."
- Three coloured panels with **live numbers**: number of stalls, cheapest usual meal, and "½ the bill when you split".
- A navy section about Kalash with a yellow-framed photo, studio link and four contact tiles with logos (LinkedIn, GitHub, Instagram, Email).
- A yellow "Hungry yet?" ending with buttons.

**Footer.**
- **Full footer, Home only:** brand, tagline, logo links (Instagram, GitHub, LinkedIn), Product links, Support links, and campus locations with stall counts.
- **Short footer elsewhere:** brand, About, Help, Privacy, Terms and logos. The Inbox page has no footer.
- **Credit:** a quiet "Made by" with a bold yellow "Building It Live", matching your other sites. It's centred so FoodieBot's button never covers it.
- **Copyright:** "© 2026 Food-Hunt. Built for LPU."
- The theme switch moved out of the footer and is now on the profile page only.

**Sign in, sign up and finish-profile** use the `Gate` layout: an orange poster on the left and the form on the right, stacked on phones.

**Admin.** Overview stats, a vendor editor with menu scanning, image upload and hours, a user table with role, disable and rewards, and the themed dropdowns. Some list rows use skeletons.

**Help, FAQ, Features, Privacy, Terms, Team, Careers** use the plain `Reading` layout, centred.

### 5.6 FoodieBot
- Restyled as a corner chat on desktop and a full dialog on phones, with suggestion chips and stall-name links.
- Its button hides while you scroll down, so it doesn't cover content.
- **The chat lasts for one visit only.** It's kept in `sessionStorage`, so it survives refreshes and page changes but starts fresh in a new tab or visit. Old chats saved permanently in `localStorage` are deleted.

### 5.7 Install popup
- **Before:** the popup existed, but it only listened for the browser's install offer after the app had loaded, so Android often missed it. iPads (which say they're Macs), other Android browsers and in-app browsers got nothing.
- **Now** (`hooks/useInstallPrompt.ts`): it starts listening for `beforeinstallprompt` as soon as the code loads, and picks one of four ways:
  - **Install button:** when the browser offers installation (Chrome on Android or desktop).
  - **iPhone or iPad steps:** Share, then Add to Home Screen, then Add.
  - **Android steps:** menu, then Install app, after 4 seconds with no offer, for example in Firefox.
  - **"Open in Safari or Chrome first":** inside Instagram, Facebook, LinkedIn, Snapchat or Android app webviews.
- It's hidden inside the installed app, the Capacitor app, and the browser once the app has been installed. That's remembered with `fh_installed`, and cleared again if the browser offers installation after an uninstall.
- It shows on the first visit and again 7 days after "Maybe later" (`fh_install_dismissed_at`).
- It has the app icon and the new styling.

### 5.8 Student verification, from Aadhaar to LPU email
**Why it changed.** Aadhaar was a simulation, would have meant handling very sensitive ID data, and failed on the live site. What matters is proving the person is an LPU student, and an `@lpu.in` inbox proves that.

**What I built:**
- **Screen** (`components/CollegeEmailVerification.tsx`): enter an LPU email (typing only the first part works), receive a 6-digit code, type it in and get the badge. It has states for "too many requests today" and "nothing was sent" (local only).
- **Server logic** (`server/collegeEmail.js`), shared by the local dev server and Cloudflare functions:
  - Who's asking comes from the sign-in token, never from the request body.
  - Only `name@lpu.in` addresses are accepted. `+` addresses are refused, because they reach the same inbox and could verify several accounts.
  - Codes are random, last 10 minutes, and are stored only as an HMAC fingerprint.
  - 5 wrong tries end a code, and every try is counted before checking, so many simultaneous guesses don't get around the limit.
  - One code a minute and 5 a day per account. At most 3 other accounts can send to the same address in a day, to stop someone flooding an inbox.
  - **450 codes a day overall** (Gmail stops at about 500), and Gmail's own limit error is detected. Both show "We've had too many verification requests today. Please try again in 24 hours."
  - **One LPU email per account**, enforced by the database.
  - Only the server can award the badge.
- **Routes:** `functions/api/college-email/send.js` and `verify.js` on Cloudflare, and `/api/college-email/*` in the local dev server.
- **Database update** (`migrations/008_college_email_verification.sql`, which you ran on Supabase):
  - A private `college_email_verifications` table. Row-level security is on with no policies, so only the server key can read it.
  - A unique index allowing one verified account per email.
  - It **cleared all old Aadhaar badges**.
  - It **extended the `protect_user_sensitive_columns` trigger** to the badge (`is_verified`) and to **new rows**. Before this, anyone could sign up as an admin by editing the sign-up request, or give themselves a badge. Admins, the server key and the SQL editor can still change these fields.
- **Tests:** `tests/college_email.test.ts` covers right, wrong, expired and replaced codes, guessing all at once, send limits, shared emails, inbox flooding, the daily total and Gmail's limit. The SQL was tested on a throwaway Postgres database (PGlite).
- **Gmail sending** (`server/gmail.js`, nodemailer with an app password): it worked, and Gmail accepted every code. But **nothing reached the LPU inbox**, not even an email you sent by hand from two different Gmail accounts. LPU's Microsoft 365 filter was holding or delaying Gmail senders.
- **Paused:** `server/switches.js` set `LPU_VERIFICATION_ON = false`. The profile showed a greyed-out "Work in progress" button, Google sign-up skipped the step, Features said "coming soon", and the server refused requests with a 503.
- **Two alternatives I suggested** for when you pick this up again:
  - **Sign in with Microsoft**, which needs no email at all.
  - **Send from `food-hunt.app`**, for example through Resend or Cloudflare Email Service.

  The verification commits from 20 December go a third way (see section 7).

### 5.9 Local development fixes
- `vite.config.ts` reloads `.env` properly when it changes. Before, edits were silently ignored until a full restart, which is why your second Gmail test still used the old account.
- In local development, without Gmail set up, codes are printed in the terminal, and the screen says no email was sent.
- The server log shows which account sent each code and Gmail's reply.

### 5.10 Merge and first live deployment
- I merged `redesign` into `master` as a single merge commit (`82dae77`), so it could be undone in one step.
- Pushing to GitHub didn't deploy, because **Cloudflare Pages had lost its GitHub connection**.
- Your live Cloudflare project **didn't have `nodejs_compat` turned on**. The Gmail code (nodemailer) needs it, and including it could have broken every server route, FoodieBot and notifications included. So I moved nodemailer into `server/gmail.js` and kept it out of the Cloudflare functions (`b19bf30` and `124cb0f`). Verification was paused at that point anyway.
- I built and checked the server bundle with your live settings, deployed a preview, ran the site locally with Cloudflare's tools (pages, `/api/chat`, `/api/send-push` and `/api/college-email/send` all answered correctly), then deployed to food-hunt.app and checked the live pages and routes.
- I deleted a downloaded copy of the Cloudflare settings straight away, because it contained your keys.

### 5.11 Rollback safety
You asked for a guaranteed way back before anything was pushed:
- All work happened on branch `redesign` until you approved the merge.
- The old version is tagged `before-redesign` on your computer.
- Each round of work is its own commit, and the merge is a single `--no-ff` commit that can be undone in one step.
- On Cloudflare, any earlier deployment can be restored from the Deployments list (⋯, then Rollback).

### 5.12 Signed-out Inbox and Profile (`52fc841`)
- **Before:** tapping Inbox while signed out drew an empty inbox, then jumped to `/login`, moving the highlighted tab from Inbox to You. Back returned to `/inbox`, which jumped to `/login` again.
- **Now:** `App.tsx` treats `/inbox` and `/profile` as locked when signed out, or when the account is disabled, and shows `<Login stay />` in place. There's no flash, the tab stays put and Back works.
  - After signing in, the page you wanted appears by itself.
  - A disabled account still sees its "account disabled" message.
  - Sign-in is preloaded for signed-out visitors.

---

## 6. Structural changes

### 6.1 Size of the change
- **My session** (`e03e462` to `52fc841`): 78 files changed, 3,794 lines added and 8,676 removed. The app is much smaller, because Tailwind class strings and duplicated layout code were replaced by shared components and one stylesheet.
- **Including 20 December** (`e03e462` to `40ac9fe`): 85 files changed, 4,796 lines added and 9,692 removed.

### 6.2 Files added
| File | Purpose |
|---|---|
| `styles/app.css` | All styling: theme, layout, pages, phone rules |
| `styles/fonts/anek-latin-*.woff2` | Self-hosted font |
| `components/Band.tsx` | Coloured page header (`Band`) and reading-page layout (`Reading`) |
| `components/Gate.tsx` | Two-column sign-in and sign-up layout |
| `components/Stall.tsx` | `StallCard`, `VendorFace` (photo or painted sign), `busyWord`, `hasOwnPhoto` |
| `components/ui/Modal.tsx` | Dialog with focus trap, Escape, stacking and a locked state |
| `components/ui/Field.tsx` | `Field`, `Area`, `Choice` |
| `components/ui/Picker.tsx` | Themed dropdown that becomes a bottom sheet on phones |
| `components/CollegeEmailVerification.tsx` | LPU email verification screens |
| `components/VerifiedBadge.tsx` | The badge icon, moved out of the Aadhaar file |
| `hooks/useUnread.ts` | Unread message count for the nav and tab bar |
| `utils/format.ts` | `rs()` (rupees), `day()`, `clock()`, `nearDay()`, `place()` |
| `utils/notify.ts` | Short wrappers for success and error toasts |
| `server/collegeEmail.js` | Verification logic, shared by dev and live |
| `server/gmail.js` | Gmail sending with nodemailer, used locally |
| `server/switches.js` | Feature switches. `LPU_VERIFICATION_ON` |
| `functions/api/college-email/send.js`, `verify.js` | Cloudflare routes for verification |
| `migrations/008_college_email_verification.sql` | Private codes table, badge protection, badge reset |
| `tests/college_email.test.ts` | Verification tests |
| *(20 December)* `server/gmailWorkers.js`, `tests/gmail_workers.test.ts` | Gmail sending through Cloudflare sockets, and its tests |

### 6.3 Files removed
| File | Why |
|---|---|
| `components/ui/Button.tsx`, `Card.tsx`, `Input.tsx`, `Select.tsx`, `index.ts` | Replaced by plain elements with classes and the new `Field`/`Picker` |
| `components/PageTransition.tsx` | Page fade removed for speed |
| `public/index.css` | Old global styles, replaced by `styles/app.css` |
| `components/AadhaarVerification.tsx`, `api/aadhaar-*.js` | Aadhaar simulation replaced by LPU email |
| *(20 December)* `CODE_REVIEW_STATUS.md` | Removed during the documentation rewrite |

### 6.4 Main files rewritten
- **Every page** in `pages/` except `VendorDashboard.tsx`, which isn't linked anywhere and still uses Tailwind classes.
- **`App.tsx`:**
  - Colour zones and `data-page` for each route.
  - Lazy-loaded pages and the `ready` gate.
  - Footer choice: full on Home, short elsewhere, none in the Inbox.
  - The tab bar, FoodieBot, cookie notice, install popup and themed toasts.
  - `/admin`, `/admin/vendors` and `/admin/users` as one dashboard with tabs.
  - Sign-in shown in place on Inbox and Profile.
- **`components/Navbar.tsx`:** slim desktop bar with sliding underline, and the phone `TabBar` with Home, Vendors, Splits, Inbox and You.
- **`components/MegaFooter.tsx`:**
  - `MegaFooter` (full) and `MiniFooter` (short).
  - The shared `Social` logos and `Credit` line.
  - `useHelpChat`, which opens a chat with the team account (ID 170467).
- **`components/Chatbot.tsx`:** new look, button hides while scrolling, chat kept for one visit only.
- **`components/LocationSelector.tsx`:** asks for location only when tapped.
- **`components/InstallAppPopup.tsx` and `hooks/useInstallPrompt.ts`:** rebuilt as described in 5.7.
- **`components/ui/LoadingSpinner.tsx`:** skeleton loaders.
- **`hooks/useVendors.ts`:** stalls saved in `localStorage` and shown instantly. Dish names load in pages.
- **`hooks/usePushNotifications.ts`:** only `App` listens, and Firebase loads lazily.
- **`services/mockDatabase.ts`:** 3-request vendor loading and readable dates.
- **`services/firebase.ts`:** messaging only.
- **`index.html`:** Tailwind CDN and Google Fonts removed, and the orange loading screen added.
- **`vite.config.ts`:**
  - The font is saved for offline use.
  - The verification routes are added for local development.
  - `.env` reloads correctly.
  - The Aadhaar middleware is removed.
- **`types.ts`:** `aadhaar_verified_at` removed from the user type. The column still exists in the database.
- **Text:** `pages/PrivacyPolicy.tsx` mentions the optional LPU email, and `CONTEXT.md` and `DESIGN.md` point to the new files.

### 6.5 Architecture now
```
Browser / installed app (React)
├── App.tsx: zones, lazy pages, Navbar, TabBar, footer, FoodieBot, popups
├── pages/*: built from Band, Gate, Stall and ui/* components, styled by styles/app.css
├── services/mockDatabase.ts → Supabase (database, sign-in, realtime, storage)
├── services/firebase.ts → push notifications (loaded lazily)
└── fetch('/api/...')
      ├── local: vite.config.ts middleware → api/*.js, server/collegeEmail.js + server/gmail.js
      └── live:  Cloudflare Pages Functions → functions/api/*.js
                  └── college-email/* → server/collegeEmail.js + server/gmailWorkers.js
Supabase
├── users (row-level security; badge, role, points and disabled protected by a trigger)
├── public_profiles (view), vendors, menu_items, reviews, meal_splits, split_participants,
│   split_join_requests, conversations, messages, campus_locations, user_addresses
└── college_email_verifications (private, server key only)
```

### 6.6 Values the browser stores
| Key | Where | Purpose |
|---|---|---|
| `theme` | localStorage | Light, dark or auto |
| `fh_vendors` | localStorage | Saved stall list for instant loading |
| `foodhunt_cookie_consent` | localStorage | Cookie notice accepted |
| `fh_install_dismissed_at` | localStorage | Install popup snoozed for 7 days |
| `fh_installed` | localStorage | App already installed, so the popup stays hidden |
| `foodiebot_messages` | **sessionStorage** | FoodieBot chat for one visit only. It used to be in localStorage, and old copies are deleted. |
| Supabase `sb-…-auth-token` | localStorage | Sign-in session, managed by Supabase |

---

## 7. Work done after my session (20 December)

These six commits are on `master` and were **not made by me**. I've read their code and commit messages.

| Commit | What changed |
|---|---|
| `79b6595` Batch 1 fixes, LPU email verification, founder photo, scrollbar hide, docs | **Switched verification back on** (`LPU_VERIFICATION_ON = true`). Cloudflare's send route now passes a mailer. Verification text mentions Junk and Quarantine. New 400×400 founder photo. About uses `justkalesh@gmail.com` and shows the Building It Live email. FoodieBot's knowledge and `index.html` now use `@foodhunt.app`. Root scrollbar hidden, and `touch-action: manipulation` added. Date and time inputs fixed. `.two` grid alignment fixed. `design-preview/` added to `.gitignore`. `CODE_REVIEW_STATUS.md` removed. `README.md`, `CONTEXT.md` and `DESIGN.md` rewritten. |
| `fb122cb` Use cloudflare:sockets for live Gmail SMTP | Added `server/gmailWorkers.js`, a small hand-written email sender that connects to `smtp.gmail.com:465` using Cloudflare's own socket API. It needs no `nodejs_compat`. Tests added. The live send route uses it. |
| `3114067` Remove pages_build_output_dir from wrangler.toml | Keeps Cloudflare using the dashboard's settings and variables rather than `wrangler.toml`. |
| `5413e51` Return 503 and preserve send quota on email errors | Any failed send now gives back the student's daily code. Error status changed from 502 to 503, so Cloudflare doesn't replace the message with its own error page. Quotes around copied `.env` values are stripped. |
| `832bfdf` Time-aware home headline | "What's **breakfast / lunch / a snack / dinner / a late bite** for ₹50?" depending on the hour. Headline sizes and line breaks tuned from 320 px up. |
| `40ac9fe` Docs sync | Docs updated for the Cloudflare email route, GitHub auto-deploy and the queued work. |

According to the updated `CONTEXT.md`:
- **GitHub auto-deploy is reconnected:** `master` goes to Cloudflare project `food-hunt`, with build command `npm run build` and output `dist`.
- **Verification was checked live:** sending returned 200, and verifying returned 409 (the "already used on another account" guard), using the `buildingitlive@gmail.com` account.
- **The test suite is 3 files and 19 tests.** I confirmed all 19 pass.

I'd flag one thing. Verification is **on for everyone** again, but these commits don't fix the delivery problem I found: LPU's filter holding Gmail messages. They only tell students to check Junk and Quarantine. If codes still don't arrive in normal inboxes, students will get stuck at that step. See section 11.

---

## 8. Where things stand now

### Git
| Item | State |
|---|---|
| `master` (local and GitHub) | `40ac9fe`, in sync |
| `redesign` | GitHub has it at `508107c`. It's fully merged into `master`. |
| Tag `before-redesign` | `e03e462`, the old app, **on your computer only** |
| Local branches `backup-batch1`, `backup-ef1baae` | Created after my session, presumably as safety copies |
| Not committed | `design-preview/` (mock-ups, now in `.gitignore`) and this `HANDOVER.md` |

### Live site
- https://food-hunt.app is serving the current `master` build. Its main file is the same as a fresh build of `master`.
- Cloudflare Pages project `food-hunt`, with GitHub auto-deploy reconnected according to the docs.
- Server routes: `/api/chat`, `/api/scan-menu`, `/api/send-push`, `/api/college-email/send` and `/api/college-email/verify`.
- **LPU verification is on.** Signed-out requests get "Sign in again" (401), which shows the feature switch is on.

### Settings each part needs
I've listed names only, never values.

| Where | Names |
|---|---|
| Built into the app (`VITE_*`) | `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, `VITE_FIREBASE_*` (API key, auth domain, project ID, storage bucket, sender ID, app ID, VAPID key) |
| Server only | `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD` |
| Local `.env` | All of the above. Git ignores it. |

### Database
- Migration `008` is applied on live Supabase. You ran it, and verification testing confirmed it.
- `users.aadhaar_verified_at` still exists but nothing uses it.

### Tests and build
- `npx tsc --noEmit` passes, `npx vitest run` passes 19 of 19, and `npx vite build` passes. The main file is about 559 KB, and 47 files are saved for offline use.

---

## 9. How the main flows work now

**First visit.**
1. The orange loading screen shows while the session is checked.
2. Home appears, with stalls from the saved list if there is one.
3. The cookie notice appears at the bottom.
4. The install popup appears: straight away on iPhone, when Chrome offers it, or after 4 seconds on other Android browsers.

**Finding food.**
1. Open Vendors, or Home's "See all".
2. Search or filter, and open a stall.
3. On the Menu tab, tick dishes to see a total, or switch to Reviews.
4. **Split this order** opens Splits with the form filled in. Signing in is required first.

**Splitting.**
1. The host posts a split.
2. Another student taps **Ask to join**. A chat opens with the host, with an Accept/Decline card, and that's when names become visible.
3. Accepting fills the seat.
4. The host taps **Mark as done** afterwards. Expired splits are cleaned up when the list loads.

**Verifying (now on).**
1. Profile, then **Verify with LPU email**.
2. The student enters their address and the server emails a code from the Gmail account.
3. The student enters the code and gets the badge.
4. The badge shows on their profile, split seats and chat.

**Signing out and back in.** Signed out, Inbox and You show sign-in in place. After signing in, that page appears by itself. Signing in from `/login` goes to Home, or to the Admin page for admins. Google sign-in returns to Home. A first Google sign-in asks for name and semester first.

---

## 10. What was tested, and what wasn't

### Tested
- **Every page at 320 to 1440 px** for anything sticking out sideways, in light and dark mode, through an automatic scan and screenshots.
- **The full app with a pretend signed-in admin and fake data**, using a temporary test page that never touched the live database:
  - Joining, withdrawing from, editing and posting splits.
  - Writing a review, accepting a request, sending mentions and deleting a chat.
  - Editing the profile, admin toggles, the menu editor and rewards.
  - Logging out, a wrong password and a disabled account.
- **Dropdowns, sorting, split cards, vendor tabs, the Admin button and the sliding indicators.**
- **Verification** through automated tests, a real Postgres engine for the SQL, and the screens with a pretend server.
- **Gmail login and sending.** Gmail accepted every code.
- **The install popup** by imitating iPhone, iPad, Mac, Android Chrome (accepted and refused), Android Firefox, Instagram, an already-installed app, 3 and 8 days after "Maybe later", and the Capacitor app.
- **The signed-out Inbox and Profile fix** with pretend sign-ins, including a disabled account.
- **The live site after each deploy:** pages, file names and server routes.
- **Your own tests:** you confirmed sign-in and splits work with real accounts.

### Not tested by me
- Real phones, for offline mode, installing and the new install popup.
- Google sign-in end to end, real push notifications, image uploads, menu scanning and a real FoodieBot conversation on the live site.
- Real row-level security with several real accounts.
- **Codes actually reaching a normal LPU inbox.** That was still failing when I stopped.
- The 20 December email sender (`gmailWorkers.js`) beyond reading its code. Its own tests pass.

---

## 11. Known issues and risks

Ordered by how much they matter, in my view.

1. **Verification is live, but delivery to LPU inboxes isn't confirmed.** In my session, two Gmail accounts' emails didn't arrive at all, including one written by hand. If students don't get codes, they'll hit a dead end. Either confirm delivery with several real students, or switch it off again (`server/switches.js`) until Microsoft sign-in or domain email is ready.
2. **The Gmail account doubles as the sender.** Using a personal or studio Gmail for automated emails risks Google limiting that account, and students will see that address. The daily cap is about 500, and the app stops at 450.
3. **Server routes without sign-in checks.** According to `CONTEXT.md`, `/api/send-push` and `/api/scan-menu` don't check who is calling. Anyone could send push notifications or use the Gemini quota. `/api/chat` has no rate limit.
4. **Server keys stored as plain dashboard variables.** In the Cloudflare settings I downloaded, keys like `SUPABASE_SERVICE_ROLE_KEY` were stored as plain variables, not encrypted secrets. Mark them as secrets.
5. **Points don't stick.** Reviews award +5 points from the browser, but the protective trigger (migration 006, extended in 008) reverts that change. Points should be awarded on the server or by a database function.
6. **FoodieBot misses dishes.** `menus.getAll` returns at most 1,000 of about 1,546 items.
7. **The local and live FoodieBot routes differ.** `api/chat.js` uses Route429 with the updated prompt, while `functions/api/chat.js` uses the Gemini SDK with the older prompt and a different model.
8. **The menu scanner drops decimals,** so 45.50 becomes 4550 (noted in `CONTEXT.md`).
9. **A browser call to an admin-only sign-in function.** `mockDatabase.ts` calls `supabase.auth.admin.createUser` from the browser, which can't work with the public key.
10. **The data needs cleaning:** wrong stall photos, a test review, and missing phone numbers, descriptions and map links.
11. **Stale details:**
    - `package.json` `deploy` script uses the old project name `foodhunt101`.
    - Privacy, Terms and `sitemap.xml` need refreshing.
    - `framer-motion` and `firebase-admin` are still listed as dependencies, though the app no longer imports framer-motion.
    - `VendorDashboard.tsx` isn't linked anywhere and still uses Tailwind classes.
    - The "Finding lunch…" loading text isn't time-aware like the headline.
12. **Dependencies:** `npm audit` showed 58 vulnerabilities at the start. Some are probably in build tools only.
13. **Pinch-zoom on the installed app** is still possible. `touch-action: manipulation` only stops double-tap zoom. Blocking zoom completely makes the app harder to use for people who need to zoom, so think about it before doing it.
14. **The rollback tag is only on your computer.** If you want it on GitHub, push `before-redesign`. The old code is also reachable through commit `e03e462`.

---

## 12. My view of the project

### What's strong
- **A real problem, solved well for its audience.** Campus food is a daily need, and the split feature gives Food-Hunt something general food apps don't have: cheaper meals and meeting people.
- **Good foundations.** Supabase with row-level security, a real-time inbox, an offline-first cache, an installable app with push, and Android through Capacitor. That's a lot of capability for a one-person project.
- **A strong identity now.** The signboard style is memorable, fast and readable on cheap phones in sunlight. It's coherent across every page, and one stylesheet is far easier to keep consistent than Tailwind class strings scattered through the code.
- **Performance matters here.** Campus Wi-Fi is slow and phones are mid-range. Halving the JavaScript, saving stalls locally and reducing database requests make a real difference to how fast it feels.

### What's weak
- **Server-side trust is the main gap.** Much of the logic runs in the browser with the public key, such as awarding points, joining splits and creating chats. It relies on database rules that are sometimes missing or that block legitimate actions (points). The verification work shows the better pattern: a small server route that checks the sign-in token and does the protected action with the server key. More actions should follow it.
- **Two copies of every server route** (`api/` for local, `functions/api/` for live) have already drifted apart, as FoodieBot shows. `server/collegeEmail.js` shows the fix: one shared module that both call.
- **The data layer is one 1,500-line file** with a misleading name (`mockDatabase.ts`). Splitting it by area (vendors, splits, chat, users) and renaming it would make it safer to change.
- **Data quality decides how good the app feels.** Wrong photos and test reviews hurt credibility more than any code issue.
- **Verification depends on LPU's mail system,** which isn't in your control.

### What I'd do next, in order
1. **Decide on verification.** Either confirm Gmail delivery with five or more real students, or switch it off and build **Sign in with Microsoft** with the LPU account. That avoids email delivery and daily limits completely. If LPU blocks outside apps, use domain email from `food-hunt.app` instead.
2. **Lock down the server routes:** add sign-in and admin checks to `/api/send-push` and `/api/scan-menu`, add rate limits to `/api/chat`, mark the Cloudflare keys as secrets, and add basic security headers (`public/_headers`).
3. **Move protected actions to the server,** starting with points for reviews and the split join and accept flow.
4. **Merge the two copies of each route,** following the pattern of `server/collegeEmail.js`.
5. **Clean the data** in the admin panel: photos, test review, phone numbers and map links. Fix the 1,000-item menu limit and the scanner's decimals.
6. **Test on real phones**, especially installing, offline use and notifications, on one Android and one iPhone.
7. **Then the "Batch 2" ideas** listed in `CONTEXT.md`: badge alignment, fuzzy search, the photo album on phones, and hiding a join-request chat from the requester until the host accepts.

---

## 13. Reference

### Commands
```powershell
npm run dev
```
```powershell
npx vitest run
```
```powershell
npx tsc --noEmit
```
```powershell
npm run build
```
Manual deploy, if auto-deploy ever stops:
```powershell
npm run build; npx wrangler pages deploy dist --project-name food-hunt --branch master
```

### Feature switch
`server/switches.js` → `LPU_VERIFICATION_ON` (`true` now). Setting it to `false` shows "Work in progress" on the profile and makes the server refuse verification. It needs a deploy to take effect.

### Going back
- **The whole site:** Cloudflare → Workers & Pages → `food-hunt` → Deployments → ⋯ next to an earlier deployment → Rollback.
- **The redesign in code:** undo merge commit `82dae77` with a new commit (`git revert -m 1 82dae77`), then deploy. Later commits build on it, so expect some conflicts.
- **Look at the old app:** `git switch --detach before-redesign`, then come back with `git switch master`.

### Commit list
| Commit | Date | By | Summary |
|---|---|---|---|
| `e03e462` | 7 Dec | before | Last commit of the old app, tagged `before-redesign` |
| `851f302` | 17 Dec | my session | Redesign: new theme across every page |
| `dae8f56` | 17 Dec | my session | Phone layouts, sliding tabs, themed dropdowns, skeleton loading |
| `f6291e9` | 17 Dec | my session | Short footer, anonymous splits, how it works, new About, clearer phone profile |
| `8ab0109` | 17 Dec | my session | Centre the footer credit on phones |
| `c5192a1` | 17 Dec | my session | Shorten the footer copyright line |
| `82d10e0` | 17 Dec | my session | FoodieBot starts a new chat each visit |
| `072ba15` | 17 Dec | my session | LPU email verification instead of Aadhaar |
| `4817a11` | 17 Dec | my session | Send codes from Gmail |
| `f39caf9` | 17 Dec | my session | Install popup for Android and iPhone, daily limit message |
| `1541b6d` | 17 Dec | my session | Say when a code was printed instead of emailed |
| `f020713` | 17 Dec | my session | Reload `.env` edits, log which account sent a code |
| `508107c` | 17 Dec | my session | Pause verification, show "work in progress" |
| `82dae77` | 17 Dec | my session | Merge `redesign` into `master` |
| `b19bf30` | 17 Dec | my session | Keep Gmail code out of the live functions |
| `124cb0f` | 17 Dec | my session | Fix mailer type |
| `52fc841` | 17 Dec | my session | Sign-in in place on Inbox and Profile |
| `79b6595` | 20 Dec | after | Batch 1 fixes, verification on, founder photo, docs |
| `fb122cb` | 20 Dec | after | Gmail through Cloudflare sockets |
| `3114067` | 20 Dec | after | Remove `pages_build_output_dir` |
| `5413e51` | 20 Dec | after | 503 on email errors, keep send quota |
| `832bfdf` | 20 Dec | after | Time-aware home headline |
| `40ac9fe` | 20 Dec | after | Docs sync |

### Other documentation in the repo
- `README.md`: setup and features, rewritten on 20 December.
- `CONTEXT.md`: architecture, decisions, recent changes and the queued Batch 2 to 4 work.
- `DESIGN.md`: the design system and page-by-page styling.
- `migrations/`: database history. `008` is the latest.
