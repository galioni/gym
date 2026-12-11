import { describe, expect, it } from "vitest";
import { isPlanWizardProtected, shouldMarkOnboardedOnReload } from "./planWizardGuard";

describe("isPlanWizardProtected", () => {
  it("protects the wizard opened to rebuild an existing plan", () => {
    expect(isPlanWizardProtected({ hasOnboarded: false, hasSavedPlanParams: true, openedFromEmptyState: false })).toBe(true);
  });

  it("protects the wizard opened from the empty state, where no plan params exist yet", () => {
    expect(isPlanWizardProtected({ hasOnboarded: false, hasSavedPlanParams: false, openedFromEmptyState: true })).toBe(true);
  });

  it("does not protect the first-run wizard of an account with nothing saved", () => {
    expect(isPlanWizardProtected({ hasOnboarded: false, hasSavedPlanParams: false, openedFromEmptyState: false })).toBe(false);
  });

  it("protects nothing once onboarded, even with plan params saved", () => {
    expect(isPlanWizardProtected({ hasOnboarded: true, hasSavedPlanParams: true, openedFromEmptyState: false })).toBe(false);
    expect(isPlanWizardProtected({ hasOnboarded: true, hasSavedPlanParams: false, openedFromEmptyState: true })).toBe(false);
  });
});

describe("shouldMarkOnboardedOnReload", () => {
  it("marks the account onboarded when data arrives while the first-run wizard is open", () => {
    expect(shouldMarkOnboardedOnReload({ isWizardProtected: false, hasStoredData: true })).toBe(true);
  });

  it("does nothing when no data is stored", () => {
    expect(shouldMarkOnboardedOnReload({ isWizardProtected: false, hasStoredData: false })).toBe(false);
  });

  it("keeps a protected wizard open when a reload brings data", () => {
    expect(shouldMarkOnboardedOnReload({ isWizardProtected: true, hasStoredData: true })).toBe(false);
  });

  it("wizard opened from the empty state stays open across a reload with data", () => {
    const protectedWizard = isPlanWizardProtected({ hasOnboarded: false, hasSavedPlanParams: false, openedFromEmptyState: true });
    expect(shouldMarkOnboardedOnReload({ isWizardProtected: protectedWizard, hasStoredData: true })).toBe(false);
  });

  it("once the wizard is completed or skipped (flag cleared, onboarded) it is no longer protected", () => {
    const afterFinish = isPlanWizardProtected({ hasOnboarded: true, hasSavedPlanParams: false, openedFromEmptyState: false });
    expect(afterFinish).toBe(false);
    expect(shouldMarkOnboardedOnReload({ isWizardProtected: afterFinish, hasStoredData: true })).toBe(true);
  });
});
