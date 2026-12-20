# iPhone facelift, phase 1 (shell and language) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the phone a new dark, thumb-friendly shell (bottom tab bar, Today screen, Plan tab) and an English/Portuguese interface, without touching stored data.

**Architecture:** The new look is delivered by changing the existing CSS token variables, so every screen restyles at once. A small pure i18n module (typed dictionary, `translate`) sits in `application/i18n`, with a React provider and `useT` hook in `features/i18n`. On screens below 768 px, `App.tsx` swaps the header navigation for a `TabBar` and renders a new `TodayScreen` that opens the existing workout view full-screen; desktop keeps today's layout.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind with CSS variables (`design/tokens.css`), Vitest + Testing Library (jsdom), Playwright e2e, lucide-react icons.

**Spec:** `docs/superpowers/specs/2026-12-20-iphone-facelift-design.md` (phase 1 and "Calls made after the builder check"). Mocks: direction B at https://claude.ai/artifact/FVbNsrfaM1azwmFkrSDNmt

## Global Constraints

- No change to stored data, the database, sync, `sanitizeDayData`, contract fixtures, or the Flutter app (those are phase 2).
- Tab bar only below 768 px (`md:` breakpoint); desktop layout unchanged.
- Dark is the default theme only when no `dg-theme` value is saved; a saved `light`, `dark` or `system` is respected.
- System font stack; no web fonts and no third-party requests at runtime (remove the `dg-dark-fonts` loading).
- Language: default English, no browser-locale detection, stored in `localStorage` key `dg-lang` (`"en" | "pt"`); a missing Portuguese key falls back to English; invalid stored value means English.
- Text and the lime accent on the dark ground must pass WCAG AA (4.5:1), enforced by `design/tokens.contrast.test.ts`.
- Tap targets at least 44 px; bottom UI respects `env(safe-area-inset-bottom)`.
- Planned sets = leading integer of `target` ("3x8-12" is 3), default 3 when empty or unparseable.
- Estimated minutes = `Math.round((totalPlannedSets * 2.2 + 5) / 5) * 5`.
- Workout stays reachable only through the Today "Start" action on mobile; it is full-screen with a close button and no tab bar; browser/PWA back closes it; a reload lands on Today (overlay state is not persisted).
- Existing e2e tests run with clean storage and select English text: do not change visible English copy unless a task says so.
- Verify each task with `npx tsc --noEmit`, `npx eslint . --max-warnings 0` and the named tests before committing.

## Review Focus

- A date with no scheduled session (rest day), a plan without a schedule, and no plan at all: Today must still render sensibly. Pinned in Task 6 and Task 7.
- A user who saved the light theme must stay light; a user with no saved theme gets dark. Pinned in Task 2.
- A missing or unknown language key must never show a raw key or throw. Pinned in Task 3.
- The back gesture closes the workout view instead of leaving the app, and a second back does not trap the user. Pinned in Task 7.
- The tab bar must not cover the last row of content or the iPhone home indicator, and must not appear on desktop or inside the workout view. Pinned in Task 5.

---

## File structure

Create:
- `application/i18n/dictionary.en.ts`, `dictionary.pt.ts`, `translate.ts`, `language.ts` (+ tests)
- `features/i18n/I18nProvider.tsx` (+ test)
- `features/settings/components/LanguageSelector.tsx`
- `features/app-shell/useMediaQuery.ts`, `useWorkoutOverlay.ts` (+ tests)
- `components/TabBar.tsx` (+ test)
- `application/plans/weekRules.ts` (+ test): week helpers moved out of `WeekPlanBar.tsx`
- `features/today/todayModel.ts`, `TodayScreen.tsx` (+ tests)
- `features/plan/PlanScreen.tsx` (+ test)

Modify: `design/tokens.css`, `design/tokens.contrast.test.ts`, `features/settings/theme/themePreference.ts` (+ test), `index.html`, `vite.config.ts`, `index.tsx`, `App.tsx`, `components/Header.tsx` (+ test), `StickyFooter.tsx`, `WeekPlanBar.tsx`, the screens listed in Task 9, and the e2e specs that break.

---

### Task 1: Dark theme tokens (direction B)

**Files:**
- Modify: `design/tokens.css` (the `:root, [data-theme="editorial-sport"]` block, lines 1-74)
- Modify: `design/tokens.contrast.test.ts`

