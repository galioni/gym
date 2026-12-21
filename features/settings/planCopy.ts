import type { TranslateParams, TranslationKey } from "../../application/i18n/translate";
import { PLAN_FACTS } from "../../application/plans/planCatalog";

type T = (key: TranslationKey, params?: TranslateParams) => string;

/**
 * The Free/Pro summary of Settings in the reader's language. planCatalog keeps the English text (the Flutter app shares it
 * through contract/dashboard.contract.test.ts); the numbers still come from PLAN_FACTS, and the English dictionary entry
 * is checked against freePlanSummary() in planCopy.i18n.test.ts so the two cannot drift.
 */
export function billingCopy(t: T): { freeSummary: string; whenProEnds: string } {
  return {
    freeSummary: t("billing.freeSummary", {
      ai: PLAN_FACTS.free.aiPlansPerDay,
      days: PLAN_FACTS.free.syncEveryDays,
      perHour: PLAN_FACTS.pro.aiPlansPerHour,
    }),
    whenProEnds: t("billing.whenProEnds"),
  };
}
