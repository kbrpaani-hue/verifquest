# VerifQuest — VLSI Verification Academy

An offline-first study companion for going from **zero to VLSI verification engineer**.
Built for a 2–3 hour/day plan starting **1 January 2027**, with 8 phases, **27 lessons**, **156 quiz
questions**, **80 flashcards**, a logic-gate lab, a number-base converter, **18 copy-ready
Verilog/SystemVerilog/SVA/UVM snippets**, and a focus timer that logs your study time.

**Live website:** <https://kbrpaani-hue.github.io/verifquest/> — open it from any device (phone, tablet,
laptop), no install and no account needed; it is also installable as a PWA and keeps working offline
after the first visit.

Everything runs locally on your computer — no account, no cloud, no internet required (except when
you open EDA Playground to simulate). A **local profile** (name + badge) is set up on first launch,
an optional **PIN lock** can gate the app on your device, and an optional **cloud sync** can keep
progress in step across devices via your own free Supabase project — see
[Profile, PIN lock & account sync](#profile-pin-lock--account-sync-login). The same app is also
published as an open website on GitHub Pages (see
[Publish the website](#publish-the-website-github-pages)) and as an Android APK.

---

## Quick start

**Windows (easiest):** double-click **`start.bat`**.

It starts a local server at <http://localhost:4173> and opens your browser. Keep the black console
window open while you study; press `Ctrl+C` (or close the window) to stop.

**Or from a terminal, inside this folder:**

```bat
node server.mjs
```

**Or with npm:**

```bat
npm.cmd install        :: only needed once, e.g. after moving the folder without node_modules
npm.cmd run build      :: only needed after changing source files
npm.cmd start          :: = node server.mjs
```

Useful flags / environment variables:

| What | How |
|---|---|
| Don't auto-open the browser | `node server.mjs --no-open` |
| Different port | `set PORT=4180 && node server.mjs` |
| Store progress elsewhere (e.g. USB drive) | `set VQ_DATA_DIR=D:\vq-data && node server.mjs` |
| Live-reload dev mode | `npm.cmd run dev` (Vite dev server; progress is saved in the browser only) |
| Pre-fill cloud sync for a self-hosted build | `set VITE_SUPABASE_URL=https://<project>.supabase.co && set VITE_SUPABASE_ANON_KEY=<anon public key> && npm.cmd run build` (otherwise connect the project in the app — no rebuild needed) |
| Unit tests / lint | `npm.cmd test` · `npm.cmd run lint` |
| End-to-end + accessibility tests | `npm.cmd run build && npm.cmd run test:e2e` (see [Testing](#testing--quality-gates)) |
| Lighthouse (mobile + desktop) | `npm.cmd run lighthouse` |
| Production build | `npm.cmd run build` |

> **Note:** on Windows PowerShell, `npm` is often blocked by the execution policy — use `npm.cmd`.

---

## Android app (APK)

A ready-to-install Android app is included: **`VerifQuest-1.0.0.apk`** (0.84 MB, in this folder).

It is a native WebView app (`com.verifquest.app`) with the entire study app bundled inside — no internet, no
account, **zero Android permissions**.

**Install on your phone**

1. Copy `VerifQuest-1.0.0.apk` to your Android phone (USB cable, Google Drive, WhatsApp to yourself, …).
2. Tap the file → Android asks to allow installs from this source → allow → **Install**.
3. Open **VerifQuest** from your app drawer. Works on Android 10+ (min SDK 29, target SDK 34).

**What works in the APK**

| Feature | Behaviour on Android |
|---|---|
| Lessons, quizzes, flashcards, roadmap, lab, focus timer | Full app, works completely offline |
| First run | Welcome screen asks for a display name + badge (8 to pick from) — local only, no account |
| Progress | Saved privately on the phone (localStorage); sidebar says **Saved on device** |
| Device lock (PIN) | Optional 4–8 digit PIN asked every time the app opens (Settings → Device lock or the Account page); stored only as a salted PBKDF2 hash on the phone, never synced or included in backups |
| Account & sync | Optional email one-time-code sign-in + cloud sync via your own free Supabase project (needs internet; everything else keeps working without it) |
| Copy buttons | Use the Android clipboard |
| Settings → Export backup | Saves `verifquest-backup-YYYY-MM-DD.json` to **Downloads/VerifQuest** |
| Settings → Import backup | Opens Android's file picker |
| Settings → Copy backup / Import from text | Copies the backup as text, or restores from pasted text — handy when moving progress by chat/notes between phone, website and desktop |
| Open EDA Playground / any external link | Opens in your phone's browser |
| Back button | Goes back through the app's pages, then exits |

**Rebuild the APK** (after editing lessons/code):

```bat
npm.cmd run apk                  :: builds web app, then APK → VerifQuest-1.0.0.apk
node android/build-apk.mjs --skip-web   :: reuse existing dist/
```

Requirements: JDK 17+ (installed here) and Android SDK pieces in `%LOCALAPPDATA%\Android\Sdk`:
`platforms\android-34\android.jar` and `build-tools\37.0.0\` (or set `ANDROID_SDK_ROOT`). The build script
installs nothing itself — see the comment at the top of `android/build-apk.mjs`.

The APK is signed with a local release key in `android/keystore/` (created on first build). **Keep that
folder** — Android only installs updates signed with the same key. To bump the version, edit
`versionCode` / `versionName` in `android/app/AndroidManifest.xml` and `version` in `package.json`.

---

## Browser install (PWA)

The web version is an installable PWA, both at <https://kbrpaani-hue.github.io/verifquest/> and when it
is running via `start.bat` / `node server.mjs`. Open it in Chrome or Edge and click the **Install
VerifQuest** icon in the address bar. It then opens in its own window with a desktop/Start-menu
shortcut, and a service worker caches the app shell + fonts so it still opens offline.

On the **public website** there is no local server, so progress is stored in the browser
("Saved in browser"). Use **Settings → Export backup / Import backup** (or **Copy backup / Import from
text**) to move progress between the website, your desktop copy and your phone.

The service worker cache is **`verifquest-v4`**: during install it reads `index.html`, precaches the
hashed JS/CSS bundle plus the fonts and icons, so the very first offline visit already works, and it
deletes hashed `/assets/*` files from older builds whenever a new version activates.

## Publish the website (GitHub Pages)

The public site is served by GitHub Pages from the `gh-pages` branch of
<https://github.com/kbrpaani-hue/verifquest>, at **<https://kbrpaani-hue.github.io/verifquest/>**.
The `main` branch holds the source; `gh-pages` holds only the generated `dist/` build (plus `.nojekyll`).
All asset paths are relative (`vite.config.ts` → `base: './'`), so the same build works at a subpath,
at the site root, on localhost, and inside the APK.

After changing content or code, rebuild and redeploy with:

```bat
npm.cmd run deploy                    :: rebuild + publish dist/ to gh-pages
npm.cmd run deploy -- --skip-build    :: publish the existing dist/ as-is
```

`scripts/deploy-pages.mjs` stages `dist/` in a temp folder, commits it and force-pushes it to
`gh-pages`; GitHub Pages updates within about a minute. It uses the GitHub credential stored in
Windows Credential Manager. To publish to your own fork instead, set
`VQ_PAGES_REMOTE=https://github.com/<you>/<repo>.git` (and optionally `VQ_PAGES_BRANCH`).

**Automatic deploys (GitHub Actions):** `.github/workflows/ci.yml` runs on every push to `main` and
every pull request. The **verify** job installs with `npm ci`, then runs lint → unit tests → build →
all E2E suites (smoke, welcome/profile/PIN/cloud sign-in, PWA/offline, Android bridge mode, axe accessibility) → Lighthouse mobile +
desktop floors. On `main` (or manual *Run workflow*) the **deploy** job then pushes the verified
`dist/` to `gh-pages` using the built-in `GITHUB_TOKEN`, so the live site always matches the latest
green commit. Local `npm run deploy` still works and is what the workflow calls under the hood.

---

## What's inside

| Area | What you get |
|---|---|
| **Dashboard** | Countdown to kickoff (or "Day N"), next lesson, daily goal ring, today's plan checklist, roadmap progress, achievements |
| **Roadmap** | All 8 phases with topics, lesson links, milestones and per-phase progress |
| **Lessons** | 27 in-depth lessons (incl. UVM deep dives, UVM RAL, AXI4 deep dive, serial protocols, SVA & coverage cookbook, interview coding drills, UVM AXI-Lite capstone) with code, tables, callouts, per-lesson notes, auto-saved quiz and completion tracking |
| **Quizzes & Cards** | Mixed challenge (10 random questions across all phases), per-phase practice quizzes (156 questions total, 6 per lesson), 80 flashcards with a mastery box system |
| **Lab & Tools** | Live logic-gate explorer (SVG symbol, truth table, clickable inputs), binary/octal/decimal/hex converter with bit-weight view, searchable library of 18 Verilog/SystemVerilog/SVA/UVM snippets (incl. FIFO/AXI SVA checkers, transaction constraints & coverage, UVM RAL adapter, I2C/SPI/UART) with copy buttons |
| **Focus Timer** | Pomodoro-style timer (15/25/45/60 min focus + short/long breaks), label, sound toggle, runs in background, logs completed sessions |
| **Settings** | Start date (default 2027-01-01), daily goal (default 150 min), theme (**Dark · Silicon Bench** default, or **Light · Drafting Paper**), profile name + badge, account & sync status, device PIN lock, export/import JSON backup, **Copy backup / Import from text**, reset |
| **Sync** | On `localhost`/`127.0.0.1` via `server.mjs`: saved to `data/progress.json`, mirrored to `localStorage`. On the public website: browser storage ("Saved in browser"). In the APK: device storage ("Saved on device"). Optional cloud sync mirrors progress to your own Supabase project when signed in |
| **Account & sync** (`#/login`) | Reachable from the sidebar profile chip, the topbar/mobile avatar, or Settings → Account & sync. Shows the local profile, cloud sync status, sign-in flow, device PIN status, and the 5-minute Supabase setup walkthrough |

Nothing is locked before the start date — you can preview Day 1, read lessons, take quizzes and get
a head start whenever you like.

### Achievements

First Steps, Quiz Rookie, On Fire (3-day streak), Logic Master, RTL Coder, SV Ninja, UVM Explorer,
Protocol Pro, Getting Serious (2h), Ten-Hour Club (10h), Sharpshooter (90%+ accuracy), Card Shark
(20 flashcards mastered).

---

## Curriculum

| Phase | Weeks | Focus | Lessons |
|---|---|---|---|
| 1 · Setup & Orientation | Week 1 | What DV engineers do, tools, first simulation | 1 lesson |
| 2 · Digital Electronics | Weeks 1–3 | Number systems, gates, K-maps, latches/flip-flops, counters, FSMs | 5 lessons |
| 3 · Verilog HDL | Weeks 4–6 | Modules, combinational/sequential coding, testbenches | 3 lessons |
| 4 · SystemVerilog for Verification | Weeks 7–10 | Data types, OOP, constrained random, functional coverage, SVA, deep-dive SVA & coverage | 5 lessons |
| 5 · Verification Methodology | Weeks 11–13 | Testbench architecture, FIFO verification project, scoreboards, regression | 2 lessons |
| 6 · UVM | Weeks 14–19 | UVM core, sequences & scoreboards, environment integration, UVM RAL | 4 lessons |
| 7 · Protocols & Assertions | Weeks 20–24 | APB, AXI4 deep dive, SPI/UART/I2C deep dive, protocol SVA & coverage cookbook | 4 lessons |
| 8 · Career & Interviews | Ongoing | Theory, interview coding drills, portfolio, UVM AXI-Lite capstone | 3 lessons |

Companion notes live one folder up: `roadmap-vlsi-verification.md`, `lesson-01-digital-foundations.md`
and `week-01-plan.md`.

---

## How progress is stored

```
data/progress.json      ← source of truth while running via server.mjs (written ~0.35 s after each change)
localStorage            ← mirror in the browser, used automatically if the disk API is unreachable
```

Which storage is used is decided at runtime from the page's hostname and environment:

| Where the app runs | Storage | Sidebar pill |
|---|---|---|
| `server.mjs` / `start.bat` on `localhost` / `127.0.0.1` (browser, incl. installed PWA) | Disk API + `localStorage` mirror | **Saved to disk** |
| Public website (`kbrpaani-hue.github.io`), dev server, any other static host | `localStorage` only — no `/api/progress` request is made | **Saved in browser** |
| Android APK (WebView with the `VerifQuestAndroid` bridge) | `localStorage` on the phone — no disk-API probe at all | **Saved on device** |

- On load under `server.mjs`, the app compares the `updatedAt` timestamp of disk and browser copies and keeps the newer one.
- **Settings → Your data** shows whether you are synced to disk or saved in the browser/device only.
- Use **Export backup** (file) or **Copy backup** (text) in Settings to move progress between the phone,
  the public website and the desktop app — **Import backup** / **Import from text** restores it.
- Use **Export backup** regularly if you switch between `server.mjs` and the dev server, since
  `npm run dev` (port 5173) cannot reach the API on port 4173 and stores data in the browser only.
- **Reset** returns lessons, notes, quiz/flashcard history, sessions, checklist tasks and preferences to
  defaults. Your profile (name + badge), device PIN lock and connected cloud account stay.
- An error boundary wraps the app, so an unexpected rendering error shows a friendly recovery screen
  (reload, or reset local data) instead of a blank page.

You can edit `data/progress.json` by hand if you ever need to, but the app sanitises incoming data:
unknown fields are dropped, out-of-range values are clamped; `profile` is trimmed/capped at 40 characters
and its badge must be one of the 8 known ids.

### Browser-side keys (not all of these are progress)

| Key | What it holds | Synced / exported? |
|---|---|---|
| `verifquest:progress:v1` | Study progress incl. `profile { name, avatar, onboarded }` | Yes — mirrored to `progress.json` on desktop and included in backups |
| `verifquest:lock:v1` | Device PIN record: `{ version, salt, hash, iterations }` (PBKDF2-SHA-256, 120,000 iterations, random 16-byte salt) | **Never** — device-only, not in backups or cloud sync |
| `verifquest:cloud:config:v1` | Connected Supabase project `{ url, anonKey }` | **Never** — stays in this browser |
| `verifquest:cloud:session:v1` | Signed-in session `{ accessToken, refreshToken, expiresAt, email, userId }` | **Never** — stays in this browser |

`server.mjs` only persists the `profile` part of the login features inside `progress.json`; PIN hashes
and cloud tokens never reach the disk API.

---

## Profile, PIN lock & account sync (login)

All three are **optional** and layered on top of the offline-first app. VerifQuest runs no accounts
server of its own, so none of them is needed to study.

### 1. Welcome screen & local profile

- On the **first launch of a brand-new profile**, VerifQuest shows a full-screen welcome card: pick a
  display name (optional — blank becomes **Guest**) and one of 8 badges (Silicon chip, Bug hunter,
  Waveform, Rocket, Target, Scholar, Radar, Atom). No account, password or network is involved.
- Saving creates `profile: { name, avatar, onboarded: true }` in your progress. The welcome screen
  never appears again on that device.
- **Older saves from before profiles existed** (no `profile` field) are treated as already onboarded
  and open straight to the dashboard as **Engineer** with the chip badge.
- Change the name/badge any time in **Settings → Profile**. **Reset** keeps them.
- The sidebar profile chip, the topbar/mobile avatar and the Account page all show the current badge
  and name. On the public website the profile lives in browser storage; on desktop it is saved in
  `data/progress.json`; in the APK it stays on the phone.

### 2. Device PIN lock

- Add it in **Settings → Device lock (PIN)** or from the **Account** page: choose a 4–8 digit PIN,
  confirm it, and **Turn on PIN lock**. With a PIN set, the topbar gains a **Lock now** button, and
  the app opens on the lock screen **every time it is opened or reloaded**.
- The PIN is stored only as a random salt + **PBKDF2-SHA-256** hash (120,000 iterations, 32-byte
  derived key) in this browser's `localStorage` under `verifquest:lock:v1`. It is never written to
  `data/progress.json`, backups/exports, or cloud sync.
- Wrong PINs show `Incorrect PIN. N attempts left…`; after **5 failed attempts** the form pauses for
  **10 seconds** (`Wait 10s`). A reload clears that short in-memory pause. Correct PIN unlocks.
- **Forgot PIN?** on the lock screen explains that the PIN only gates the app on this device (it is
  not disk encryption) and offers **Clear PIN & unlock** — lessons, notes and cloud sign-in are kept.
  You can set a new PIN afterwards.
- **Change PIN** and **Remove PIN** both require the current PIN.
- The PIN needs the Web Crypto API: localhost, HTTPS and the Android WebView all qualify. Over plain
  HTTP on a LAN address the Settings card explains that a PIN cannot be used there.

### 3. Optional cloud sync + email sign-in (bring your own Supabase)

Cloud sync uses **your own free Supabase project** over its plain HTTPS REST API (no SDK). The app
never talks to a VerifQuest server. To connect one:

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor → New query**, run the schema shown in the app's walkthrough (Account page → *How
   to set it up*). It creates `public.progress` (`user_id`, `state jsonb`, `updated_at`) with
   row-level security so each user can only read/write their own row:

   ```sql
   create table if not exists public.progress (
     user_id uuid primary key references auth.users (id) on delete cascade,
     state jsonb not null,
     updated_at timestamptz not null default now()
   );
   alter table public.progress enable row level security;
   create policy "read own progress" on public.progress for select using (auth.uid() = user_id);
   create policy "insert own progress" on public.progress for insert with check (auth.uid() = user_id);
   create policy "update own progress" on public.progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
   ```

3. In **Project Settings → API**, copy the **Project URL** and the **anon public** key into **Account &
   sync → Connect project**. (Never paste a `service_role` key — the anon public key is the one meant
   for clients; RLS protects the data.) Alternatively bake defaults into a self-hosted build with
   `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.
4. Enter your email on the Account page → Supabase emails a one-time numeric code (`POST /auth/v1/otp`)
   → type it in (`POST /auth/v1/verify`). No passwords are stored.

How sync behaves once signed in:

- **Pull, merge, push.** On sign-in/reload the app fetches your row (`GET /rest/v1/progress`). If the
  cloud copy is missing, local progress is pushed. If this device is empty (fresh install) it adopts
  the cloud copy. Otherwise the copy with the newer `updatedAt` wins. Local changes are pushed about
  1.5 s after they happen; **Sync now** forces a round trip.
- **Sessions** renew automatically before the access token expires (refresh-token grant). A rejected
  refresh token (4xx) signs you out with a `Your session expired` message on the sign-in form;
  network errors keep the session and retry (every 15 s and when the browser comes back online).
- **Sign out** revokes the token, clears the local session, and leaves your local progress + project
  connection in place. **Disconnect project** removes the connection and session too.
- Status is visible in the sidebar profile chip (`Sign in & sync`, `Sign in to sync`, `Syncing…`,
  `Cloud synced`, `Offline — retrying`, `Sync problem`) and on the Account page. Errors are shown in
  plain language (`Sync problem`, `database unavailable`, rate-limit hints, invalid/expired code, …).
- **Local-first always wins for availability:** if the cloud is off or misconfigured, every study
  feature keeps saving locally exactly as before.

---

## Project structure

```
verifquest/
├─ start.bat                one-click launcher (builds if needed, starts server, opens browser)
├─ server.mjs               zero-dependency Node server: static dist/ + /api/progress → data/progress.json
├─ scripts/deploy-pages.mjs npm run deploy — publishes dist/ to GitHub Pages (gh-pages branch)
├─ scripts/lighthouse-audit.mjs  npm run lighthouse — seeds an onboarded profile over CDP, then audits the dashboard on mobile + desktop against dist/ (or VQ_LIGHTHOUSE_URL)
├─ tests/e2e/               raw-CDP end-to-end suites (smoke, auth, pwa, native, a11y, live, run.mjs)
├─ .github/workflows/ci.yml CI: lint → unit → build → E2E → Lighthouse, then deploy gh-pages on main
├─ VerifQuest-1.0.0.apk     signed Android app (built by android/build-apk.mjs)
├─ android/
│  ├─ build-apk.mjs         APK pipeline: web build → aapt2 → javac → d8 → jar → zipalign → apksigner
│  ├─ app/
│  │  ├─ AndroidManifest.xml
│  │  ├─ java/com/verifquest/app/MainActivity.java   WebView shell, asset server, JS bridge, file picker
│  │  ├─ res/               app icon (adaptive + PNG mipmaps), theme, strings
│  │  └─ assets/www/        staged copy of dist/ (generated)
│  ├─ keystore/             release signing key (created on first build — keep it!)
│  └─ build/                intermediate outputs
├─ public/
│  ├─ icons/                app icon — chip + check mark (SVG + PNGs for PWA/Android)
│  ├─ fonts/                self-hosted offline typefaces (IBM Plex Sans, Space Grotesk, JetBrains Mono)
│  ├─ manifest.webmanifest  PWA manifest
│  └─ sw.js                 service worker v4 (install-time precache of hashed JS/CSS + fonts + icons, stale cache/asset purge)
├─ data/progress.json       your saved progress (created on first run)
├─ index.html
├─ src/
│  ├─ main.tsx, App.tsx     entry point, hash router, service-worker registration
│  ├─ types.ts              shared data model
│  ├─ state/
│  │  ├─ ProgressContext.tsx  progress state (incl. profile), persistence, disk sync, import/export
│  │  ├─ LockContext.tsx      device PIN lock state (PBKDF2 verify, lock/unlock, reset lock)
│  │  ├─ CloudContext.tsx     optional Supabase session, debounced pull/merge/push sync, retry
│  │  └─ TimerContext.tsx     focus timer (drift-free, runs app-wide)
│  ├─ lib/
│  │  ├─ logic.ts (+ test)    gates, base conversion, date/streak helpers
│  │  ├─ stats.ts (+ test)    derived stats
│  │  ├─ profile.ts           avatar ids/labels + name/avatar sanitizers
│  │  ├─ lock.ts              PBKDF2-SHA-256 PIN hashing + localStorage lock record (Web Crypto)
│  │  ├─ cloud.ts             Supabase REST client (OTP, refresh, logout, progress pull/push, merge policy)
│  │  ├─ auth.test.ts         unit tests for profile, PIN and cloud helpers
│  │  ├─ achievements.ts      achievement definitions
│  │  ├─ phase.ts             phase tint helpers (accessible chip colours per phase)
│  │  ├─ native.ts            bridge to the Android app (clipboard, backup export)
│  │  └─ router.ts            tiny hash router (includes #/login)
│  ├─ data/
│  │  ├─ phases.ts, weekPlan.ts, flashcards.ts, snippets.ts
│  │  ├─ lessons/phase01.ts, phase23.ts, phase47.ts, deepdive-{foundation,uvm,protocols,career}.ts
│  │  ├─ content.test.ts      integrity test: 27 lessons, 156 questions, 80 cards, 18 snippets, unique IDs
│  │  └─ index.ts             curriculum aggregator
│  ├─ components/           Layout, Blocks, CodeBlock, QuizRunner, ProgressRing, RichText, ErrorBoundary,
│  │                        Avatar (+ AvatarPicker), ProfileEditor, PinManager
│  ├─ pages/                Dashboard, Roadmap, Lessons, LessonDetail, Practice, Lab, Focus, Login (Account & sync),
│  │                        WelcomeScreen, LockScreen, Settings
│  └─ styles/               CSS partials (fonts + metric-matched fallbacks, tokens, layout, pages, learn, practice, lab, focus, settings, auth)
└─ dist/                    production build served by server.mjs
```

Tech: **Vite + React 19 + TypeScript** (strict), `lucide-react` icons, hand-written CSS. Dev tooling:
Vitest, oxlint, axe-core, Lighthouse and the dependency-free CDP E2E harness.

**Design — "Silicon Bench" (ECE / VLSI instrument theme):** a deep-navy PCB substrate with a grid
backplane, signal-cyan (`#22d3ee`) and copper (`#f6b95a`) accents, LED-bus progress bars, notched
instrument panels and mono micro-labels. The default **Dark · Silicon Bench** theme looks like a
benchtop logic analyser; **Light · Drafting Paper** is a datasheet/blueprint variant. Typography is
self-hosted for offline use (IBM Plex Sans, Space Grotesk, JetBrains Mono in `public/fonts/`, SIL OFL).
All artwork (hero PCB/die circuit, brand chip mark, app icons) is inline SVG.

---

## Testing & quality gates

Every suite runs locally and in GitHub Actions (`.github/workflows/ci.yml`). Run `npm.cmd run build`
first so the E2E suites test the current production bundle in `dist/`.

| Command | What it checks |
|---|---|
| `npm.cmd test` | Vitest — study logic (`logic.ts`, `stats.ts`), auth helpers (`auth.test.ts`: profile sanitising, PBKDF2 PIN hash/verify + lock record validation, cloud merge policy + URL/email normalisers + error mapping) **and** content integrity (`content.test.ts`: 27 lessons, contiguous orders, 156 quiz questions with valid answer indexes, 80 flashcards, 18 snippets, unique IDs, all phases covered). 45 tests. |
| `npm.cmd run lint` | oxlint over `src`, `scripts`, `tests` with `--deny-warnings`. |
| `npm.cmd run build` | `tsc --noEmit` (strict TypeScript 7) + Vite production bundle. |
| `npm.cmd run test:e2e` | All local E2E suites below, sequentially, with a PASS/FAIL summary. `--only smoke,pwa` runs a subset. |
| `npm.cmd run test:a11y` | Just the axe-core accessibility audit (also part of `test:e2e`). |
| `npm.cmd run test:e2e -- --live` | Everything above **plus** `tests/e2e/live.mjs`, which verifies the deployed GitHub Pages site (or `VQ_SITE_URL=https://…`). |
| `npm.cmd run lighthouse` | Lighthouse mobile + desktop against `dist/` served with gzip on a static host; fails if a category is below its floor. Set `VQ_LIGHTHOUSE_URL=https://kbrpaani-hue.github.io/verifquest/` to audit the live HTTPS site (HTTPS-only audits are enforced in that mode). |

**E2E suites** (`tests/e2e/`, raw Chrome DevTools Protocol over Node 24's built-in WebSocket/fetch —
no Playwright/Puppeteer dependency; Chrome/Chromium/Edge is auto-detected, override with `CHROME_PATH`):

| Suite | Checks |
|---|---|
| `smoke.mjs` (59 checks) | Boots `server.mjs` with a throwaway `VQ_DATA_DIR`: first-run welcome gate (name + badge) and `data/progress.json` profile persistence, 27 lesson cards, 156 quiz questions across quizzes, 80-card flashcard deck, theme toggle, Settings copy-backup / paste-import (incl. invalid input rejection), `data/progress.json` disk sync, mobile layout, all 27 lesson pages with no horizontal overflow, clean console/network. |
| `auth.mjs` (53 checks) | Welcome gate → local profile, Settings profile editor, PIN setup validation + hashed storage (no plaintext PIN in `localStorage` or progress), reload lock, wrong-PIN counter, 5-attempt cooldown, correct unlock, Lock now + Forgot PIN reset, Change/Remove PIN, Account page connect validation + setup walkthrough SQL, **mocked Supabase REST** (injected `window.fetch` stub — no network): email OTP send/verify, invalid code + rate-limit handling, first pull/push with the user JWT, newer-cloud pull, local-change push, network + 500 error states, sign out, disconnect, token refresh across reload, rejected refresh, legacy saves without a profile. |
| `pwa.mjs` (15 checks) | Serves `dist/` as a plain static host (no `/api`): manifest + icons, service worker active with only `verifquest-v4`, install-time precache contains the current hashed JS/CSS and fonts, first-visit welcome → onboard → offline reload, deep-dive lesson offline, and **no `/api/progress` request** from a static host. |
| `native.mjs` (20 checks) | Emulates the Android WebView (`window.VerifQuestAndroid` bridge + asset server): first-run welcome, "Saved on device", clipboard/export via the bridge, paste-import, mobile overflow on 10 routes (incl. `#/login`), clean console. |
| `a11y.mjs` (50 checks) | axe-core across **50 audits** — Welcome gate, 14 routes in both themes on desktop (dashboard, lessons, normal + deep-dive lessons, practice, 3 lab tabs, focus, roadmap, account & sync, settings), Settings paste panel, Focus running, Account page walkthrough expanded, and the lock screen (dark, light, wrong-PIN error), plus 6 routes on mobile in both themes — with **0 violation nodes** in total. Writes `vq-a11y-report.json` to the OS temp folder. |
| `live.mjs` | Fresh-profile run against the live site: welcome gate → profile → dashboard, reload persistence, SW v4 + scope, 27 lessons, UVM RAL deep dive, snippets, 80 flashcards, roadmap RAL + capstone, paste-import round trip, session-2 fresh-profile welcome then offline reload, zero 4xx/console errors. |

**Latest local results (before publishing this revision):**

- Lighthouse (gzip static host, same conditions as GitHub Pages): **mobile 100 / 100 / 100 / 100**,
  **desktop 100 / 100 / 100 / 100** (Performance / Accessibility / Best Practices / SEO); mobile
  FCP 0.6 s · LCP 0.6 s · TBT 10 ms · CLS 0; desktop FCP 0.2 s · LCP 0.2 s · TBT 0 ms · CLS 0.
- Performance details that keep it there: fonts are preloaded and paired with metric-matched
  fallback `@font-face`s (`src/styles/fonts.css`) so swapping to the web fonts does not reflow text
  (CLS stays 0), and static-host mode starts `ready` on the first render so the loading card never
  flashes before the real page. The Lighthouse script seeds an onboarded local profile over CDP
  (with `disableStorageReset: true`) so it audits the dashboard, not the first-run welcome gate.
- `npm test` 45/45 · `npm run lint` clean · E2E 5/5 suites (59 + 53 + 15 + 20 + 50 checks) · axe 0 nodes.

CI floors in `scripts/lighthouse-audit.mjs`: mobile Performance ≥ 90, desktop ≥ 95, Accessibility
100, Best Practices ≥ 95, SEO ≥ 95. Reports (JSON + HTML) and the axe report are uploaded as CI
artifacts; locally they are written to the OS temp folder (`vq-lighthouse/`, `vq-a11y-report.json`).

---

## Editing content

- Lessons: `src/data/lessons/phase*.ts` — blocks are plain objects (`h`, `p`, `list`, `code`, `table`,
  `callout`, `compare`); inline **bold**, *italic* and `` `code` `` work in text blocks.
- Quizzes: each lesson carries its own `quiz` array (`q`, `options`, `answer` index, `explain`).
- Flashcards / snippets / phases / Week 1 plan live in their own files under `src/data/`.
- After editing, run `npm.cmd run build` (or `npm.cmd run dev` to preview live).

## Troubleshooting

| Problem | Fix |
|---|---|
| `'npm' is not recognized` / blocked in PowerShell | Use `npm.cmd` instead of `npm` |
| Port 4173 already in use | VerifQuest is probably already running — open <http://localhost:4173>, or `set PORT=4180 && node server.mjs` |
| "dist/index.html was not found" | Run `npm.cmd run build` once, or just use `start.bat` |
| Sidebar says "Saved in browser" | You are on the public website, the dev server, or opened `dist/index.html` directly. Launch via `start.bat` / `node server.mjs` for disk sync |
| Lost progress after clearing browser data | Restore from `data/progress.json` (Import backup) or re-import an exported JSON backup |
| Phone blocks the APK ("Install unknown apps") | Allow installs from the app you opened it with (Files, Chrome, Drive) — standard for apps outside the Play Store |
| "App not installed" when updating the APK | The old copy was signed with a different key. Uninstall VerifQuest first, or always rebuild with the same `android/keystore/` |
| APK build says build-tools / android.jar not found | Install the SDK pieces listed in *Android app (APK)* or set `ANDROID_SDK_ROOT` |

---

*VerifQuest v1.0 — "The design engineer writes the RTL. You write the testbench that tries to break it."* 
