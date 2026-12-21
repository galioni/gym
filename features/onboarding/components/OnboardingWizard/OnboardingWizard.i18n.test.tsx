import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OnboardingWizard } from "./OnboardingWizard";
import { LanguageContext } from "../../../i18n/useI18n";
import { localizedRetryWait } from "../../utils/formatRetryWait";
import { formatRetryWait } from "../../utils/formatRetryWait";
import { translate } from "../../../../application/i18n/translate";

vi.mock("../../../auth/hooks/useAuthSession", () => ({ useAuthSession: () => ({ session: null }) }));
vi.mock("../../../billing/hooks/useSubscription", () => ({ useSubscription: () => ({ startCheckout: vi.fn() }) }));

function renderWizard(language: "en" | "pt", initialValues?: React.ComponentProps<typeof OnboardingWizard>["initialValues"]) {
  render(
    <LanguageContext.Provider value={{ language, setLanguage: () => undefined }}>
      <OnboardingWizard onComplete={vi.fn()} onSkip={vi.fn()} initialValues={initialValues} />
    </LanguageContext.Provider>
  );
}

describe("OnboardingWizard language", () => {
  afterEach(cleanup);

  it("asks the questions in Portuguese", () => {
    renderWizard("pt");
    expect(screen.getByText("Monte seu plano")).toBeTruthy();
    expect(screen.getByText("Qual é o seu objetivo?")).toBeTruthy();
    expect(screen.getByText("Ganhar força")).toBeTruthy();
    expect(screen.getByRole("radio", { name: "3 dias" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Gerar meu plano/ })).toBeTruthy();
    expect(screen.getByText(/Pular — vou montar meu plano manualmente/)).toBeTruthy();
  });

  it("keeps English for English", () => {
    renderWizard("en");
    expect(screen.getByText("Build your plan")).toBeTruthy();
    expect(screen.getByText("Build strength")).toBeTruthy();
    expect(screen.getByRole("radio", { name: "3 days" })).toBeTruthy();
    expect(screen.getByText("45 min")).toBeTruthy();
  });
});

describe("localizedRetryWait", () => {
  const tEn = (k: Parameters<typeof translate>[1], p?: Parameters<typeof translate>[2]) => translate("en", k, p);
  const tPt = (k: Parameters<typeof translate>[1], p?: Parameters<typeof translate>[2]) => translate("pt", k, p);

  it("matches formatRetryWait in English", () => {
    for (const seconds of [30, 60, 61, 600, 3600, 3601, 7200, 48 * 3600, 49 * 3600, 5 * 86400]) {
      expect(localizedRetryWait(tEn, seconds)).toBe(formatRetryWait(seconds));
    }
  });

  it("speaks Portuguese", () => {
    expect(localizedRetryWait(tPt, 30)).toBe("1 minuto");
    expect(localizedRetryWait(tPt, 600)).toBe("10 minutos");
    expect(localizedRetryWait(tPt, 7200)).toBe("2 horas");
    expect(localizedRetryWait(tPt, 5 * 86400)).toBe("5 dias");
  });
});