**Interfaces:**
- Produces: the dark theme's CSS variables carry the direction B palette. Variable names are unchanged, so Tailwind classes keep working.

- [ ] **Step 1: Write the failing test.** In `tokens.contrast.test.ts` add a case for the dark block asserting: `label` on `background` >= 7, `label-secondary` on `surface` >= 4.5, `label-tertiary` on `surface` >= 4.5, `primary` on `background` >= 4.5, `on-primary` on `primary` >= 4.5, and that `--display-transform` is `none`.
- [ ] **Step 2: Run** `npx vitest run design/tokens.contrast.test.ts`. Expected: FAIL (`display-transform` is `uppercase`; old palette values).
- [ ] **Step 3: Change the dark block** to: background `11 15 20`, surface `21 27 35`, surface-highlight `42 51 64`, border `245 247 250`, primary `182 242 60`, primary-hover `160 220 40`, accent `182 242 60`, danger `255 130 130`, label `245 247 250`, label-secondary `154 166 181`, label-tertiary `140 152 168`, on-primary `11 15 20`; `--font-display` and `--font-body` both `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif`; `--display-transform: none`, `--display-weight: 800`, `--display-tracking: -0.02em`; `--body-background-image: none`; `--radius-card: 1.25rem` kept; landing orbs set to `none`. Adjust any value that fails the contrast test by the smallest amount.
- [ ] **Step 4: Run** the test again. Expected: PASS. Also run `npx vitest run design`.
- [ ] **Step 5: Commit** `feat(design): dark theme tokens for the iPhone facelift`

### Task 2: Dark by default, system font, browser chrome

**Files:**
- Modify: `features/settings/theme/themePreference.ts`, `themePreference.test.ts`, `index.html`, `vite.config.ts`

**Interfaces:**
- Produces: `DEFAULT_THEME_PREFERENCE = "dark"`; `BROWSER_CHROME.dark.themeColor = "#0B0F14"`; `ensureDarkFonts` and the `dg-dark-fonts` meta are removed.

- [ ] **Step 1: Write the failing tests** in `themePreference.test.ts`: `readThemePreference()` with empty storage returns `"dark"`; with `dg-theme=light` returns `"light"`; with `dg-theme=system` returns `"system"`; `applyTheme("dark")` sets `data-theme="editorial-sport"` and does not create an element with id `dg-fonts`.
- [ ] **Step 2: Run** `npx vitest run features/settings/theme`. Expected: FAIL.
- [ ] **Step 3: Implement.** Change the default, delete `ensureDarkFonts` and its call, set the dark chrome colour to `#0B0F14`. In `index.html` update the pre-paint script to mirror this: no saved value means dark (apply `editorial-sport`, `theme-color` `#0B0F14`, `black-translucent` status bar); delete the fonts `<meta>` and the injected `<link>`; set the default `<html data-theme>` and the `theme-color` meta to the dark values. In `vite.config.ts` set manifest `theme_color` and `background_color` to `#0B0F14`.
- [ ] **Step 4: Run** the theme tests and `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(theme): dark by default, system font, no web fonts`

### Task 3: i18n core

**Files:**
- Create: `application/i18n/dictionary.en.ts`, `dictionary.pt.ts`, `translate.ts`, `language.ts`, `i18n.test.ts`

**Interfaces:**
- Produces:
  - `export type Language = "en" | "pt"`; `export const LANGUAGE_STORAGE_KEY = "dg-lang"`; `export const DEFAULT_LANGUAGE: Language = "en"`
  - `export const en = { ... } as const` in `dictionary.en.ts`; `export type TranslationKey = keyof typeof en` (exported from `translate.ts`)
  - `export const pt: Partial<Record<TranslationKey, string>>` in `dictionary.pt.ts`
  - `translate(language: Language, key: TranslationKey, params?: Record<string, string | number>): string`: Portuguese value if present, else English, `{name}` placeholders replaced; an unknown key (cast) returns the key itself and never throws.
  - `readLanguage(): Language` (invalid or unavailable storage gives `"en"`), `saveLanguage(language: Language): void`.
- Seed `en` with a few keys now (`tab.today`, `tab.plan`, `tab.progress`, `tab.you`, `common.close`, `today.start`); later tasks add the rest.

