# Daily Grind

Local-first workout tracker with AI-generated training plans, cloud sync, and Stripe subscriptions. Built with React + TypeScript (Vite), Vercel serverless API, Supabase (Postgres + auth).

A Flutter phone app that shares the same backend, data and sync rules lives in [`mobile/`](mobile/README.md).

## Prerequisites

- **Node.js 24** (Vercel, the Docker stack and CI all run Node 24; Vitest 5 needs 22.12 or newer; `node -v` to verify)
- **Vercel account** — for running the API locally and deploying
- **Supabase project** — auth (Google OAuth + email/password must be enabled in the Supabase dashboard)
- **Stripe account** — for subscription billing
- **Google Gemini API key** — AI plan generation for every plan (Free is Gemini only); Anthropic and OpenAI keys are optional extras for Pro

## Run

```bash
npm install
```

**Terminal 1 — API (Vercel serverless, port 3000):**
```bash
npx vercel dev --listen 3010
```

**Terminal 2 — Frontend (Vite, port 5180):**
```bash
npm run dev
```

Open the app at `http://localhost:5180`.

> **First time?** Copy `.env.example` to `.env.local` and fill in all required values before starting. See [Environment Variables](#environment-variables) below.

## Scripts

- `npm run dev`: start Vite dev server
- `npm run build`: type-check and build
- `npm run test`: run Vitest suites
- `npm run test:watch`: run Vitest in watch mode
- `npm run qa:check`: run TypeScript type-check only
- `npm run lint`: run ESLint across the codebase

## Architecture

- `application/`: use-case services and pure state transitions
- `interfaces/`: repository contracts (ports)
- `infrastructure/`: localStorage/cloud repository adapters
- `features/`: UI feature modules (state hooks + components)
  - `app-shell/`: Dashboard layout, workout grid, keyboard shortcuts
  - `auth/`: Supabase auth — Google OAuth + email/password (sign-in, sign-up, password reset)
  - `billing/`: Stripe subscription hook (`useSubscription`)
  - `feedback/`: Toast notifications and confirm dialogs
  - `landing/`: Marketing landing page (shown when not signed in) — email/password form + Google OAuth
  - `onboarding/`: AI plan generation wizard (shown on first login)
  - `plans/`: Plans state and editor (group sessions into named plans)
  - `qa/`: Smoke panel (accessible at `/?qa=1` in dev)
  - `settings/`: Settings page (templates, sync, plan/billing, reminders, appearance, data)
  - `sync/`: Cloud sync state and UI
  - `templates/`: Template editor
  - `theme/`, `weight-reminder/`, `workout/`: supporting features
- `components/`: shared UI components
- `api/`: Vercel serverless handlers

Application logic depends on repository interfaces; storage details stay in infrastructure adapters.

## Features

- **iPhone-first shell** — below 768 px the app has a bottom tab bar (Today, Plan, Progress, You). Today shows the day's session with one Start button, and Start opens the workout full screen (the browser or PWA back gesture closes it). From 768 px up the original desktop dashboard is unchanged
- **Set logging and guided workout** — on a phone, Start opens a guided view: one exercise at a time with kg and reps steppers, a "Last time" line from your previous session, and an automatic rest countdown (default 90 s, adjustable in You → Rest between sets). Logged sets live inside each exercise (`sets`), so no database migration; the Checklist button switches to the original list view
- **Progress tab** — on a phone, Progress shows this week against the plan and the last 8 weeks, the body-weight chart, and a Strength list built from the logged sets (personal best per exercise, a trend line, and the recent sessions). "All days" opens the original day list. The desktop History page is unchanged
- **Language and theme** — English by default, Portuguese (pt-BR) from You → Language; the choice is stored on the device (`dg-lang`), with no auto-detection. The default theme is dark; a saved Light, Dark or System choice is always respected
- **AI onboarding** — wizard on first login generates a personalised training plan with AI (Gemini by default; Pro can choose Claude or ChatGPT); questions cover goal, experience, days/week, equipment, session duration, and optional body-focus areas (multi-select: chest, back, shoulders, arms, core, legs, glutes, full body, cardio)
- **Regenerate plan** — Settings → AI Plan → Regenerate reruns the wizard at any time
- **Custom session types** — add, rename, and delete session types from the template editor
- **Plans** — group sessions into named plans; activate a plan to filter the header session dropdown; sessions are shared across plans
- **Timers** — per-section stopwatch with auto-scroll; running state persists when navigating to Settings and back
- **Friday weight check** — configurable banner shown on Fridays between midnight and a target time
- **Duplicate notes/weight** — one-tap copy of the previous day's notes and body weight
- **Cloud sync** — automatic; syncs workout data, templates, plans and preferences across devices through Postgres (free today; planned limits are in `docs/NEXT_PHASES_README.md`)
- **Conflict resolution** — manual keep-local / keep-cloud picker when sync detects diverged data
- **Restore points** — pre-sync snapshots with rollback support
- **Landing page** — marketing page shown to unauthenticated visitors; supports Google OAuth and email/password sign-in, sign-up (with email confirmation flow), and password reset (with in-app set-password screen)
- **Subscription** — Stripe-backed Pro plan; free users get local-only access
- **Account deletion** — permanently deletes the auth account (and with it all Postgres data) and the Stripe customer record

## User Flow

1. **Not signed in** → Landing page (`features/landing/`) with email/password form + Google OAuth
2. **First login** → Onboarding wizard: goal, experience, days/week, equipment, duration, optional body focus → AI generates a personalised training plan → saved as templates
3. **Dashboard** → Daily workout tracking (warm-up + main session, timers, notes, progress)
4. **Settings** → Templates, plans, sync, plan/billing, reminders, appearance, delete account (there is no export/import: data moves by sync)

## Storage

localStorage keys:
- Workout data: `daily-workout-tracker:v2`
- Templates: `daily-workout-tracker:templates:v1`
- Plans: `daily-workout-tracker:plans:v1`
- Active plan: `daily-workout-tracker:active-plan:v1`
- Sync settings: `daily-workout-tracker:sync-settings:v1`
- Sync restore points: `daily-workout-tracker:sync-restore-points:v1`
- Weight reminder: `daily-workout-tracker:weight-reminder`
- Onboarding complete: `daily-workout-tracker:onboarded:v1`

## API Routes

| Route | Method | Auth | Description |
|-------|--------|------|-------------|
| `/api/generate-plan` | POST | Required | Generates training templates with the user's AI provider (Gemini by default; the model id can be overridden with `AI_MODEL_GOOGLE` / `AI_MODEL_ANTHROPIC` / `AI_MODEL_OPENAI`). Rate-limited per plan, counted in Postgres (`rate_events`): Free 1 per rolling day, Pro 10 per rolling hour; plus a short per-IP burst limit in memory. |
| `/api/subscription` | GET | Required | Returns the current plan and subscription status (table `subscriptions` in Postgres). |
| `/api/create-checkout-session` | POST | Required | Creates Stripe Checkout session, returns redirect URL. |
| `/api/billing-portal` | POST | Required | Creates Stripe Customer Portal session, returns redirect URL. A store-billed subscription gets 409 with where to manage it. `/api/create-checkout-session` likewise refuses someone already subscribed through a store. |
| `/api/stripe-webhook` | POST | Stripe signature | Handles `checkout.session.completed`, `customer.subscription.updated/deleted`. Updates the `subscriptions` table; processed event ids are kept in `stripe_events` so retries are not applied twice. |
| `/api/store-purchase` | POST | Required | After a purchase or restore in the App Store / Google Play, the app sends the transaction id or purchase token. The server asks the store what it is, checks it belongs to the caller (Apple `appAccountToken` / Google `obfuscatedAccountId`), refuses double billing with Stripe, records it in `subscriptions` (`billing_source` = `apple` or `google`) and returns the subscription. 503 until store billing is configured. See `docs/MOBILE_STORE_BILLING.md`. |
| `/api/store-notifications` | POST | Shared secret in the URL | App Store Server Notifications V2 and Google real-time developer notifications. Only a nudge: the purchase is re-read from the store and that state is applied, so a forged message changes nothing. |
| `/api/apple-token` | POST | Required | After a person signs in with Apple in the iPhone app, the app sends the one-time authorization code. The server trades it for a refresh token and keeps it (server-only table `apple_auth_tokens`) solely so it can revoke it when the account is deleted. 503 until configured. See `docs/SIGN_IN_WITH_APPLE.md`. |
| `/api/delete-account` | DELETE | Required | Deletes the Stripe customer and the Supabase auth account (which removes all of the user's Postgres data). If the account signed in with Apple it first revokes Apple's access, using a fresh `appleAuthorizationCode` from the body when the app sends one (otherwise the token stored at sign-in). |

## Subscription Model

| | Free (£0) | Pro (£1.99 / month) |
|---|---|---|
| Workout tracking, templates, plans | yes, on the device | yes |
| Templates / plans in the cloud | 5 / 20 | 200 / 100 |
| Workout days in the cloud | 1,000 | 5,000 |
| Cloud sync | one sync every 30 days, started by you; the first sync on a new device runs on its own but only downloads | automatic, no limit |
| History kept in the cloud | the last 7 days (older days stay on the device) | everything, up to the day limit |
| AI plan generation | 1 per rolling day, Gemini | 10 per rolling hour, choice of Gemini / Claude / ChatGPT |

- The facts shown to people live in `application/plans/planCatalog.ts` (landing page, Settings, upgrade prompts); the enforced numbers live in `api/_lib/planLimits.ts` (AI) and the `*_plan_row_limits` and `*_sync_allowance` migrations. A test keeps the TypeScript ones equal.
- The Free cap of 5 templates means five of your own sessions: the app ships no built-in sessions, so a new account starts with none.
- **If Pro ends, nothing is deleted.** Everything stays on the device and in the cloud and can still be edited; the account just cannot add beyond the Free limits until it upgrades or deletes something.
- Upgrade prompts appear where a limit is met: the plan-generation message, the storage-limit notice, the used monthly sync, and the locked AI providers.
- Subscription state is stored in Postgres (table `subscriptions`, one row per user; the Stripe customer id on that row is how the webhook finds the user). Only the server writes it, with the service-role key; a user can read their own row. What is charged is the Stripe Price behind `STRIPE_PRO_PRICE_ID`.
- **Two ways to pay.** Stripe on the web, and the App Store / Google Play in the mobile app. `subscriptions.billing_source` says which one bills the account (`stripe`, `apple`, `google`), and decides where it is managed. Only one can be active at a time. Store billing is built but off until configured: [`docs/MOBILE_STORE_BILLING.md`](docs/MOBILE_STORE_BILLING.md).

## Mobile app

[`mobile/`](mobile/README.md) is a Flutter client (Android and iOS) for the same accounts. It keeps its data in SQLite on the phone and syncs to the same Postgres tables with the same three-way merge, so a person can use the web and the phone on one account. To make sure the two never disagree about hashing, merging, sanitising or wording, the web generates golden fixtures that the Dart tests replay: [`contract/`](contract/README.md). A change to sync, hashing or sanitising has to land in the web code, the Dart code and the fixtures together. Buying Pro in the app goes through the stores: [`docs/MOBILE_STORE_BILLING.md`](docs/MOBILE_STORE_BILLING.md).

## Authentication

- Client auth: Supabase — Google OAuth + email/password (`signInWithPassword`, `signUp`, `resetPasswordForEmail`); the iPhone app also offers Sign in with Apple (native, via `signInWithIdToken`)
- API auth: local JWT verification via `jose` (HS256, `audience: "authenticated"`, issuer from `SUPABASE_URL`)
- Stripe webhook: HMAC-SHA256 signature verification (no Supabase JWT)

## Environment Variables

### Client runtime (`.env.local`, exposed as `VITE_*`)

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_SUPABASE_REDIRECT_URL`

### API runtime (Vercel project env for `/api/*` handlers)

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_JWT_SECRET` — found in Supabase → Project Settings → API → JWT Secret; used to verify tokens in every API handler
- `SUPABASE_SERVICE_ROLE_KEY` — required for account deletion (`/api/delete-account`)
- `GOOGLE_GENERATIVE_AI_API_KEY` — the Free plan's AI provider (required)
- Optional, Pro-only providers: `AI_EXTRA_PROVIDERS` (for example `anthropic,openai`) together with `ANTHROPIC_API_KEY` and/or `OPENAI_API_KEY`. A listed provider is offered only when its key is set
- Optional: `AI_MODEL_GOOGLE`, `AI_MODEL_ANTHROPIC`, `AI_MODEL_OPENAI` — replace a provider's default model (for example when Google retires one)
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET` — from Stripe dashboard after registering the webhook endpoint
- `STRIPE_PRO_PRICE_ID` — price ID of the Pro subscription product in Stripe
- Optional, store billing (off until set; a store is enabled when `STORE_PRO_PRODUCT_IDS` and that store's own variables are all present): `STORE_PRO_PRODUCT_IDS`, `STORE_WEBHOOK_SECRET`, `APPLE_IAP_KEY_ID`, `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_PRIVATE_KEY`, `APPLE_BUNDLE_ID`, `GOOGLE_PLAY_PACKAGE_NAME`, `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`. What each is and where to find it: [`docs/MOBILE_STORE_BILLING.md`](docs/MOBILE_STORE_BILLING.md)
- Optional, Sign in with Apple (revocation on account deletion; off until set): `APPLE_SIGNIN_TEAM_ID`, `APPLE_SIGNIN_KEY_ID`, `APPLE_SIGNIN_PRIVATE_KEY` and `APPLE_BUNDLE_ID` (shared with store billing): [`docs/SIGN_IN_WITH_APPLE.md`](docs/SIGN_IN_WITH_APPLE.md)
- Optional: `CORS_ALLOWED_ORIGINS` — comma-separated list of additional allowed origins
- Auto-set by Vercel (no action needed): `VERCEL_URL`, `VERCEL_PROJECT_PRODUCTION_URL` — used for CORS origin allowlist

### Never store in local env files

- `SUPABASE_SERVICE_ROLE_KEY` — server-only; if leaked it bypasses all auth
- `SUPABASE_SECRET_KEY`
- `VERCEL_OIDC_TOKEN`
- `POSTGRES_*`

Rotation policy: rotate privileged secrets immediately if exposed; remove from scopes that don't need them.

## Local stack (Docker, works offline)

Everything the app talks to runs in one Docker Compose project, `galioni-gym-dev`. Nothing starts on its own
(`restart: "no"`); you start and stop it explicitly. Requires Docker Desktop. The first `up` pulls any missing images
and runs `npm ci` inside the container, so it needs a network once.

```bash
npm run gym:init              # once: writes .env.local with generated, local-only secrets
                              #       (your previous .env.local is kept as .env.local.remote)
npm run gym:up                # start the core stack
npm run gym:up -- mail stripe studio realtime   # ...plus any optional profiles (realtime: the "changed" hint between devices)
npm run gym:down              # stop (data kept)    |  npm run gym:reset   # stop and delete all data
npm run gym:ps | gym:logs [service] | gym:restart <service>
npm run gym:migrate           # apply new files from supabase/migrations (also runs automatically on gym:up)
npm run gym:psql              # psql into the local database (extra args go to psql, e.g. -c "select count(*) from workout_days")
npm run gym:seed -- you@example.com   # 4 weeks of demo workout days for an account you signed up with locally
npm run gym:backup [file]      # save the local accounts and their data to backups/gym-<time>.sql (data only; sessions are not saved)
npm run gym:restore -- <file> --yes   # replace the local accounts and data with a backup (stack up; one transaction; sign in again)
npm run gym:test-db           # RLS/constraint tests + end-to-end API smoke test against the running stack
npm run gym:test-sync         # two real browsers, one account: automatic sync, new-browser pull, clash handling, deletes
                              #   GYM_BROWSER=webkit|firefox  GYM_DEVICE="iPhone 13"  GYM_SCENARIOS=sync,delete
                              #   GYM_PROJECT=<name> runs a separate copy of the stack (own containers and volumes)
```

| Service | Replaces | Image |
|---|---|---|
| `db` | Supabase Postgres | `public.ecr.aws/supabase/postgres` |
| `auth` | Supabase Auth (GoTrue) | `public.ecr.aws/supabase/gotrue` |
| `migrate` (one-shot) | applies `supabase/migrations` | same image as `db` |
| `rest` | Supabase REST (PostgREST) | `public.ecr.aws/supabase/postgrest` |
| `gateway` | Supabase gateway (`/auth/v1`, `/rest/v1`) | `caddy:2-alpine` |
| `deps`, `web`, `api` | Vite + Vercel `/api` functions | `node:24-bookworm-slim` (`scripts/local/dev-api.ts` replaces `vercel dev`) |
| `mail` (profile) | SMTP provider | `axllent/mailpit` |
| `stripe` (profile) | api.stripe.com | `stripe/stripe-mock` |
| `studio`, `meta` (profile) | Supabase Studio | `public.ecr.aws/supabase/studio`, `postgres-meta` |

**Schema types.** `infrastructure/supabase/database.types.ts` is the hosted schema as TypeScript. It is not used to talk to the database; `databaseTypes.testSupport.ts` compares it with the hand-written row types in `postgresRows.ts` during `tsc`, so a migration that adds, renames or retypes a column fails the type-check until both are updated. Regenerate it after a migration (`supabase gen types typescript --project-id <ref>`, or the Supabase MCP `generate_typescript_types`), keeping only the tables and functions the app uses. `supabase/config.toml` lets the Supabase CLI `link` and `db push` the same migrations.

Database schema lives in `supabase/migrations` (Supabase CLI layout, so the same files can later be pushed to the hosted project). Every table has row level security; `gym:test-db` proves users cannot read or change each other's rows and that billing state is read-only for clients.

### How sync works

Workouts, templates, plans and a few account preferences (the active plan and plan details) are stored in the browser (instant, works offline) and in Postgres, which is the source of truth for every signed-in user. Sync runs automatically: after sign-in, a few seconds after edits, when the connection returns, when the tab regains focus and every 5 minutes. It is a three-way merge against the last state both sides agreed on, **item by item** (a day, a template, a plan), so an ordinary edit is never reported as a conflict and edits to different templates on two devices simply combine; only the very same item changed on both is a conflict you are asked about. Deleting an item on one device deletes it on the others unless it was edited elsewhere since (an edit beats a delete). The header shows the live state: Synced, Syncing, Offline, or Needs attention (tap it for details). Deletions propagate as soft deletes. **Free plan:** an account without Pro syncs once every 30 days, in both directions, from Settings → Sync (the app asks before using the month). The first sync on a new device runs on its own but only downloads, so signing in on a new phone restores your data without spending the month; the database refuses uploads outside the monthly window, and Pro syncs automatically and without limit. The allowance is switched by `app_flags.sync_allowance` in the database. The browser talks to Postgres directly through PostgREST with the user's own token; row level security (see `supabase/migrations`) keeps users apart. Billing state and the AI provider choice live in Postgres; Nothing else stores user data: rate limits are counted in Postgres too.

**Account limits.** The limits depend on the plan and are enforced in the database (`supabase/migrations/*_row_limits.sql`, made plan-aware by `*_plan_row_limits.sql`) because the browser writes to it directly: **Pro** 5,000 days, 200 session templates and 100 plans; **Free** 1,000 days, 5 session templates (new accounts start with none; you create your own) and 20 plans. Pro means an active or trialing Pro subscription. Editing existing data always works, deleting frees room, restoring a deleted day counts like a new one, and the check is safe under concurrent requests. Dropping to Free never deletes anything: it only blocks adding beyond the Free limits. When a limit is hit, Postgres rejects only the new items that do not fit, with code `PT422` (HTTP 422). The app uploads in an order that cannot deadlock (edits to items already in the cloud, then deletions, then new items one by one up to the limit), so edits and deletions always sync, the new items that fit are stored, and changes from your other devices still arrive; the app shows a one-time "Cloud storage limit reached" notice and the reason in Settings → Sync, and nothing is lost locally. To change a limit, replace `row_limit(table, is_pro)` in a new migration.

### Continuous integration

`.github/workflows/ci.yml` has one job, `ci`: it lints (zero warnings allowed), type-checks, runs the unit tests, builds, and runs the mocked Playwright specs. The full-stack checks (`gym:test-db` and `gym:test-sync`, against this Compose stack started from an **empty database**) are not run in CI because they are too heavy; run them locally with `npm run gym:up`, `npm run gym:test-db` and `npm run gym:test-sync`. Text colours are guarded by `design/tokens.contrast.test.ts` (WCAG AA for both themes).

Ports (localhost only): app 5180, API 3010, gateway 64321, Postgres 64322, Mailpit 8029, Studio 64323. These sit in the 64xxx block so they never collide with the Supabase CLI default stack (54321/54322, used by ccuk-hub). Move them with `GYM_GATEWAY_PORT`, `GYM_DB_PORT` and `GYM_STUDIO_PORT` if needed.

Notes:
- Sign-ups auto-confirm by default. To test confirmation emails set `GYM_AUTOCONFIRM=false` in `.env.local`, recreate `auth`, and start the `mail` profile.
- Pro is a row in `public.subscriptions`. Grant it to a local user: `docker compose --env-file .env.local -f docker/compose.yaml -p galioni-gym-dev exec db psql -U supabase_admin -d postgres -c "insert into public.subscriptions (user_id, plan, status) values ('<userId>', 'pro', 'active') on conflict (user_id) do update set plan = 'pro', status = 'active'"`
- Not available offline: Google sign-in, AI plan generation (needs a provider key).
- `gym:init` refuses to overwrite a generated `.env.local` because an existing Postgres volume keeps its original password; `gym:reset` first, then `gym:init -- --force`.

## Deploy

This project deploys to Vercel. The frontend is built as a static site; the `api/` folder is deployed as serverless functions.

### 1. Link and deploy

```bash
npx vercel login        # if not already logged in
npx vercel link         # connect local repo to a Vercel project
npx vercel --prod       # deploy to production
```

Or connect the GitHub repo in the Vercel dashboard — every push to `main` will auto-deploy.

### 2. Set environment variables

Set all API runtime variables in the Vercel dashboard or via CLI:

```bash
vercel env add SUPABASE_URL production
vercel env add SUPABASE_ANON_KEY production
vercel env add SUPABASE_JWT_SECRET production
vercel env add SUPABASE_SERVICE_ROLE_KEY production
vercel env add GOOGLE_GENERATIVE_AI_API_KEY production
vercel env add STRIPE_SECRET_KEY production
vercel env add STRIPE_WEBHOOK_SECRET production
vercel env add STRIPE_PRO_PRICE_ID production
```

> `SUPABASE_JWT_SECRET` is found in Supabase → Project Settings → API → JWT Secret.

### 3. Register the Stripe webhook

After deploying, go to the Stripe Dashboard and register:

- **Endpoint URL**: `https://your-domain/api/stripe-webhook`
- **Events**: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`

Copy the signing secret and set it as `STRIPE_WEBHOOK_SECRET` in Vercel.

### 4. Enable Supabase auth providers

In the Supabase dashboard → Authentication → Providers:

- **Email** — enable email/password sign-in and set the redirect URL to your production domain
- **Google** — enable OAuth and add your Google OAuth client ID and secret
- **Apple** (for the iPhone app's Sign in with Apple) — enable it and add the iOS bundle id under Client IDs; see `docs/SIGN_IN_WITH_APPLE.md`

## CI / CD

GitHub Actions runs on every push and pull request to `main`:

1. `npm audit --production --audit-level=high` — dependency vulnerability check
2. `tsc --noEmit` — type-check
3. `vitest run` — test suite
4. `vite build` — production build (with stub `VITE_*` env vars)

Config: `.github/workflows/ci.yml`

The Flutter app has its own workflow, `.github/workflows/mobile.yml`: `flutter analyze` and `flutter test` on pull requests that touch `mobile/` or `contract/`, and an unsigned iOS build on a macOS runner that runs only when started by hand (Actions → Mobile → Run workflow → ios).

Dependabot is configured (`.github/dependabot.yml`) to open weekly PRs for npm and GitHub Actions dependency updates (minor + patch, batched).

Pre-commit hooks (Husky + lint-staged) run ESLint on staged `.ts` / `.tsx` files before every commit.

`.npmrc` sets `legacy-peer-deps=true` to resolve a peer dependency conflict between `eslint@10` and `eslint-plugin-react-hooks@7` — required for Vercel installs and consistent with the `--legacy-peer-deps` flag used in CI.

## QA

- Run tests: `npm run test`
- Smoke panel (dev): `/?qa=1`

## Observability

API handlers emit structured request lifecycle logs for `/api/generate-plan`, `/api/subscription`, `/api/create-checkout-session`, `/api/billing-portal`, `/api/delete-account` with:

- `requestId`
- `endpoint`
- `method`
- `status`
- `latencyMs`
- `userIdHash` (hashed and truncated)

Alert thresholds and incident steps:

- `docs/observability/alerting.md`
- `docs/observability/incident-runbook.md`

---

## Pending — Action Required

Everything below requires manual steps that can't be done in code.

### 1. Create `og-image.png` for social sharing

`index.html` references `/og-image.png` for Open Graph and Twitter Card previews. The source file `public/og-image.svg` exists, but **Twitter/Facebook crawlers do not reliably support SVG** — you need a 1200×630 PNG at `public/og-image.png`.

**Option A — Online (no tools needed, easiest):**

1. Go to [squoosh.app](https://squoosh.app) or [cloudconvert.com/svg-to-png](https://cloudconvert.com/svg-to-png)
2. Upload `public/og-image.svg`
3. Set output size to 1200×630
4. Download and save as `public/og-image.png`

**Option B — ImageMagick (CLI):**

```bash
# Install: winget install ImageMagick.ImageMagick
magick -background none public/og-image.svg -resize 1200x630 public/og-image.png
```

**Option C — Inkscape (CLI):**

```bash
# Install: winget install Inkscape.Inkscape
inkscape public/og-image.svg --export-type=png --export-filename=public/og-image.png -w 1200 -h 630
```

After generating, verify the file exists at `public/og-image.png` and commit it.

### 2. PWA icons (PNG, for Android / Chrome install prompt)

The current icon (`public/icon.svg`) works on modern browsers, but **Android and Chrome install prompts require PNG icons**. `vite.config.ts` already has the updated `icons` array — you just need to generate the two PNG files.

**Step 1 — Generate the PNGs** (same tools as above):

```bash
# ImageMagick
magick -background none public/icon.svg -resize 192x192 public/icon-192.png
magick -background none public/icon.svg -resize 512x512 public/icon-512.png

# Inkscape
inkscape public/icon.svg --export-type=png --export-filename=public/icon-192.png -w 192 -h 192
inkscape public/icon.svg --export-type=png --export-filename=public/icon-512.png -w 512 -h 512
```

Or use [squoosh.app](https://squoosh.app) / [cloudconvert.com](https://cloudconvert.com/svg-to-png) — upload `public/icon.svg`, export at 192×192, save as `icon-192.png`, repeat at 512×512.

**Step 2 — Verify** the files exist:

```
public/icon-192.png
public/icon-512.png
```

**Step 3 — Commit** both files and deploy. The manifest will automatically include them (`vite.config.ts` is already updated).

---

### iOS / App Store (optional, future)

The phone app is the Flutter project in [`mobile/`](mobile/README.md) (Capacitor was considered and not used). In-app purchase goes directly through the stores, not RevenueCat: [`docs/MOBILE_STORE_BILLING.md`](docs/MOBILE_STORE_BILLING.md).

- Requires an Apple Developer account ($99/yr) and a Mac with Xcode to build, sign and submit (the iOS app has never been built; CI has a manual macOS job)
- App Store assets needed: name, subtitle, description, screenshots (6.5" and 5.5"), **privacy policy URL, terms of service URL** (written: `public/privacy.html` and `public/terms.html`, served at `/privacy` and `/terms`; fill in the operator placeholders, `npm run check:legal`, and see [`docs/STORE_LISTING.md`](docs/STORE_LISTING.md) for the store forms), support URL

---

## Backlog

No open items.

---

### Marketing (optional)

Organic channels (zero budget):
- **Reddit**: r/homegym, r/weightroom, r/fitness — post as a builder, not an advertiser
- **TikTok / Instagram Reels**: film yourself using the app during a real workout; "how I track my training" style
- **Product Hunt**: launch Tuesday–Thursday; needs upvotes from your network on day one
- **X (Twitter)**: build in public — share progress, user feedback, feature updates
