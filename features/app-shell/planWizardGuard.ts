/**
 * Decides when the plan wizard may be dismissed by data that is already stored (an earlier install, or a cloud sync
 * landing). Kept apart from App.tsx so the rules can be tested without rendering the app.
 */

interface WizardProtectionInput {
  hasOnboarded: boolean;
  /** Plan details exist: the wizard is open to rebuild an existing plan. */
  hasSavedPlanParams: boolean;
  /** The wizard was opened from the empty state ("generate with AI"), where no plan params exist yet. */
  openedFromEmptyState: boolean;
}

/** The wizard is open on purpose, so arriving data must not dismiss it mid-flow. */
export function isPlanWizardProtected({
  hasOnboarded,
  hasSavedPlanParams,
  openedFromEmptyState,
}: WizardProtectionInput): boolean {
  return !hasOnboarded && (hasSavedPlanParams || openedFromEmptyState);
}

/** Templates or workouts in storage mean the account is set up, unless the wizard is open on purpose. */
export function shouldMarkOnboardedOnReload({
  isWizardProtected,
  hasStoredData,
}: {
  isWizardProtected: boolean;
  hasStoredData: boolean;
}): boolean {
  return !isWizardProtected && hasStoredData;
}