- [ ] **Step 1: Write failing tests** in `i18n.test.ts`: `translate("pt", "tab.today")` returns the Portuguese value; a key present only in `en` returns English under `"pt"`; `translate("en", "x" as TranslationKey)` returns `"x"`; params: a key `"hello {name}"` style test using a test-local dictionary seam is not needed, so add one real key with a placeholder (`today.dayOf` = "Day {n} of {total}") and assert `translate("en","today.dayOf",{n:1,total:7})` is `"Day 1 of 7"`; `readLanguage()` returns `"en"` for empty storage, for `"fr"`, and when `localStorage.getItem` throws; returns `"pt"` after `saveLanguage("pt")`. Also a test that every key in `pt` exists in `en`.
- [ ] **Step 2: Run** `npx vitest run application/i18n`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** the files with the signatures above.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(i18n): typed dictionary, translate and language storage`

### Task 4: Provider, hook and Settings switch

**Files:**
- Create: `features/i18n/I18nProvider.tsx`, `I18nProvider.test.tsx`, `features/settings/components/LanguageSelector.tsx`
- Modify: `index.tsx`, `features/settings/components/SettingsPage/SettingsPage.tsx` (render `<LanguageSelector />` next to `<ThemeSelector />`, line ~169)

**Interfaces:**
- Consumes: Task 3 exports.
- Produces: `I18nProvider` (props `{ children }`), `useT(): (key: TranslationKey, params?) => string`, `useLanguage(): { language: Language; setLanguage: (l: Language) => void }`. `setLanguage` saves to storage, updates `document.documentElement.lang`, and re-renders consumers. `useT` outside a provider uses English (no throw) so isolated component tests keep working.

- [ ] **Step 1: Write failing tests:** a component using `useT` renders English by default; after `setLanguage("pt")` renders Portuguese and `document.documentElement.lang === "pt"`; rendered without provider shows English; `LanguageSelector` shows two options (English, Português) and switching calls through to the provider.
- [ ] **Step 2: Run** `npx vitest run features/i18n features/settings`. Expected: FAIL.
- [ ] **Step 3: Implement** the provider (initial state from `readLanguage()`), hook, and selector (segmented two-button control matching `ThemeSelector`'s style); wrap `<App />` in `I18nProvider` in `index.tsx`. Add `settings.language`, `settings.language.en`, `settings.language.pt` keys.
- [ ] **Step 4: Run** the tests plus `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(i18n): provider, useT and language switch in Settings`

### Task 5: Tab bar and shell wiring

**Files:**
- Create: `features/app-shell/useMediaQuery.ts`, `components/TabBar.tsx`, `components/TabBar.test.tsx`
- Modify: `App.tsx`, `components/Header.tsx`, `components/Header.test.tsx`, `components/StickyFooter.tsx`

**Interfaces:**
- Produces:
  - `useMediaQuery(query: string): boolean` (uses `window.matchMedia`, subscribes to changes, `false` when unsupported)
  - `export type AppPage = "dashboard" | "plan" | "history" | "settings"` in `components/TabBar.tsx`
  - `TabBar` props `{ active: AppPage; onSelect: (page: AppPage) => void }`: `<nav aria-label>` with four `<button>`s (Today, Plan, Progress, You) each at least 44 px, `aria-current="page"` on the active one, classes `md:hidden fixed bottom-0 inset-x-0`, bottom padding `calc(env(safe-area-inset-bottom) + 0.5rem)`.
  - In `App.tsx`: `const isMobile = useMediaQuery("(max-width: 767px)")`; `page` state type becomes `AppPage`.

- [ ] **Step 1: Write failing tests:** `TabBar` renders four buttons with the Today label active (`aria-current="page"`), calls `onSelect("plan")` on click, and has the `md:hidden` class. `Header` on mobile no longer renders a "Toggle menu" button (title and sync indicator remain); desktop nav tests unchanged.
- [ ] **Step 2: Run** `npx vitest run components`. Expected: FAIL.
- [ ] **Step 3: Implement.** Add `TabBar` using `useT` keys `tab.*`. In `Header.tsx` remove the mobile hamburger and its dropdown panel (History, Settings, Upgrade and Sign out live in the tabs and Settings); keep the sync indicator on mobile. In `App.tsx` render `<TabBar>` when `isMobile && hasOnboarded` and the workout view is not open (Task 7 adds the open flag; until then always); set `paddingBottom` of the page content to include the tab bar height (`calc(env(safe-area-inset-bottom) + 4.5rem)`) on mobile. Hide `StickyFooter` on mobile (it moves into the workout view in Task 7). Render `page === "plan"` as a placeholder `null` until Task 8.
- [ ] **Step 4: Run** the tests, `tsc`, `eslint`. Expected: PASS. Add one assertion to `TabBar.test.tsx` that the nav's bottom padding style includes `safe-area-inset-bottom`.
- [ ] **Step 5: Commit** `feat(shell): bottom tab bar on mobile, slimmer mobile header`

### Task 6: Today model (pure logic)

**Files:**
- Create: `application/plans/weekRules.ts`, `weekRules.test.ts`, `features/today/todayModel.ts`, `todayModel.test.ts`
- Modify: `features/app-shell/components/DashboardContent/WeekPlanBar.tsx` (import the moved helpers)

**Interfaces:**
- Produces in `weekRules.ts`: `getWeekDates(dateStr: string): string[]` (Monday-first, 7 date keys) and `isDayDone(day: DayData): boolean`, moved verbatim from `WeekPlanBar.tsx`, behaviour unchanged.
- Produces in `todayModel.ts`:
  ```ts
  export interface UpcomingDay { date: string; weekday: WeekDay; sessionType: string; label: string; done: boolean }
  export interface TodayModel {
    label: string; focus?: string; exerciseCount: number; setCount: number; estimatedMinutes: number;
    dayNumber: number | null; dayCount: number | null;
    isRestDay: boolean; upcoming: UpcomingDay[];
  }
  export function parsePlannedSets(target: string | undefined): number
  export function buildTodayModel(input: {
    currentDate: string; currentDay: DayData; plan?: Plan; templates: Templates;
    sessionOptions: SessionOption[]; allData: Record<string, DayData>;
  }): TodayModel
  ```
  Rules: `exerciseCount` = main items; `setCount` = sum of `parsePlannedSets(item.target)` over main items; `estimatedMinutes` per Global Constraints; with a schedule, `dayNumber` = 1-based position of the date's weekday among scheduled weekdays and `dayCount` = number of scheduled weekdays, otherwise position of the session in `plan.sessionIds`, otherwise both `null`; `isRestDay` true only when a schedule exists and the date's weekday has no entry; `upcoming` = the scheduled days after `currentDate` within the same Monday-first week (empty without a schedule), `done` from `isDayDone` of `allData[date]` for the same session.

- [ ] **Step 1: Write failing tests.** `parsePlannedSets`: `"3x8-12"` is 3, `"4 x 6"` is 4, `"30 s"` is 3, `""` and `undefined` are 3. `buildTodayModel` with the owner's plan fixture (7 sessions Monday to Sunday, Push A has 6 exercises targeting `3x...`): Monday 2026-12-21 gives `dayNumber 1`, `dayCount 7`, `setCount 18`, `estimatedMinutes 45`, `isRestDay false`, 6 `upcoming` days starting Tuesday; a schedule missing Wednesday gives `isRestDay true` on 2026-12-23; a plan without schedule uses `sessionIds` order and an empty `upcoming`; no plan gives null day numbers and still returns the counts; an empty `main` gives zero counts without NaN. `weekRules.test.ts`: `getWeekDates("2026-12-20")` (a Sunday) starts at `2026-12-14`.
- [ ] **Step 2: Run** `npx vitest run application/plans features/today`. Expected: FAIL.
- [ ] **Step 3: Implement** the helpers and the model; make `WeekPlanBar.tsx` import `getWeekDates` and `isDayDone` from `application/plans/weekRules`.
- [ ] **Step 4: Run** the new tests and the existing `WeekPlanBar`/dashboard tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(today): pure today model and shared week rules`

