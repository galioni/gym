export const TEMPLATE_STORAGE_KEY = "daily-workout-tracker:templates:v1";

export interface SeedTemplate {
  label?: string;
  warmup?: { text: string; target?: string }[];
  main?: { text: string; target?: string }[];
}

/**
 * Seeds the user's sessions before the app boots. The app ships with no built-in sessions, so specs that need
 * one must create it here. Call before page.goto.
 */
export async function seedTemplates(
  page: import("@playwright/test").Page,
  templates: Record<string, SeedTemplate>
): Promise<void> {
  const snapshot = {
    version: 1,
    updatedAt: "2026-06-01T10:00:00.000Z",
    templates: Object.fromEntries(
      Object.entries(templates).map(([id, t]) => [id, { label: t.label, warmup: t.warmup ?? [], main: t.main ?? [] }])
    ),
  };
  await page.addInitScript(
    ({ key, value }) => {
      localStorage.setItem(key, JSON.stringify(value));
    },
    { key: TEMPLATE_STORAGE_KEY, value: snapshot }
  );
}
