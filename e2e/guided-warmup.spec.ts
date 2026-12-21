import { test, expect } from "@playwright/test";
import { buildMockSession, SUPABASE_SESSION_KEY } from "./helpers/mockSession";
import { seedTemplates } from "./helpers/seedTemplates";

const ONBOARDING_KEY = "daily-workout-tracker:onboarded:v1";
const MOCK_SESSION = buildMockSession({ id: "user-e2e-warmup", email: "warmup@example.com" });

test.describe("Guided workout warm-up (390x844)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await page.route("**placeholder.supabase.co/**", (route) => route.abort());
    await page.addInitScript(
      ({ sessionKey, sessionValue, onboardingKey }) => {
        localStorage.setItem(sessionKey, JSON.stringify(sessionValue));
        localStorage.setItem(onboardingKey, "true");
      },
      { sessionKey: SUPABASE_SESSION_KEY, sessionValue: MOCK_SESSION, onboardingKey: ONBOARDING_KEY }
    );
    await seedTemplates(page, {
      legs: {
        label: "Legs",
        warmup: [{ text: "Bike", target: "5 min" }, { text: "Leg swings", target: "2 x 10" }],
        main: [{ text: "Squat", target: "2x8" }],
      },
    });
    await page.goto("/");
  });

  test("Start workout opens on the warm-up, which is kept after a reload, then moves on to the exercises", async ({ page }) => {
    await page.getByRole("button", { name: "Start workout" }).click();
    await expect(page.getByRole("heading", { name: "Warm-up" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Leg swings")).toBeVisible();

    await page.getByRole("checkbox", { name: /Bike/ }).click();
    await expect(page.getByRole("checkbox", { name: /Bike/ })).toBeChecked();

    await page.reload();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { name: "Warm-up" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("checkbox", { name: /Bike/ })).toBeChecked();

    await page.getByRole("button", { name: "Skip warm-up" }).click();
    await expect(page.getByRole("heading", { name: "Squat" })).toBeVisible();
  });
});
