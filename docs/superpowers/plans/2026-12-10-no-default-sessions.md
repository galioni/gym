# No Built-in Sessions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new account starts with zero sessions and sees an empty state that asks for the first one; Tennis/Gym/Swim/Rest no longer exist in code.

**Architecture:** Delete the hardcoded `TEMPLATES` and every fallback to it (web and Flutter), so "no stored templates" and "empty templates" both mean `{}`. The dashboard renders a `NoSessionsEmptyState` card when `templates` is empty and loaded. Creating the first session reuses `addSessionType` and then `changeSessionType`. No migration, no data rewrite.

**Tech Stack:** React 19 + TypeScript + Vite, Vitest, Playwright, Flutter/Dart (`mobile/`), shared fixtures in `contract/`.

**Spec:** `docs/superpowers/specs/2026-12-10-no-default-sessions-design.md`

## Global Constraints

- Branch off `main` first (`feat/no-default-sessions`); never commit to `main`. Commit only when the owner says so; never push or open a PR unasked.
- No Supabase migration, and nothing in production is touched. Free templates cap stays 5.
- `TEMPLATES`, `DEFAULT_SESSION_OPTIONS`, `DEFAULT_SESSION_TYPE` do not exist after Task 1; `EMPTY_TEMPLATE` stays.
- Stored templates and workout days are never deleted or rewritten; a day whose `sessionType` has no template stays visible in History with the label derived from its id (`getSessionLabel`).
- Web is the source of truth for `contract/*.fixtures.json`; the Dart side must agree (`UPDATE_CONTRACT=1 npx vitest run contract`, then `cd mobile && flutter test test/contract`). Web and Flutter land together.
- `tsc --noEmit` does not check `*.test.ts(x)`; shared test helpers must be named `*.testSupport.ts`. Playwright serves `dist/`: run `npx vite build` (placeholder `VITE_SUPABASE_*` env) before `npx playwright test`.
- Copy in the empty state (exact): title `Create your first session`, hint `e.g. Workout A, Run, Legs`, button `Create session`, secondary `or generate a plan with AI`.

## Review Focus

1. Owner's production state: day `swim`/`tennis` with zero templates opens in History and on the dashboard without a crash (label "Swim"/"Tennis"), while the empty state hides Date/Session controls.
2. Empty state must not flash or trap while templates are still loading, and must disappear when synced templates arrive after first render.
3. Malformed stored day (blank/missing `sessionType`) sanitises to `unassigned`, never to `tennis`.
4. Invalid first-session names (`"   "`, `"!!!"`, a duplicate after normalisation) show the error inside the card and create nothing.
5. Deleting the last remaining session returns to the empty state; re-creating one does not bring back old rows.

---

### Task 1: Remove built-ins from the web core

**Files:**
- Modify: `constants.ts`, `application/workout/sessionTypes/sessionTypeRules.ts`, `application/workout/templates/templateRules.ts`, `application/workout/TemplateService.ts`, `utils.ts`, `application/sync/migrations/snapshotMigrations.ts`, `infrastructure/supabase/PostgresRepositories.ts`, `infrastructure/workout/LocalStorageWorkoutDataRepository.ts`, `features/templates/state/useTemplates.ts`
- Create: `application/workout/templates/sampleTemplates.testSupport.ts`
- Test: `application/workout/sessionTypes/sessionTypeRules.test.ts`, `application/workout/TemplateService.test.ts`, `application/workout/templates/templateRules.test.ts` (create if absent), `features/templates/state/useTemplates.test.ts`, plus every existing `*.test.ts(x)` and `*.testSupport.ts` that imports `TEMPLATES` or the removed constants (list: `grep -rlE "TEMPLATES|DEFAULT_SESSION" --include=*.ts --include=*.tsx .`)

