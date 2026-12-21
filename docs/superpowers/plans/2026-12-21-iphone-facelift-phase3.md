# iPhone Facelift Phase 3 (Progress tab) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the phone, the Progress tab shows weekly consistency, body weight, and per-exercise load history with personal bests, built from the sets logged in phase 2.

**Architecture:** A pure model (`application/progress/progressModel.ts`) derives weekly consistency and per-exercise progress from `allData` and the active plan. A `ProgressScreen` renders it on mobile; the existing History day list stays reachable from it ("All days") and on desktop. No data or sync change.

**Tech Stack:** React 19, TypeScript, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-20-iphone-facelift-design.md` (Phase 3 and "Phase 3 details"). Phase 2 (PR #102) is the base branch.

## Global Constraints

- Weekly consistency = sessions completed divided by sessions scheduled that week (spec). Completed = days of the week with at least one item ticked (`isDayDone`). Scheduled = number of days in `plan.schedule`, else `plan.sessionIds.length`, else unknown (no percentage, completed count only). Weeks start Monday (`getWeekDates`); show the last 8 weeks including the current one.
- Personal best of an exercise = the heaviest done set with reps > 0; ties go to more reps, then to the earlier date. Exercises matched by `normalizeExerciseKey`; only `main` items; only done sets.
- The weight chart moves to Progress on mobile (History on mobile hides it). Desktop History is unchanged.
- Do not touch `HistoryPage`'s `weekLabel`, `calcStreak`, `getThisWeekCount` (contract-tested source). English default; every string a typed key in both dictionaries. Lint `--max-warnings 0`; hooks and components in separate files. Preserve CRLF line endings. Commits end with `Claude-Session: https://claude.ai/code/session_01JMBc1rhKtwvfcHZeycr3xn`.

## Review Focus

1. No plan, plan without schedule, empty data, and data with no sets: screen renders empty states, no NaN or division by zero.
2. Same exercise twice in one day, renamed or diacritic variants, 0-rep sets, warm-up-only items: grouped or ignored correctly.
3. A week with more completed days than scheduled: percentage capped at 100.
4. Language switch and light theme: all new text translated, no hard-coded colours.

---

### Task 1: Progress model

**Files:** Create `application/progress/progressModel.ts`, `application/progress/progressModel.test.ts`.

**Interfaces:**
- Consumes: `isDayDone`, `getWeekDates` (`application/plans/weekRules.ts`), `normalizeExerciseKey` (`application/workout/sets/setRules.ts`), `toLocalDateKey` (`utils`).
- Produces:
  - `interface WeekConsistency { weekStart: string; completed: number; scheduled: number | null; percent: number | null }`
  - `weeklyConsistency(allData: Record<string, DayData>, plan: Plan | null | undefined, today: string, weeks?: number): WeekConsistency[]` (oldest first, default 8)
  - `interface ExerciseSession { date: string; topKg: number; topReps: number; sets: SetLog[] }`
  - `interface ExerciseProgress { key: string; name: string; sessions: ExerciseSession[]; best: { kg: number; reps: number; date: string } }` (sessions oldest first)
  - `exerciseProgress(allData): ExerciseProgress[]` sorted by most recent session first.

- [ ] **Step 1: Failing tests.** Consistency: plan with schedule of 3 days and 2 done days → `{completed 2, scheduled 3, percent 67}`; no schedule uses `sessionIds.length`; no plan → `scheduled null, percent null`; 5 done days vs 3 scheduled → percent 100; always 8 entries, oldest first, last is the current week; a day with items but none ticked is not completed. Progress: two sessions of "Squat"/"squat " merge under one key, name from the latest; best picks the heaviest done set (tie → more reps → earlier date); sets with `done:false` or `reps:0` are ignored; an exercise with no done sets is omitted; two items with the same name on one day merge into one session; warm-up items are ignored; ordering by latest session date.
- [ ] **Step 2: Run** `npx vitest run application/progress` → FAIL.
- [ ] **Step 3: Implement** the signatures above.
- [ ] **Step 4: Run** → PASS; `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat(progress): weekly consistency and per-exercise progress model`.

### Task 2: Progress components

**Files:** Create `features/progress/ProgressScreen.tsx`, `features/progress/ExerciseCard.tsx`, `features/progress/Sparkline.tsx`, tests for each; add `progress.*` keys to both dictionaries.

**Interfaces:**
- Consumes: Task 1 model; `WeightChart` (`features/history/components/WeightChart/WeightChart`, props `{ allData }`).
- Produces: `ProgressScreen` props `{ allData: Record<string, DayData>; plan?: Plan; today: string; onShowDays: () => void }`; `Sparkline` props `{ values: number[]; label: string }` (SVG polyline using `rgb(var(--color-primary))`, renders nothing visible for fewer than 2 values but keeps an accessible label); `ExerciseCard` props `{ progress: ExerciseProgress }`.

Screen content: heading "Progress"; this-week card (completed of scheduled, or just completed when scheduled is unknown) plus 8 bars (height by percent, or by completed when unknown) each labelled; the body-weight chart when any weight is logged; "Strength" list of `ExerciseCard`s (name, best "62.5 kg × 8" with date, sparkline of each session's top kg, expandable list of recent sessions with their sets), empty state text when no sets are logged yet pointing to the guided workout; "All days" button calling `onShowDays`.

- [ ] **Step 1: Failing tests:** empty data shows both empty states and no NaN text; with data shows "2 of 3 sessions this week", best line, a card expands to list session sets; `onShowDays` fires; Portuguese renders translated headings (wrap in the language context used by `TodayScreen`/`i18n` tests); `Sparkline` with one value renders no polyline.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** with existing tokens (`bg-surface`, `text-label`, primary). **Step 4: Run** → PASS; `tsc`, `eslint . --max-warnings 0`, `npx vitest run application/i18n`.
- [ ] **Step 5: Commit** `feat(progress): Progress screen with consistency, weight and exercise cards`.

### Task 3: Wire into the shell

**Files:** Modify `App.tsx`, `features/history/components/HistoryPage/HistoryPage.tsx` (new optional prop `hideWeightChart?: boolean`, default false), `README.md`; create `e2e/progress.spec.ts`.

- [ ] **Step 1: Failing tests:** `HistoryPage` with `hideWeightChart` omits the weight card while default still shows it (add to the existing HistoryPage test file); e2e at 390x844 with seeded storage (same seeding as `e2e/guided-workout.spec.ts` plus a stored day with logged sets, via `localStorage` key of the workout snapshot): Progress tab shows the Strength card with the best set; "All days" opens the day list and Back returns to Progress; desktop (1280x800) Progress is not a tab and History is unchanged.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement:** on mobile `page === "history"` renders `ProgressScreen` (props from `allData`, `activePlan`, `toLocalDateKey(new Date())`); a local `showDays` state renders the existing `HistoryPage` with `hideWeightChart` and `onBack` returning to the overview; leaving the tab resets `showDays`. Desktop path unchanged.
- [ ] **Step 4: Run** unit tests, then `npm run build` and `npx playwright test e2e/progress.spec.ts e2e/mobile-shell.spec.ts e2e/guided-workout.spec.ts` → PASS.
- [ ] **Step 5: README** bullet; full verification: `tsc`, `eslint . --max-warnings 0`, `npx vitest run`, full `npx playwright test` (only the 4 pre-existing failures allowed), screenshot of the Progress tab at 390 px checked by eye.
- [ ] **Step 6: Commit** `feat(progress): Progress tab on mobile`.
