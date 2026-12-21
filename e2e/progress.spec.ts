import { test, expect, type Page } from "@playwright/test";
import { buildMockSession, SUPABASE_SESSION_KEY } from "./helpers/mockSession";
import { seedTemplates } from "./helpers/seedTemplates";

const ONBOARDING_KEY = "daily-workout-tracker:onboarded:v1";
const WORKOUT_KEY = "daily-workout-tracker:v2";
const MOCK_SESSION = buildMockSession({ id: "user-e2e-progress", email: "progress@example.com" });

const loggedDay = (date: string, kg: number) => ({
  date, sessionType: "legs", warmup: [],
  main: [{ id: `m-${date}`, text: "Squat", target: "2x8", done: true, sets: [{ kg: kg - 5, reps: 8, done: true }, { kg, reps: 6, done: true }] }],
  warmupNotes: "", mainNotes: "", warmupTimerMs: 0, mainTimerMs: 0, weight: "80", checkNotes: "",
});

async function seed(page: Page) {
  await page.route("**placeholder.supabase.co/**", (route) => route.abort());
  await page.addInitScript(
    ({ sessionKey, sessionValue, onboardingKey, workoutKey, days }) => {
      localStorage.setItem(sessionKey, JSON.stringify(sessionValue));
      localStorage.setItem(onboardingKey, "true");
      localStorage.setItem(workoutKey, JSON.stringify({ version: 1, updatedAt: "2026-12-10T10:00:00.000Z", data: days }));
    },
    {
      sessionKey: SUPABASE_SESSION_KEY, sessionValue: MOCK_SESSION, onboardingKey: ONBOARDING_KEY, workoutKey: WORKOUT_KEY,
      days: { "2026-12-01": loggedDay("2026-12-01", 60), "2026-12-08": loggedDay("2026-12-08", 65) },
    }
  );
  await seedTemplates(page, { legs: { label: "Legs", main: [{ text: "Squat", target: "2x8" }] } });
}

test.describe("Progress tab (390x844)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("shows the personal best, expands the sessions, and All days opens the day list and returns", async ({ page }) => {
    await seed(page);
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Progress" }).click();
    await expect(page.getByRole("heading", { name: "Progress" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Best: 65 kg × 6/)).toBeVisible();
    await expect(page.getByText("Body weight")).toBeVisible();

    await page.getByRole("button", { name: /Squat/ }).click();
    await expect(page.getByText("60 kg × 8, 65 kg × 6")).toBeVisible();

    await page.getByRole("button", { name: "All days" }).click();
    await expect(page.getByRole("heading", { name: "Workout History" })).toBeVisible();
    await expect(page.getByText("Body weight")).toHaveCount(0);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByRole("heading", { name: "Progress" })).toBeVisible();
  });
});

test.describe("Desktop (1280x800)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("has no tab bar", async ({ page }) => {
    await seed(page);
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
  });
});
