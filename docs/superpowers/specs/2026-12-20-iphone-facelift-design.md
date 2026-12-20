# iPhone facelift ("B · Guided") — design

Status: draft for approval. Date: 2026-12-20. Mocks: https://claude.ai/artifact/FVbNsrfaM1azwmFkrSDNmt (direction B).

## Intent and why

Daily Grind will run mainly as a web app (PWA) on an iPhone, used in the gym between sets. Today it is a desktop-shaped dashboard that happens to be responsive: date and session dropdowns at the top, two checklists with their own timers, a sticky progress footer, tiny YouTube links. The owner wants a complete facelift that makes the phone experience obvious and fast, and wants to record load and repetitions per set so the double-progression plan can actually be followed.

## Goals

- One clear thing per screen; the main action reachable with the thumb (bottom tab bar, one primary button).
- Guided workout: one exercise at a time, large steppers for kg and reps, "Complete set", automatic rest timer, video one tap away.
- Record kg and reps per set; show last time's numbers for the same exercise.
- Bilingual interface (English and Portuguese), English by default, switchable in Settings.
- Dark by default, light kept as an option.

## Non-goals

- No change to the AI plan generation, billing, sign-in or sync protocol beyond what the set data needs.
- No redesign of the landing page or the onboarding wizard (they pick up the new tokens only).
- No change to the Flutter app in this work.
- Not an automatic translation of user content: templates and notes stay in the language they were saved in.

## Anti-goals (a failure even if it "works")

- Losing or corrupting existing workout data or sync state.
- Making the app need a network to log a set (it is local-first and must stay so).
- Adding runtime web-font or third-party requests.
- A language switch that leaves half the screen in the other language without a sensible fallback.

## Constraints

- Local-first: data lives in localStorage and syncs to Postgres per row; sync merge and content hash are shared with the Flutter app through `contract/` tests.
- `sanitizeDayData` keeps only `id`, `text`, `target`, `videoUrl`, `done` for each item. Any new item field must pass through it, through the content hash and through the contract fixtures.
- `workout_days.main` is JSON (200 items, 200 KB per row), so sets can live inside each item without a migration.
- No i18n exists today: strings are written in the components.
- Playwright e2e tests select by English text; English as the default keeps them valid.
- Production is used daily by the owner: every phase must be shippable and reversible alone.

## Approaches considered

1. **Phased (chosen).** Phase 1 visual shell and language; phase 2 set logging and guided workout; phase 3 progress tab. Each ships alone.
2. Big bang. One large change; one risk window on the app the owner trains with.
3. Visual only. Cheapest, but drops the set logging the owner asked for.

Decisions made by the owner: direction B (guided, dark), record kg and reps per set, bilingual with English default.

Decisions made by the builder side (change if you disagree):

- Sets stored inside each item as `sets: [{ kg, reps, done }]`, no new table. A separate table is only worth it if heavy cross-day queries appear.
- Own typed dictionary with `en` and `pt` and a `t()` hook; no i18n library for two languages.
- Dark is the default theme; light remains in Settings.
- System font stack (SF Pro on iPhone) instead of a web font: native look, works offline, no third-party request.
- Language preference is stored on the device first (`dg-lang`), default English; syncing it as a user setting is optional.

## Delivery plan

### Phase 1: shell and language (no data change)

- New theme tokens from direction B (ground, surface, text, lime accent, radii, 44 px targets, safe-area insets) applied through the existing `design/tokens.css` variables, so every existing screen gets the new look.
- App shell with a bottom tab bar: Today, Plan, Progress, You. Mapping: Today = current dashboard, Plan = week view of the active plan, Progress = existing History page (charts come in phase 3), You = Settings. `page` state grows to four values.
- Today screen: hero card (day N of M of the active plan, session name and focus, exercise and set counts, estimated time, Start button) and a list of the next days. Start opens the existing checklist workout view, restyled (the guided view arrives in phase 2).
- Replace the header navigation and the sticky progress footer on mobile with the tab bar and the Start/Continue button.
- i18n: dictionary, `t()` hook, Settings language switch, default English, fallback to English for a missing Portuguese key. Phase 1 translates the shell, Today, Plan, Settings and the workout view; remaining screens follow with their phases.
- Tests: unit tests for the dictionary and fallback; update component and e2e tests touched by the shell; run the full suite (`tsc`, `eslint`, `vitest`, e2e).

