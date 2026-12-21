import { test, expect } from "@playwright/test";
import { buildMockSession, SUPABASE_SESSION_KEY } from "./helpers/mockSession";
import { seedTemplates } from "./helpers/seedTemplates";

const ONBOARDING_KEY = "daily-workout-tracker:onboarded:v1";
const MOCK_SESSION = buildMockSession({ id: "user-e2e-plan", email: "plan@example.com" });

test.describe("Set up a plan from Today (390x844)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the card takes you to the Plans section of Settings", async ({ page }) => {
    await page.route("**placeholder.supabase.co/**", (route) => route.abort());
    await page.addInitScript(
      ({ sessionKey, sessionValue, onboardingKey }) => {
        localStorage.setItem(sessionKey, JSON.stringify(sessionValue));
        localStorage.setItem(onboardingKey, "true");
      },
      { sessionKey: SUPABASE_SESSION_KEY, sessionValue: MOCK_SESSION, onboardingKey: ONBOARDING_KEY }
    );
    await seedTemplates(page, { legs: { label: "Legs", main: [{ text: "Squat", target: "2x8" }] } });
    await page.goto("/");

    await expect(page.getByText("No plan yet")).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "Set up a plan" }).click();
    await expect(page.getByRole("heading", { name: "Plans", exact: true })).toBeInViewport({ timeout: 10_000 });
  });
});
