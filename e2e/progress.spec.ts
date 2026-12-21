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

const manyExercisesDay = (date: string) => ({
  ...loggedDay(date, 60),
  main: Array.from({ length: 25 }, (_, i) => ({
    id: `x-${i}`, text: `Exercise ${i}`, target: "2x8", done: true, sets: [{ kg: 20 + i, reps: 8, done: true }],
  })),
});

test.describe("Progress tab (390x844)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("All days and Back start at the top of the page, even from the bottom of a long list", async ({ page }) => {
    await page.route("**placeholder.supabase.co/**", (route) => route.abort());
    await page.addInitScript(
      ({ sessionKey, sessionValue, onboardingKey, workoutKey, days }) => {
        localStorage.setItem(sessionKey, JSON.stringify(sessionValue));
        localStorage.setItem(onboardingKey, "true");
        localStorage.setItem(workoutKey, JSON.stringify({ version: 1, updatedAt: "2026-12-10T10:00:00.000Z", data: days }));
      },
      {
        sessionKey: SUPABASE_SESSION_KEY, sessionValue: MOCK_SESSION, onboardingKey: ONBOARDING_KEY, workoutKey: WORKOUT_KEY,
        days: { "2026-12-08": manyExercisesDay("2026-12-08") },
      }
    );
    await seedTemplates(page, { legs: { label: "Legs", main: [{ text: "Squat", target: "2x8" }] } });
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Progress" }).click();
    await expect(page.getByRole("heading", { name: "Progress" })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "All days" }).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
    await page.getByRole("button", { name: "All days" }).click();
    await expect(page.getByRole("heading", { name: "Workout History" })).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByRole("heading", { name: "Progress" })).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("leaving the Progress tab while on All days returns to the overview next time", async ({ page }) => {
    await seed(page);
    await page.goto("/");
    const tabs = page.getByRole("navigation", { name: "Main navigation" });
    await tabs.getByRole("button", { name: "Progress" }).click();
    await page.getByRole("button", { name: "All days" }).click();
    await expect(page.getByRole("heading", { name: "Workout History" })).toBeVisible();
    await tabs.getByRole("button", { name: "Today" }).click();
    await tabs.getByRole("button", { name: "Progress" }).click();
    await expect(page.getByRole("heading", { name: "Progress" })).toBeVisible();
  });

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

  test("has no tab bar, and History from the header still shows the body-weight card", async ({ page }) => {
    await seed(page);
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
    await page.getByTitle("History").click();
    await expect(page.getByRole("heading", { name: "Workout History" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Body weight")).toBeVisible();
  });
});