### Task 7: Today screen and full-screen workout overlay

**Files:**
- Create: `features/today/TodayScreen.tsx`, `TodayScreen.test.tsx`, `features/app-shell/useWorkoutOverlay.ts`, `useWorkoutOverlay.test.tsx`
- Modify: `App.tsx`, `features/app-shell/components/DashboardContent/DashboardContent.tsx` (optional close button prop), `components/StickyFooter.tsx` usage

**Interfaces:**
- Consumes: `TodayModel`, `buildTodayModel` (Task 6), `useT` (Task 4), `AppPage`/`useMediaQuery` (Task 5), existing `NoSessionsEmptyState`.
- Produces:
  - `useWorkoutOverlay(): { open: boolean; openWorkout: () => void; closeWorkout: () => void }`. `openWorkout` pushes `history.pushState({ dgWorkout: true }, "")` and sets open; a `popstate` event closes it; `closeWorkout` calls `history.back()` when the current state has `dgWorkout`, otherwise just closes. Open state is in memory only.
  - `TodayScreen` props:
    ```ts
    { model: TodayModel; currentDate: string; sessionType: SessionType; sessionOptions: SessionOption[];
      progress: number; hasSessions: boolean;
      onStart: () => void; onDateChange: (date: string) => void; onSessionChange: (type: SessionType) => void;
      onJumpToday: () => void; onSelectUpcoming: (date: string) => void;
      onCreateFirstSession: () => void; onGenerateWithAi: () => void }
    ```
  Behaviour: hero card (day line from `today.dayOf` when numbers exist, session label, focus, three count chips, big Start button); button label `today.start` at progress 0, `today.continue` at 1-99, `today.review` at 100; when `model.isRestDay` the hero shows `today.restDay` and the first upcoming day, and the button is `today.trainAnyway` calling `onStart`; below, "Coming up" rows from `model.upcoming` (tap calls `onSelectUpcoming`); a small date input and a "Change session" select; with `hasSessions` false it renders `NoSessionsEmptyState` only.