**Interfaces:**
- Produces in `constants.ts`: `UNASSIGNED_SESSION_TYPE: SessionType = "unassigned"` (only for malformed stored days), `NO_TEMPLATES: Templates = {}` (never mutate).
- Produces `SAMPLE_TEMPLATES: Templates` in `sampleTemplates.testSupport.ts`: the four former built-ins (`tennis`, `gym`, `swim`, `rest`, same rows and labels as today's `TEMPLATES`), test-only.
- `getValidSessionType(value: unknown): SessionType` returns `UNASSIGNED_SESSION_TYPE` for blank/non-string.
- `getSessionOptions(templates: Templates): SessionOption[]` returns options sorted by label (no built-in ordering). `isBuiltInSessionType` and `BUILT_IN_*` are deleted.
- `createEmptyDay(date, sessionType, templates: Templates = NO_TEMPLATES)`; `TemplateService.loadTemplates()` returns `{}` when the repository returns `null`.

- [ ] **Step 1: Copy the current `TEMPLATES` object verbatim into `sampleTemplates.testSupport.ts` as `SAMPLE_TEMPLATES`** (do this before deleting it from `constants.ts`).
- [ ] **Step 2: Write failing tests**
  - `sessionTypeRules.test.ts`: `getValidSessionType("  ")` equals `"unassigned"`; `getSessionOptions({})` equals `[]`; `getSessionOptions({ zeta: {...}, alpha: {...} })` returns `alpha` then `zeta`; `getSessionLabel("tennis")` equals `"Tennis"`.
  - `TemplateService.test.ts`: with a repository whose `readTemplates` resolves `null`, `loadTemplates()` resolves `{}`.
  - `templateRules.test.ts`: `sanitizeTemplates({ tennis: undefined })` yields `tennis` with empty `warmup` and `main` (no default rows).
  - `useTemplates.test.ts`: the hook's first render returns `templates` equal to `{}`.
- [ ] **Step 3: Run `npx vitest run application features/templates` and confirm the four new tests fail.**
- [ ] **Step 4: Implement.** Delete the three constants from `constants.ts`, add the two new ones. Replace each remaining `TEMPLATES` use with `NO_TEMPLATES` (repositories, `snapshotMigrations`, `utils.ts`, `useTemplates` initial state, `TemplateService`, the fallback in `sanitizeTemplates` becomes `EMPTY_TEMPLATE`). `getDefaultTemplate` returns `cloneTemplateData(EMPTY_TEMPLATE)`. Remove built-in label/order logic from `sessionTypeRules.ts`.
- [ ] **Step 5: Migrate the existing tests.** Replace `TEMPLATES` imports with `SAMPLE_TEMPLATES` from the testSupport file, and `'tennis'` default expectations with explicit values; where a test asserted the default session or the four options, assert the new behaviour instead (`unassigned`, `[]`).
- [ ] **Step 6: Verify.** Run `npx tsc --noEmit` (expect no output) and `npx vitest run application features infrastructure utils.test.ts` (expect all pass).
- [ ] **Step 7: Commit** `refactor: remove built-in sessions from the web core` (only if the owner approved committing).

### Task 2: Tracker without a default session

**Files:**
- Modify: `features/workout/state/useWorkoutTracker.ts` (the `currentDay` memo, currently `createEmptyDay(currentDate, "tennis", templates)`), `App.tsx` (the plan-schedule effect at ~l.118-129)
- Test: `features/workout/state/useWorkoutTracker.test.tsx`

**Interfaces:**
- Consumes: `UNASSIGNED_SESSION_TYPE`, `NO_TEMPLATES` from Task 1.
- Produces: with no stored day, `currentDay` is `createEmptyDay(currentDate, UNASSIGNED_SESSION_TYPE, templates)`; it is never written to storage until the user changes it.

- [ ] **Step 1: Write failing tests** in `useWorkoutTracker.test.tsx`: (a) with `{}` templates and no stored data, `currentDay.sessionType` equals `"unassigned"` and the repository's `saveAllData` is not called after mount; (b) after `changeSessionType("workout-a")`, `allData[currentDate].sessionType` equals `"workout-a"` and `saveAllData` is called once with it.
- [ ] **Step 2: Run `npx vitest run features/workout/state/useWorkoutTracker.test.tsx`; expect (a) fails (`tennis`).**
- [ ] **Step 3: Implement** the memo change; in `App.tsx` add an early return to the plan-schedule effect when `allSessionOptions.length === 0`.
- [ ] **Step 4: Run the file again; expect pass.**
- [ ] **Step 5: Commit** `feat: tracker no longer defaults the session to tennis`.

### Task 3: Empty state in the dashboard

**Files:**
- Create: `features/app-shell/components/DashboardContent/NoSessionsEmptyState.tsx`, `features/app-shell/components/DashboardContent/NoSessionsEmptyState.test.tsx`
- Modify: `features/app-shell/components/DashboardContent/DashboardContent.tsx`, `components/Header.tsx`, `App.tsx`
- Test: `components/Header.test.tsx` (extend), `features/app-shell` test for `DashboardContent` (extend or create next to it)

**Interfaces:**
- Produces `NoSessionsEmptyState: React.FC<{ onCreate: (label: string) => Promise<CreateSessionTypeResult>; onGenerateWithAi: () => void }>`. On submit calls `onCreate(trimmed label)`; on `status === "error"` shows `result.message` in a `role="alert"` element and keeps the input; on success it renders nothing special (the parent re-renders).
- `DashboardContent` gains props `hasSessions: boolean`, `onCreateFirstSession`, `onGenerateWithAi`; when `hasSessions` is false it renders only the empty state (no `MobileSessionControls`, no grid).
- `Header` gains `hasSessions: boolean`; when false, the Date, Session and Today controls are not rendered (upgrade button and navigation stay).
- `App.tsx`: `hasSessions = allSessionOptions.length > 0`; `handleCreateFirstSession = async (label) => { const r = await addSessionType(label); if (r.status === "success" && r.sessionType) changeSessionType(r.sessionType); return r; }`; `handleGenerateWithAi` removes `ONBOARDING_STORAGE_KEY` from localStorage and calls `setHasOnboarded(false)` (no confirm: there is no plan to lose). Only render the empty state after `areTemplatesLoaded`.

- [ ] **Step 1: Write failing tests.**
  - `NoSessionsEmptyState.test.tsx`: renders title `Create your first session`; typing `Workout A` and clicking `Create session` calls `onCreate("Workout A")`; when `onCreate` resolves `{ status: "error", message: "Enter a session type name using letters or numbers." }` the alert shows that message; clicking `or generate a plan with AI` calls `onGenerateWithAi`; empty input disables the button.
  - `Header.test.tsx`: with `hasSessions={false}` there is no `Date` or `Session` label and no `Today` button; with `true` they exist.
  - DashboardContent test: `hasSessions={false}` shows the empty state and no workout grid.
- [ ] **Step 2: Run `npx vitest run components features/app-shell`; expect the new tests to fail.**
- [ ] **Step 3: Implement** the component (Tailwind classes consistent with `MobileSessionControls`: `bg-surface/50 border border-border rounded-2xl p-3`), the props above, and the `App.tsx` wiring.
- [ ] **Step 4: Run the same command; expect pass. Run `npx tsc --noEmit`; expect no output.**
- [ ] **Step 5: Commit** `feat: empty state that asks for the first session`.

### Task 4: End-to-end and contract fixtures (web)

**Files:**
- Modify: `e2e/*.spec.ts` and `e2e/helpers/*` that assume the default sessions (find with `grep -rnE "tennis|Tennis day|Gym day|swim" e2e`), `contract/sanitize.contract.test.ts` and any other `contract/*.test.ts` importing `TEMPLATES`
- Create: `e2e/empty-state.spec.ts`
- Regenerate: `contract/*.fixtures.json`

**Interfaces:**
- Consumes: Task 3 UI strings. Specs that need sessions seed `daily-workout-tracker:templates:v1` with a templates snapshot via a helper `seedTemplates(page, templates)` added to `e2e/helpers`.

- [ ] **Step 1: Write `e2e/empty-state.spec.ts`:** (a) fresh visitor with onboarding skipped sees `Create your first session`, no `Tennis` text anywhere, and no Date/Session controls; (b) entering `Workout A` and clicking `Create session` shows the dashboard with `Workout A` selected; (c) entering `!!!` shows the alert and stays on the empty state; (d) a stored day of type `swim` with no templates is listed in History.
- [ ] **Step 2: Fix existing specs** to seed templates through the helper; keep their assertions.
- [ ] **Step 3: Contract tests:** import `NO_TEMPLATES` instead of `TEMPLATES`; rename the case `null raw falls back to the default session` to `null raw falls back to the unassigned session`. Run `UPDATE_CONTRACT=1 npx vitest run contract`, then `git diff --stat contract` and confirm only default-session/`tennis` expectations changed to `unassigned` with empty warmup/main.
- [ ] **Step 4: Verify.** `npx vitest run` (all pass); build with placeholder env (`VITE_SUPABASE_URL=https://placeholder.supabase.co VITE_SUPABASE_ANON_KEY=placeholder VITE_SUPABASE_REDIRECT_URL=http://localhost:5173 VITE_SYNC_API_BASE_URL=http://localhost:5173 npx vite build`), then `npx playwright test`; read the whole output for failures.
- [ ] **Step 5: Commit** `test: e2e and contract fixtures for the empty state`.

### Task 5: Flutter mirror

**Files:**
- Modify: `mobile/lib/domain/defaults.dart`, `mobile/lib/domain/rules.dart` (lines ~46, 51, 98, 127, 189), `mobile/lib/domain/session_types.dart`, `mobile/lib/domain/workout_transitions.dart` (~27, 44), `mobile/lib/state/workspace.dart` (~41, 105), `mobile/lib/state/workout_tracker.dart`, `mobile/lib/ui/dashboard/dashboard_screen.dart`, `mobile/lib/ui/onboarding/onboarding_screen.dart` (any text that promises or assumes the four sessions), `mobile/lib/data/sqlite_repositories.dart` (grep for `tennis`)
- Create: `mobile/lib/ui/dashboard/no_sessions_card.dart`, `mobile/test/ui/no_sessions_card_test.dart`
- Test: all `mobile/test/**` that reference `defaultTemplates`, `defaultSessionType` or the four sessions; `mobile/test/contract/*`

**Interfaces:**
- Dart mirrors of Task 1: remove `defaultTemplates`, `defaultSessionType`, `_builtInLabels`, `isBuiltInSessionType`; add `const unassignedSessionType = 'unassigned';` and `const noTemplates = <String, TemplateData>{};`. `getValidSessionType` returns `unassignedSessionType`; `getSessionOptions` sorts by label; the Templates default parameters become `noTemplates`; `Workspace._templates` starts as `noTemplates` and a `null` stored value stays `noTemplates`.
- `NoSessionsCard` widget with the same copy as the web (Global Constraints) and the same error display; `dashboard_screen.dart` shows it when `templates.isEmpty` and loaded.
- A test-only `sampleTemplates` map for Dart tests lives in `mobile/test/support/sample_templates.dart`.

- [ ] **Step 1: Write failing tests:** domain (`getValidSessionType('  ') == 'unassigned'`; `getSessionOptions({})` is empty), workspace (loads `{}` when nothing is stored), widget test for `NoSessionsCard` (title, create callback with the typed label, error text shown).
- [ ] **Step 2: Run `cd mobile && flutter test test/domain test/state test/ui/no_sessions_card_test.dart`; expect the new tests to fail.**
- [ ] **Step 3: Implement** the Dart changes above; move former-built-in data to the test support file and point the old tests at it.
- [ ] **Step 4: Verify.** `cd mobile && flutter analyze` (no issues) and `flutter test` (all pass, including `test/contract` against the regenerated fixtures from Task 4).
- [ ] **Step 5: Commit** `feat(mobile): no built-in sessions, empty state`.

### Task 6: Copy, docs and final verification

**Files:**
- Modify: `README.md` (Features/User Flow mention of starters or default sessions), `docs/NEXT_PHASES_README.md` and `supabase/tests/rls.test.sql` only if they describe built-in sessions as a product feature (leave SQL test data such as `'gym'` rows alone: they are just strings)

- [ ] **Step 1: Search** `grep -rniE "built-in|starter|tennis" README.md docs mobile/README.md`; update wording that says new accounts get starter sessions.
- [ ] **Step 2: Full check:** `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `cd mobile && flutter analyze && flutter test`, Playwright as in Task 4.
- [ ] **Step 3: Manual check on the local stack** (`npm run gym:up`, app at http://localhost:5180): new account, Skip, confirm the empty state; create `Workout A`; confirm the dashboard; delete it in Settings and confirm the empty state returns (existing delete rules may block deleting a session that has days: keep that behaviour and report it).
- [ ] **Step 4: Report** the results to the owner, with the exact commands run and their outcomes; ask before committing, pushing or opening a PR.