### Phase 2: set logging and guided workout

- Item gets optional `sets`; sanitizer, content hash, TypeScript types and contract fixtures updated together. Flutter must preserve the field before the phone app is used again (tracked separately).
- Guided workout screen from mock B: progress segments, exercise title and target, video card, completed set chips, kg and reps steppers, Complete set, Skip, automatic rest timer, superset hint.
- Last session's numbers for the same exercise shown as the starting values and as the target to beat.

### Phase 3: progress tab

- Per-exercise load history and personal bests from local data; weekly consistency; the existing weight chart moves here.

## Rollout and rollback

One pull request per phase, checked on a Vercel preview on the owner's iPhone before merge. The theme default and the tab bar can be reverted by reverting the PR; phase 2 adds only an optional field, so reverting leaves the data valid (old code ignores `sets`, though the old sanitizer would drop it on the next write, which is why phase 2 ships with its sanitizer change in the same PR).

## Left to the builder

Exact component split, animation details, empty and error states, copy for Portuguese strings, the estimated-time formula, how the Plan tab lays out the week, and whether the language preference also syncs as a user setting.

## Calls made after the builder check (change any you disagree with)

- **Set count and target.** Planned sets = the leading integer of `target` ("3x8-12" gives 3); default 3 when `target` is empty or unparseable. Set rows are created lazily when the exercise is first opened in the guided view, not stored for untouched exercises.
- **`done` versus set `done`.** `item.done` stays the single source for checklists, history and the Today counts. In phase 2 it becomes true when every planned set is done, or when the user taps Skip, or ticks the item by hand in the checklist view (no sets required). Unticking resets only `item.done`; it never deletes logged sets.
- **Flutter.** The phone app has never run on a device (see `PENDING.md`), so it is not a blocker. Accepted risk: until its Dart sanitizer preserves `sets`, syncing through it would drop them. Phase 2 does not need a feature flag for this.
- **Today screen.** A new component built over the existing day data and `WeekPlanBar` schedule logic. With no active plan or no schedule, it shows the session picker as today (empty-state card to build a plan). On a rest day it shows the next session and a "Train anyway" action. A small date control stays on Today to open a past or future day; "Change session" lets the user pick any session for the day. History's `onSelectDay` still opens that day in Today.
- **Tabs and desktop.** The tab bar shows below 768 px only; desktop keeps the header. Plan tab = week view of the active plan; plan, template and AI generation management stay in Settings. The guided and checklist workout views are full-screen (no tab bar) with a close button, and the browser/PWA back gesture returns to Today.
- **Last time's numbers.** Matched by normalised exercise text across all sessions, using the most recent day that has logged sets for it. Known limit: renaming an exercise or changing its language breaks the match; accepted.
- **Units.** Kilograms only. One decimal allowed; stepper step 2.5 kg, tapping the number lets the user type any value. Bodyweight exercises record kg as 0. Reps are integers 0-99; kg stored as a number rounded to 0.1 so the content hash matches the Dart side.
- **Rest timer.** Visible countdown only (iOS PWAs cannot notify or sound in the background); default 90 s global, adjustable in Settings. The two existing section timers (`warmupTimerMs`, `mainTimerMs`) stay for the checklist view and are hidden in the guided view; the workout stopwatch there is derived from the start time.
- **Language.** Default English, no browser-locale auto-detect. Error and toast text built in code is translated when it is in a screen touched by the phase; text returned by the API or sync layer stays English. E2E tests run with clean storage, so they see English.
- **Theme.** An existing saved theme preference is respected. Only users with no saved preference move to dark. Landing and onboarding take the new tokens.
- **Acceptance bar for the look.** Tokens are derived from direction B and written down as a table in the implementation plan; text and the lime accent on the dark ground must pass WCAG AA. The mock link is context, not a dependency.
- **Phase 3 details.** "Weekly consistency" = sessions completed divided by sessions scheduled that week. The weight chart moves from History to Progress.