- [ ] **Step 1: Write failing tests.** `useWorkoutOverlay`: `openWorkout` makes `open` true and pushes a state; firing `popstate` makes it false; `closeWorkout` while open calls `history.back` (spy) and, once `popstate` fires, closes; calling `closeWorkout` when never opened is a no-op. `TodayScreen`: renders session label and "18" sets for the Push A fixture; button text Start at 0, Continue at 40, "View workout" key at 100; rest-day model shows the rest-day text and Train anyway; `hasSessions=false` shows the empty state and no Start button; clicking an upcoming row calls `onSelectUpcoming` with its date.
- [ ] **Step 2: Run** `npx vitest run features/today features/app-shell`. Expected: FAIL.
- [ ] **Step 3: Implement** both. In `App.tsx`: when `isMobile && page === "dashboard"`, render `TodayScreen` unless `overlay.open`; when open render the existing `DashboardContent` full-screen with a top close button (`common.close`) and the `StickyFooter` (progress and clear-day) visible, and hide `TabBar`. On desktop render `DashboardContent` as today. Build the model with `buildTodayModel` in a `useMemo` from `currentDay`, `activePlan`, `templates`, `sessionOptions`, `allData`. `onSelectUpcoming` calls `setCurrentDate`. Selecting a day from History still sets the date and `setPage("dashboard")`, which lands on Today.
- [ ] **Step 4: Run** the tests, `tsc`, `eslint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(today): today screen and full-screen workout overlay`

### Task 8: Plan tab

**Files:**
- Create: `features/plan/PlanScreen.tsx`, `PlanScreen.test.tsx`
- Modify: `App.tsx` (render it for `page === "plan"`)

**Interfaces:**
- Consumes: `getWeekDates`, `isDayDone` (Task 6), `useT`.
- Produces: `PlanScreen` props `{ plan?: Plan; currentDate: string; sessionOptions: SessionOption[]; allData: Record<string, DayData>; onSelectDay: (date: string) => void; onManagePlans: () => void }`. It lists the seven days of the week of `currentDate` (Monday first): weekday label, date, session label (or a "Rest" key), a check when done, today highlighted; tapping a row calls `onSelectDay(date)`. With no plan it shows an empty state with a button calling `onManagePlans` (App passes `() => setPage("settings")`). `App.tsx` passes `onSelectDay={(d) => { setCurrentDate(d); setPage("dashboard"); }}`.

