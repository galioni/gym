import { test, expect } from "@playwright/test";
import { buildMockSession, SUPABASE_SESSION_KEY } from "./helpers/mockSession";
import { seedTemplates } from "./helpers/seedTemplates";

const ONBOARDING_KEY = "daily-workout-tracker:onboarded:v1";
const WORKOUT_KEY = "daily-workout-tracker:v2";

const MOCK_SESSION = buildMockSession({ id: "user-e2e-empty", email: "empty@example.com" });

test.describe("No sessions yet (empty state)", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**placeholder.supabase.co/**", (route) => route.abort());
    await page.addInitScript(
      ({ sessionKey, sessionValue, onboardingKey }) => {
        localStorage.setItem(sessionKey, JSON.stringify(sessionValue));
        localStorage.setItem(onboardingKey, "true");
      },
      { sessionKey: SUPABASE_SESSION_KEY, sessionValue: MOCK_SESSION, onboardingKey: ONBOARDING_KEY }
    );
  });

  test("a fresh visitor is asked for a first session and sees no built-in sessions", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Create your first session" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Tennis")).toHaveCount(0);
    await expect(page.getByLabel("Session name")).toBeVisible();
    await expect(page.getByRole("button", { name: "Create session" })).toBeDisabled();
    // Date / Session / Today controls are hidden until a session exists.
    await expect(page.getByRole("button", { name: "Today" })).toHaveCount(0);
    await expect(page.locator('input[type="date"]')).toHaveCount(0);
  });

  test("creating a first session shows the dashboard with it selected", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Session name").fill("Workout A");
    await page.getByRole("button", { name: "Create session" }).click();

    await expect(page.getByRole("heading", { name: "Create your first session" })).toHaveCount(0);
    await expect(page.locator("select").filter({ hasText: "Workout A" }).first()).toHaveValue("workout-a", {
      timeout: 10_000,
    });
  });

  test("an invalid name shows an alert and stays on the empty state", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Session name").fill("!!!");
    await page.getByRole("button", { name: "Create session" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "Enter a session type name using letters or numbers." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Create your first session" })).toBeVisible();
    await expect(page.getByLabel("Session name")).toHaveValue("!!!");
  });

  test("a stored swim day with no sessions is still listed in History", async ({ page }) => {
    await page.addInitScript(
      ({ key }) => {
        localStorage.setItem(
          key,
          JSON.stringify({
            version: 1,
            updatedAt: "2026-06-02T10:00:00.000Z",
            data: {
              "2026-06-02": {
                date: "2026-06-02",
                sessionType: "swim",
                warmup: [],
                main: [],
                warmupNotes: "swim-history-check",
                mainNotes: "",
                warmupTimerMs: 0,
                mainTimerMs: 0,
                weight: "",
                checkNotes: "",
              },
            },
          })
        );
      },
      { key: WORKOUT_KEY }
    );
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Create your first session" })).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: "History" }).first().click();
    await expect(page.getByRole("heading", { name: "Workout History" })).toBeVisible();
    await expect(page.getByText("Swim", { exact: true })).toBeVisible();
  });
});

test.describe("With a seeded session", () => {
  test("the empty state is skipped and the session is selected", async ({ page }) => {
    await page.route("**placeholder.supabase.co/**", (route) => route.abort());
    await page.addInitScript(
      ({ sessionKey, sessionValue, onboardingKey }) => {
        localStorage.setItem(sessionKey, JSON.stringify(sessionValue));
        localStorage.setItem(onboardingKey, "true");
      },
      { sessionKey: SUPABASE_SESSION_KEY, sessionValue: MOCK_SESSION, onboardingKey: ONBOARDING_KEY }
    );
    await seedTemplates(page, { legs: { label: "Legs", main: [{ text: "Squat" }] } });
    await page.goto("/");

    await expect(page.locator("select").filter({ hasText: "Legs" }).first()).toHaveValue("legs", { timeout: 10_000 });
    await expect(page.getByRole("heading", { name: "Create your first session" })).toHaveCount(0);
  });
});
