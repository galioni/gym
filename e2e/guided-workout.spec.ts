import { test, expect, type Page } from "@playwright/test";
import { buildMockSession, SUPABASE_SESSION_KEY } from "./helpers/mockSession";
import { seedTemplates } from "./helpers/seedTemplates";

const ONBOARDING_KEY = "daily-workout-tracker:onboarded:v1";
const MOCK_SESSION = buildMockSession({ id: "user-e2e-guided", email: "guided@example.com" });

async function signInWithTwoExercises(page: Page) {
  await page.route("**placeholder.supabase.co/**", (route) => route.abort());
  await page.addInitScript(
    ({ sessionKey, sessionValue, onboardingKey }) => {
      localStorage.setItem(sessionKey, JSON.stringify(sessionValue));
      localStorage.setItem(onboardingKey, "true");
    },
    { sessionKey: SUPABASE_SESSION_KEY, sessionValue: MOCK_SESSION, onboardingKey: ONBOARDING_KEY }
  );
  await seedTemplates(page, {
    legs: { label: "Legs", main: [{ text: "Squat", target: "2x8" }, { text: "Lunge", target: "2x10" }] },
  });
}

test.describe("Guided workout (390x844)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await signInWithTwoExercises(page);
    await page.goto("/");
  });

  test("logs sets, moves to the next exercise, keeps them after a reload and shows them in the checklist", async ({ page }) => {
    await page.getByRole("button", { name: "Start workout" }).click();
    await expect(page.getByRole("heading", { name: "Squat" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Set 1 of 2")).toBeVisible();

    await page.getByRole("textbox", { name: "Weight" }).fill("40");
    await page.getByRole("button", { name: "Complete set" }).click();
    await expect(page.getByText("40 kg × 8")).toBeVisible();
    await expect(page.getByText("Set 2 of 2")).toBeVisible();
    await expect(page.getByRole("button", { name: "Skip rest" })).toBeVisible();

    await page.waitForTimeout(500); // a tap right after the previous one is ignored on purpose (accidental double tap)
    await page.getByRole("button", { name: "Complete set" }).click();
    await expect(page.getByRole("heading", { name: "Lunge" })).toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { name: "Lunge" })).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: "Checklist" }).click();
    await expect(page.getByText("Squat")).toBeVisible();
    await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(1);
  });

  test("the back gesture closes the guided view and returns to Today", async ({ page }) => {
    await page.getByRole("button", { name: "Start workout" }).click();
    await expect(page.getByRole("heading", { name: "Squat" })).toBeVisible({ timeout: 10_000 });
    await page.goBack();
    await expect(page.getByRole("button", { name: "Start workout" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  });

  test("Finish after the last set returns to Today", async ({ page }) => {
    await page.getByRole("button", { name: "Start workout" }).click();
    for (let n = 0; n < 4; n++) {
      await page.waitForTimeout(500); // taps right after each other are ignored on purpose
      await page.getByRole("button", { name: "Complete set" }).click();
    }
    await expect(page.getByText("Workout complete")).toBeVisible();
    await page.getByRole("button", { name: "Finish" }).click();
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  });
});
