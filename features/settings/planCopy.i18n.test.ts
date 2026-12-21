import { describe, expect, it } from "vitest";
import { translate } from "../../application/i18n/translate";
import { PLAN_FACTS, WHEN_PRO_ENDS, freePlanSummary } from "../../application/plans/planCatalog";
import { billingCopy } from "./planCopy";

describe("plan copy language", () => {
  it("is word for word the contract text in English", () => {
    const copy = billingCopy((key, params) => translate("en", key, params));
    expect(copy.freeSummary).toBe(freePlanSummary());
    expect(copy.whenProEnds).toBe(WHEN_PRO_ENDS);
  });

  it("is Portuguese, with the numbers from the plan facts", () => {
    const copy = billingCopy((key, params) => translate("pt", key, params));
    expect(copy.freeSummary).toContain(`${PLAN_FACTS.free.syncEveryDays} dias`);
    expect(copy.freeSummary).toContain(`${PLAN_FACTS.pro.aiPlansPerHour} planos com IA por hora`);
    expect(copy.whenProEnds).toMatch(/Se o Pro terminar, nada é apagado/);
  });
});