- [ ] **Step 1: Write failing tests:** the Push A week fixture renders seven rows with the scheduled labels and a check on a day marked done; an unscheduled weekday shows the rest label; row click calls `onSelectDay("2026-12-22")` for Tuesday; no plan shows the empty state and the manage button calls `onManagePlans`.
- [ ] **Step 2: Run** `npx vitest run features/plan`. Expected: FAIL.
- [ ] **Step 3: Implement** the screen using tokens (surface rows, 44 px targets).
- [ ] **Step 4: Run** the tests and `tsc`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(plan): week view tab`

### Task 9: Translate the touched screens

**Files:**
- Modify: `dictionary.en.ts`, `dictionary.pt.ts`; `components/Header.tsx`, `StickyFooter.tsx`, `OfflineBanner.tsx`, `UpdateBanner.tsx`, `WorkoutSection.tsx`, `Timer.tsx`; `features/app-shell/components/DashboardContent/*.tsx` (not tests), `features/settings/components/SettingsPage/SettingsPage.tsx`, `ThemeSelector.tsx`; `features/history/components/HistoryPage/HistoryPage.tsx`, `WeightChart.tsx`; `features/today/TodayScreen.tsx`, `features/plan/PlanScreen.tsx`, `components/TabBar.tsx`; day and date formatting in `Header.tsx` and `HistoryPage.tsx`.

**Interfaces:**
- Consumes: `useT`, `useLanguage`. Produces: every user-visible literal in the listed files is a `t("scope.name")` call. English values are the exact current strings (so existing tests and e2e keep passing); Portuguese values are natural pt-BR (use the vocabulary of the owner's plan: "Treino", "Aquecimento", "Série").
- Dates: pass the locale `language === "pt" ? "pt-BR" : "en-GB"` to `toLocaleDateString`.
- Strings inside `confirm(...)` and toast calls in `App.tsx` for flows reachable from these screens are included.

- [ ] **Step 1: Write failing tests.** `i18n.test.ts` gains a coverage test: every key referenced as a `t("...")` literal in the files above exists in `en` (scan the files with a regex in the test), and at least 95% of `en` keys have a `pt` value. Add a `DashboardContent` render under `I18nProvider` with `pt` asserting one translated heading.
- [ ] **Step 2: Run** `npx vitest run application/i18n features`. Expected: FAIL.
- [ ] **Step 3: Replace literals** file by file; add the keys to both dictionaries. Keep component tests green by relying on the English default.
- [ ] **Step 4: Run** the full `npx vitest run`, `tsc`, `eslint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(i18n): translate shell, today, plan, settings, workout view and history`

### Task 10: Look-and-feel pass at phone width, e2e, and ship

**Files:**
- Modify: touched components for spacing and tap targets as the checks below show; `e2e/*.spec.ts` that break; `README.md` (one paragraph on language and theme defaults)

- [ ] **Step 1: Run the full suite:** `npx tsc --noEmit && npx eslint . --max-warnings 0 && npx vitest run`. Expected: all PASS.
- [ ] **Step 2: Run e2e:** `npx playwright test`. Fix specs that depended on the removed mobile hamburger or on the dashboard being the first mobile screen (open the workout through Start). Expected: PASS.
- [ ] **Step 3: Add an e2e test** `e2e/mobile-shell.spec.ts` at a 390x844 viewport: signed-in clean storage shows the tab bar and Today; tapping Start shows the workout and hides the tab bar; browser back returns to Today; switching language in Settings changes the tab labels to Portuguese and survives a reload; at 1280x800 no tab bar is visible.
- [ ] **Step 4: Check by eye** on `npm run dev` at 390 px (light and dark): no content under the tab bar, nothing cut off in Today, Plan, Progress, You and the workout view; fix spacing found.
- [ ] **Step 5: Open a pull request** (branch `feat/iphone-facelift-phase1`); after the Vercel preview builds, the owner checks it on the iPhone (add to home screen, dark and light, both languages) before merge. Commit message for the last change: `feat: iPhone facelift phase 1`.

## Self-review notes

- Spec coverage: tokens (1), default theme and font (2), dictionary and switch (3-4), tab bar and header (5), Today and Start/Continue and rest day and date/session controls (6-7), Plan tab (8), translations and locale dates (9), back gesture, e2e, preview check (7, 10). Phase 2 and 3 items are intentionally absent.
- Type consistency: `AppPage`, `TodayModel`, `UpcomingDay`, `TranslationKey`, `Language` are defined once (Tasks 3, 5, 6) and reused by name.
