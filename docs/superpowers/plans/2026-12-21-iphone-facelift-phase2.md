# iPhone Facelift Phase 2 (set logging and guided workout) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the owner log kg and reps per set in a guided, one-exercise-at-a-time workout view on the phone, see last time's numbers, and rest with an automatic countdown.

**Architecture:** Each `WorkoutItem` gets an optional `sets: SetLog[]` stored inside the existing `main`/`warmup` jsonb (no new table, no DB migration). Pure rules in `application/workout/sets/`, two new transitions + tracker callbacks, a `GuidedWorkout` view over the `main` items inside the existing full-screen workout overlay (checklist view stays, reachable by a switch). The sanitizer, content hash, contract fixtures and the Dart port change together.

**Tech Stack:** React 19, TypeScript, Vite, vitest, Playwright, Flutter/Dart (`mobile/`, `flutter test` is installed).

**Spec:** `docs/superpowers/specs/2026-12-20-iphone-facelift-design.md` (section "Phase 2" and "Calls made after the builder check"). Phase 1 is merged (PR #101).

## Global Constraints

- Kilograms only. `kg`: number ≥ 0, at most 999, rounded to 0.1. `reps`: integer 0 to 99. Stepper step 2.5 kg and 1 rep. Bodyweight = kg 0.
- At most 20 sets per item. A set is `{ kg: number, reps: number, done: boolean }`.
- **Hash stability (critical):** the web content hash includes explicit `undefined` keys. The sanitizer must **omit** the `sets` key when there are no valid sets (never write `sets: undefined`), or every existing day's hash changes and every device sees a conflict on next sync. Existing entries of `contract/contentHash.fixtures.json` must not change.
- `item.done` stays the single source for checklists, history and Today counts. It becomes true when every planned set is done, or on Skip, or by hand in the checklist. Unticking never deletes sets.
- Planned sets = `parsePlannedSets(target)` (only `N x` / `N×`, else 3).
- Rest timer: default 90 s, device setting stored in `localStorage` key `dg-rest-seconds`, allowed 15 to 600. Visible countdown only (iOS PWAs cannot notify in the background); countdown derived from an end timestamp so it survives re-renders.
- "Last time" = most recent day strictly before the open date with at least one done set for the same normalised exercise text (lowercase, trimmed, whitespace collapsed, diacritics removed).
- Guided view covers `main` items only. Warm-up stays in the checklist view.
- English default; every new string is a typed key in both `dictionary.en.ts` and `dictionary.pt.ts`.
- `weekLabel` and other contract-tested code stay untouched. Lint is `--max-warnings 0`; hooks and components in separate files (react-refresh rule).
- Files are CRLF in places: edit through tools that preserve line endings; never rewrite whole files with LF.
- One pull request for the phase; commits end with `Claude-Session: https://claude.ai/code/session_01JMBc1rhKtwvfcHZeycr3xn`.

## Review Focus

1. Old clients/days without `sets`: hash of every existing contract day unchanged; day with `sets: []` or garbage sanitizes to no key at all.
2. Corrupt `sets` from sync (strings, negative, NaN, 5000 sets, non-object entries): sanitizer clamps/drops, never throws.
3. Unticking an item, changing session type or reloading must not lose logged sets of other items; changing session type replaces items (sets go with them, accepted).
4. Rest timer after the phone sleeps or the tab is backgrounded: remaining time is computed from the end timestamp, never negative.
5. Two exercises with the same name in one day, or an exercise never done before: "last time" absent, steppers start at kg 0 and reps from the target's lower bound, else 8 (Task 2 `defaultsFor`; no crash, no NaN).

---

### Task 1: `sets` through types, sanitizer, hash, contract and Dart

**Files:**
- Modify: `types.ts`, `application/workout/data/dayDataRules.ts`, `application/workout/data/dayDataRules.test.ts`
- Modify: `contract/contentHash.contract.test.ts`, `contract/sanitize.contract.test.ts`, regenerate `contract/*.fixtures.json`
- Modify: `mobile/lib/domain/models.dart`, `mobile/lib/domain/rules.dart`, and the Dart contract tests under `mobile/test/contract/` only if they need new cases
- Test: `infrastructure/supabase/postgresRows` round-trip (add a case where the existing test for rows lives, find with `grep -rn dayToRow --include=*.test.ts`)

**Interfaces:**
- Produces: `export interface SetLog { kg: number; reps: number; done: boolean }`; `WorkoutItem.sets?: SetLog[]`; exported constants `MAX_SETS_PER_ITEM = 20`, `MAX_KG = 999`, `MAX_REPS = 99` from `application/workout/sets/setLimits.ts` (create); `sanitizeSets(raw: unknown): SetLog[] | undefined` exported from `dayDataRules.ts` (undefined when nothing valid).
- Dart: `class SetLog { kg, reps, done }`, `WorkoutItem.sets` (`List<SetLog>?`), included in `toJson`, `toHashJson`, `copyWith`, and in `_normalizeItems`.

- [ ] **Step 1: Write failing TS tests** in `dayDataRules.test.ts`: (a) item with `sets: [{kg: 62.54, reps: 8.7, done: 1}]` → `[{kg: 62.5, reps: 9, done: true}]`; (b) `sets: []`, `sets: "x"`, `sets: [null, 3, "a"]` → item has **no `sets` key** (`expect("sets" in item).toBe(false)`); (c) negative/NaN/Infinity kg → 0, reps > 99 → 99, 25 valid sets → 20; (d) an item without `sets` still deep-equals today's output.
- [ ] **Step 2: Run** `npx vitest run application/workout/data/dayDataRules.test.ts` → FAIL (feature missing).
- [ ] **Step 3: Implement** `SetLog`, `setLimits.ts`, `sanitizeSets`, and a conditional spread in `normalizeItems` (`...(sets ? { sets } : {})`); widen the type guard in `normalizeItems`. Rounding: `Math.round(kg * 10) / 10`; reps `Math.round`, clamp.
- [ ] **Step 4: Run** the test → PASS; then `npx vitest run contract` → expect the existing fixtures to still match (hash stability proven).
- [ ] **Step 5: Contract fixtures.** Add to `contentHash.contract.test.ts` a day `withSets` (main item carrying `sets` with a fractional kg) and to `sanitize.contract.test.ts` cases: valid sets, garbage sets, oversized sets array. Run `UPDATE_CONTRACT=1 npx vitest run contract`, then `git diff --stat contract/*.fixtures.json` and confirm the diff **only adds** entries (no changed hash for `empty`, `full`, `unicode`).
- [ ] **Step 6: Round-trip test** that `dayToRow` then `rowToRawDay` then `sanitizeDayData` preserves `sets` (add next to the existing postgresRows tests).
- [ ] **Step 7: Dart.** Add `SetLog` and `sets` to `WorkoutItem` (`fromJson`, `toJson` only when non-empty, `toHashJson` including `'sets'` only when present, `copyWith({done, sets})`) and port `sanitizeSets` into `_normalizeItems` with identical rounding/clamping (`(kg*10).round()/10`, JS rounds .5 up; Dart `round()` rounds half away from zero, equal for non-negative numbers). Key order is irrelevant (hash sorts keys). Number printing: whole numbers print without `.0` already in `stableSerialize`.
- [ ] **Step 8: Run** `cd mobile && flutter test test/contract test/domain` (and the repository tests that touch items) → PASS against the regenerated fixtures. Fix Dart, never the fixtures, if they disagree.
- [ ] **Step 9: Commit** `feat(data): optional per-set kg/reps on workout items (web + Dart + contract)`.

### Task 2: Pure set rules and transitions

**Files:**
- Create: `application/workout/sets/setRules.ts`, `application/workout/sets/setRules.test.ts`
- Modify: `application/workout/transitions/WorkoutStateTransitions.ts` (+ its test), `features/today/todayModel.ts` (import `parsePlannedSets` from the new module, keep re-export so its test and callers keep working)

**Interfaces:**
- Consumes: `SetLog`, limits from Task 1.
- Produces, all pure, in `setRules.ts`:
  - `parsePlannedSets(target: string | undefined): number` (moved unchanged from `todayModel.ts`)
  - `normalizeExerciseKey(text: string): string`
  - `plannedSets(item: WorkoutItem): SetLog[]` → the item's `sets` padded with `{kg: 0, reps: 0, done: false}` up to `parsePlannedSets(item.target)` (never shrinks)
  - `findLastSets(allData: Record<string, DayData>, beforeDate: string, text: string): SetLog[] | undefined` (done sets only; undefined if none)
  - `defaultsFor(item, last?: SetLog[], setIndex: number): { kg: number; reps: number }`: last time's same-index set, else its last set, else previous logged set in this item, else `{ kg: 0, reps: repsFromTarget(item.target) }` where `repsFromTarget("3x8-12")` = 8 (lower bound; `8` if unparseable)
  - `logSet(item, index, values: {kg, reps}): WorkoutItem` (clamps through the limits, marks that set done, pads to planned count, sets `item.done = true` when every planned set is done)
  - `skipItem(item): WorkoutItem` (`done: true`, sets untouched)
- Transitions: `logSetInSection(day, section, id, index, values)` and `skipItemInSection(day, section, id)` in `WorkoutStateTransitions.ts`.

- [ ] **Step 1: Failing tests** in `setRules.test.ts`: `parsePlannedSets("3x8-12")=3`, `("30 s")=3`; `normalizeExerciseKey("  Supino  Reto ")==="supino reto"`, `"Elevação"` matches `"elevacao"`; `plannedSets` pads 0→3 and keeps 5 logged sets when target says 3; `findLastSets` skips the same date and later dates, skips days where the match has no done sets, picks the most recent earlier day; `defaultsFor` order (last time same index → last time's last set → previous set → zeros/target); `logSet` with 3 planned sets: first two calls leave `done:false`, third makes `done:true`; clamps kg 5000→999 and reps -3→0; `skipItem` keeps logged sets and sets `done`. Transition tests: untouched items keep identity; unticking via the existing `toggleItemInSection` keeps `sets`.
- [ ] **Step 2: Run** `npx vitest run application/workout/sets application/workout/transitions` → FAIL.
- [ ] **Step 3: Implement** the signatures above. `todayModel.ts` imports and re-exports `parsePlannedSets`.
- [ ] **Step 4: Run** those tests plus `npx vitest run features/today` → PASS.
- [ ] **Step 5: Commit** `feat(workout): set logging rules and transitions`.

### Task 3: Tracker callbacks, rest-time setting, rest timer

**Files:**
- Modify: `features/workout/state/useWorkoutTracker.ts` (+ test file if one exists for it, else create `useWorkoutTracker.sets.test.tsx`)
- Create: `application/workout/restSetting.ts` (+ test), `features/workout/guided/restTimer.ts` (+ test), `features/workout/guided/useRestTimer.ts`

**Interfaces:**
- Produces: tracker `logSet(section: WorkoutSectionKey, id: string, index: number, values: {kg: number; reps: number}): void` and `skipItem(section, id): void` (both `updateDay(next, 0)` like `toggleItem`); `REST_STORAGE_KEY = "dg-rest-seconds"`, `DEFAULT_REST_SECONDS = 90`, `getRestSeconds(): number`, `setRestSeconds(value: number): void` (clamped 15 to 600, tolerant of missing/blocked storage like `language.ts`); `restTimer.ts`: `remainingSeconds(endsAt: number, now: number): number` (ceil, never below 0) and `extend(endsAt, seconds)`; `useRestTimer(): { remaining: number | null; start(seconds: number): void; add(seconds: number): void; stop(): void }` (interval 250 ms, clears on unmount, recomputes on `visibilitychange`).

- [ ] **Step 1: Failing tests:** setting default/clamp/garbage storage; `remainingSeconds` at exactly end, after end, with a clock jump; `useRestTimer` with fake timers: start(90) → 90, advance 30 s → 60, `add(15)` → 75, after the end → `null`; tracker `logSet` persists (use the same harness as the existing tracker tests; assert the saved day contains the set).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS, plus `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat(workout): logSet/skipItem on the tracker, rest-time setting and timer`.

### Task 4: Guided workout view

**Files:**
- Create: `features/workout/guided/GuidedWorkout.tsx`, `features/workout/guided/Stepper.tsx`, `features/workout/guided/guidedModel.ts` (+ tests for model, Stepper, GuidedWorkout)
- Modify: `application/i18n/dictionary.en.ts`, `dictionary.pt.ts` (via the `addKeys` helper pattern; keys prefixed `guided.`)

**Interfaces:**
- Consumes: Task 2 rules, Task 3 timer and tracker callbacks.
- Produces: `GuidedWorkout` props `{ day: DayData; allData: Record<string, DayData>; onLogSet(id, index, values); onSkip(id); onShowChecklist(): void; onFinish(): void }`.
- `guidedModel.ts`: `currentExerciseIndex(items: WorkoutItem[]): number` (first not done; `items.length` when all done) and `nextSetIndex(item): number` (first not-done planned set).
- `Stepper`: props `{ value: number; step: number; min: number; max: number; label: string; format?; onChange }`; − and + buttons (44 px targets), the number is a tappable `<input inputMode="decimal">` for typing; value always clamped.

Screen content (from mock B): progress segments (one per main item, filled when done), exercise name + target + "Set N of M", video link card when `videoUrl`, chips for logged sets (`62.5 kg × 8`), "Last time: 60 kg × 8, 60 kg × 8, 57.5 kg × 7" line when `findLastSets` has data, kg and reps steppers initialised by `defaultsFor`, **Complete set** (calls `onLogSet`, starts the rest timer), **Skip exercise**, a "Checklist" switch in the header. While resting: countdown card with `+15 s` and `Skip rest`. When every item is done: "Workout complete" with a button calling `onFinish`.

- [ ] **Step 1: Failing tests:** model functions; Stepper (+ and − move by step, typing "62,5" with a comma becomes 62.5, clamps at bounds, ignores garbage); GuidedWorkout with a 2-exercise day: shows exercise 1 and "Set 1 of 3"; Complete set calls `onLogSet(id, 0, {kg, reps})` and shows the rest countdown (fake timers); after the third set the next render shows exercise 2 (drive by re-rendering with updated props); Skip calls `onSkip`; "Last time" line appears only when an earlier day has done sets for that text and shows its numbers; all done shows the completion state; empty `main` shows a hint plus the checklist switch rather than crashing.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** with existing tokens (`bg-surface`, `text-label`, primary lime) and `useT` for all text. **Step 4: Run** → PASS; `npx tsc --noEmit`; `npx eslint . --max-warnings 0`; `npx vitest run application/i18n` (key coverage tests).
- [ ] **Step 5: Commit** `feat(workout): guided workout view with set steppers and rest timer`.

### Task 5: Wire into the shell, rest time in Settings, e2e, docs

**Files:**
- Modify: `App.tsx`, `features/app-shell/useWorkoutOverlay.ts` (+test), `features/today/TodayScreen.tsx`, `features/settings/components/SettingsPage/*` (rest-time control), `README.md`
- Create: `e2e/guided-workout.spec.ts`

**Interfaces:**
- `useWorkoutOverlay` keeps `{ open, openWorkout, closeWorkout }` and gains `mode: "guided" | "checklist"` plus `setMode`. Opening always starts in `guided`; the mode is not part of the history entry (back still closes the overlay).
- In `App.tsx` the overlay renders `GuidedWorkout` when `mode === "guided"`, else the existing checklist `dashboardContent`; the sticky footer rule is unchanged (shown only in checklist mode inside the overlay: extend `shouldShowStickyFooter` with the mode, with a test). Desktop is unchanged (no overlay, checklist as today).
- Settings You tab: "Rest between sets" stepper (15 to 600 s, step 15) using `getRestSeconds/setRestSeconds`.

- [ ] **Step 1: Failing tests:** `useWorkoutOverlay` mode starts guided and resets to guided on each open; `shouldShowStickyFooter` false in guided mode; TodayScreen unchanged labels; SettingsPage rest control persists the value.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** the wiring and the Settings control.
- [ ] **Step 4: e2e** `e2e/guided-workout.spec.ts` at 390x844 with seeded storage (same seeding approach as `e2e/mobile-shell.spec.ts`): Start → guided shows first exercise; Complete set ×3 → second exercise shown; reload → logged sets still present; switch to Checklist → items visible, the finished item ticked; back gesture closes. **Build first** (`npm run build`), then `npx playwright test e2e/guided-workout.spec.ts e2e/mobile-shell.spec.ts` → PASS.
- [ ] **Step 5: README** bullet for set logging and rest timer; note in `PENDING.md` (mobile) that the Dart client now preserves `sets`.
- [ ] **Step 6: Full verification:** `npx tsc --noEmit`, `npx eslint . --max-warnings 0`, `npx vitest run`, `cd mobile && flutter test`, full `npx playwright test` (expect only the 4 pre-existing failures: `storage-limit` ×2, `sync-conflict` ×2).
- [ ] **Step 7: Commit** `feat(workout): guided workout in the shell, rest time setting, e2e`.
