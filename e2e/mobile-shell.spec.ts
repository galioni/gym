import { test, expect, type Page } from "@playwright/test";
import { buildMockSession, SUPABASE_SESSION_KEY } from "./helpers/mockSession";
import { seedTemplates } from "./helpers/seedTemplates";

const ONBOARDING_KEY = "daily-workout-tracker:onboarded:v1";
const MOCK_SESSION = buildMockSession({ id: "user-e2e-mobile", email: "mobile@example.com" });

async function signInWithOneSession(page: Page) {
  await page.route("**placeholder.supabase.co/**", (route) => route.abort());
  await page.addInitScript(
    ({ sessionKey, sessionValue, onboardingKey }) => {
      localStorage.setItem(sessionKey, JSON.stringify(sessionValue));
      localStorage.setItem(onboardingKey, "true");
    },
    { sessionKey: SUPABASE_SESSION_KEY, sessionValue: MOCK_SESSION, onboardingKey: ONBOARDING_KEY }
  );
  await seedTemplates(page, { legs: { label: "Legs", main: [{ text: "Squat" }] } });
}

test.describe("iPhone shell (390x844)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await signInWithOneSession(page);
    await page.goto("/");
  });

  test("opens on Today with the tab bar", async ({ page }) => {
    const tabs = page.getByRole("navigation", { name: "Main navigation" });
    await expect(tabs).toBeVisible({ timeout: 10_000 });
    for (const name of ["Today", "Plan", "Progress", "You"]) {
      await expect(tabs.getByRole("button", { name })).toBeVisible();
    }
    await expect(page.getByRole("heading", { name: "Legs" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Start workout" })).toBeVisible();
  });

  test("Start opens the workout full screen and the back gesture returns to Today", async ({ page }) => {
    await page.getByRole("button", { name: "Start workout" }).click();
    await expect(page.getByText("Squat")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Close" })).toBeVisible();

    await page.goBack();
    await expect(page.getByRole("button", { name: "Start workout" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  });

  test("You tab offers the account email and Sign out, which the removed hamburger menu used to hold", async ({ page }) => {
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "You" }).click();
    await expect(page.getByText("Signed in as mobile@example.com")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  });

  test("switching to Portuguese translates the tabs and survives a reload", async ({ page }) => {
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "You" }).click();
    await page.getByRole("radio", { name: "Português" }).click();
    const tabs = page.getByRole("navigation", { name: "Navegação principal" });
    await expect(tabs.getByRole("button", { name: "Hoje" })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button", { name: "Hoje" })).toBeVisible({
      timeout: 10_000,
    });
  });
});

test.describe("Desktop shell (1280x800)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("has no tab bar", async ({ page }) => {
    await signInWithOneSession(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Legs" })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
  });
});
