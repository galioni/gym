# No built-in sessions: a new account starts empty

Date: 2026-12-10 · Status: draft, awaiting owner approval · Size: project (web + Flutter + contract fixtures)

## Intent and why

A new user gets four sessions nobody created: Tennis day, Gym day, Swim day, Rest / Recovery. They come from code
(`constants.ts` `TEMPLATES`, `DEFAULT_SESSION_OPTIONS`, `DEFAULT_SESSION_TYPE = 'tennis'`, mirrored in
`mobile/lib/domain/defaults.dart` and `session_types.dart`), not from the account or the database. They reflect the
owner's own training and are wrong for anyone else. The onboarding "Skip" button already promises
"Skipping leaves you with an empty template list"; today that is false because `TemplateService.loadTemplates`
falls back to `TEMPLATES` when nothing is stored. Found by the owner on 2026-12-10 after creating a fresh local account and pressing Skip.

Owner's decision: remove the built-in sessions entirely (not just from the default list) and show an empty screen
that requires creating the first session.

## Goals

- A new account, local or cloud, has zero sessions until it creates or generates one.
- With zero sessions, the dashboard shows an empty state (approach B below). No workout can be logged until a session exists.
- No code path silently re-creates the four sessions (fallbacks, sanitizers, snapshot migration, sync, mobile).
- Web and Flutter behave the same and keep sharing `contract/*.json` fixtures.

## Non-goals

- No change to AI onboarding or plan generation, or to how sessions are created and edited in Settings.
- No new starter or sample sessions (explicitly rejected for now; revisit separately).
- No data migration that deletes or rewrites existing templates or workout days.

## Anti-goals (failure even if it "works")

- An existing account (the owner's two production accounts) loses sessions, templates or history.
- Web and mobile disagree about whether an account has sessions, so sync flaps.
- The app crashes or shows a blank screen when `templates` is `{}`.
- The empty state traps the user: Settings, account and sync stay reachable.

## Constraints

- Production Supabase auto-applies migrations when a PR merges to main; client code must tolerate the old schema. This design needs no migration.
- `tsc --noEmit` does not type-check `*.test.ts(x)`; Playwright serves `dist/`, so rebuild before e2e (see repo memory).
- The user merges PRs himself; CI (main job plus the Docker jobs) should be green first.
- Free templates cap is 5 (`row_limit`, `20261001140000_plan_row_limits.sql`), enforced only on insert.

## Approaches considered

- **A. Full-screen blocker.** Simplest, but the user cannot reach Settings or "generate with AI" without first creating a session they may not want.
- **B. Empty state inside the dashboard (chosen by the owner).** Header stays; the workout area becomes a card with a name field, "Create session", and "or generate a plan with AI". Date and Session controls are hidden until a session exists. More UI than A, but never traps the user.
- **C. Re-open the onboarding wizard with no skip.** Forces the AI flow and contradicts the Skip button the owner is keeping. Rejected.

## Design (approach B)

1. **Remove the built-ins.** Delete `TEMPLATES`, `DEFAULT_SESSION_OPTIONS`, `DEFAULT_SESSION_TYPE` from `constants.ts`; keep `EMPTY_TEMPLATE`. Every fallback to them becomes "no templates" (`{}`) or `EMPTY_TEMPLATE`:
   `TemplateService.loadTemplates`, `useTemplates` initial state, `templateRules.ts` (~l.125), `createEmptyDay`, `sanitizeDayData*` calls in `PostgresRepositories`, `LocalStorageWorkoutDataRepository`, `snapshotMigrations`.
2. **Session helpers.** In `sessionTypeRules.ts` drop `BUILT_IN_LABELS/ORDER` and `isBuiltInSessionType`. `getSessionOptions` returns user/AI sessions sorted by label. `getSessionLabel` derives the label from the id (already does).
3. **Zero sessions state.** When `templates` has no keys and loading is done, `DashboardContent` renders the empty-state card instead of the workout grid. `Header` and `MobileSessionControls` hide Date/Session/Today. Creating a session uses the existing `addSessionType`, then the dashboard opens on today with that session. "Generate a plan with AI" opens the existing onboarding wizard (same as Settings, AI Plan).
4. **No current day without a session.** The tracker must not fabricate a day with a default `sessionType` when there are no sessions. First-session creation is what creates today's day.
5. **Existing data.** Stored templates and days are untouched. A day whose `sessionType` has no template (e.g. old `tennis` days on an account with no stored templates) stays viewable in history with the label derived from its id; it is not deleted.
6. **Free cap.** Leave the cap at 5 and ship no migration. The "4 built-in starters + 1 of your own" comment in the old migration becomes stale; the new meaning is "5 of your own". This is my call, not the owner's; lowering it later is a one-line migration.
7. **Flutter.** Mirror 1-4 in `mobile/lib/domain/defaults.dart`, `session_types.dart`, `workout_tracker.dart`, `workspace.dart`, `sqlite_repositories.dart` and the dashboard and onboarding UI. Update the shared fixtures in `contract/*.json` and the mobile contract tests.
8. **Tests.** Update the ~25 web test files and the mobile tests that assume the four sessions. Add: empty-state render, create-first-session flow, Skip-leaves-zero-sessions, no re-seeding after deleting the last session, orphan-day history.
9. **Copy.** Fix `README.md` and the onboarding Skip text if wording changes. Update the stale comment in `rls.test.sql` / row-limit notes if they mention starters.

## Left to the builder

Component names and layout details of the empty-state card; exact hiding mechanics in Header; how history renders an orphan day; test fixtures; whether web and mobile ship as one PR or two (contract fixtures are shared, so they must at least land together on main).

## Builder-check findings (2026-12-10)

Answered from the project:
- **Production state (read-only query).** Both production accounts have 0 rows in `templates`. `deh.galioni@gmail.com` has 2 live days (`swim`, `tennis`); `galioni.dev@gmail.com` has none. Both have been running on the hardcoded fallback, so after this change they open on the empty state. Nothing is deleted. Call: no backfill; the owner re-creates sessions or generates a plan. The 2 orphan days stay in history.
- **"Deleted everything" vs "never stored".** Both read as `null`/`{}` today and the fallback was the only thing that treated them differently. With the fallback gone both mean "zero sessions", so no marker or tombstone is needed and sync/snapshot format is unchanged. A second device that still holds templates pushes them as ordinary sync, which is not re-seeding built-ins.
- **Gate.** The empty state shows when templates are empty and loading is done. Plans do not matter: AI generation saves templates (README, User Flow step 2). `addSessionType` (`createSessionType`) creates a blank `EMPTY_TEMPLATE` with `source: "user"`.

My calls (minor):
- With zero templates the tracker keeps an in-memory placeholder day that is never persisted; the first created session creates and persists today's day. Existing days remain reachable from History even when the dashboard shows the empty state.

Owner's answers:
- **Flutter is unreleased** (only on GitHub), so no compatibility window is needed; web and mobile change together.
- **Free cap**: not answered; stays at 5 as stated in Design item 6 (my call, one-line migration to lower it later).

## Risks and open points

- An existing local-only (never synced) user whose templates were never saved will see the empty state, while their old days stay in history. Production has only the owner's two accounts, so the real exposure is small; cloud accounts with stored templates are unaffected.
- Deleting the last session returns the user to the empty state; intended.
- The default `'tennis'` was also used as the session of a day created on first launch; removing it changes first-run day creation on both platforms.
