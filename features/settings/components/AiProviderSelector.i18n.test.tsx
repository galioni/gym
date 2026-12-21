import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AiProviderSelector } from "./AiProviderSelector";
import { LanguageContext } from "../../i18n/useI18n";

vi.mock("../hooks/useUserSettings", () => ({
  useUserSettings: () => ({
    aiProvider: "google",
    enabledProviders: ["google", "anthropic"],
    isLoading: false,
    setAiProvider: vi.fn(),
  }),
}));
vi.mock("../../billing/hooks/useSubscription", () => ({
  useSubscription: () => ({ subscription: { plan: "free", status: "inactive" }, startCheckout: vi.fn() }),
}));

function renderSelector(language: "en" | "pt") {
  render(
    <LanguageContext.Provider value={{ language, setLanguage: () => undefined }}>
      <AiProviderSelector />
    </LanguageContext.Provider>
  );
}

describe("AiProviderSelector language", () => {
  afterEach(cleanup);

  it("shows the provider picker in Portuguese", () => {
    renderSelector("pt");
    expect(screen.getByText("Provedor de IA")).toBeTruthy();
    expect(screen.getByText(/Claude e ChatGPT estão incluídos no Pro/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Claude/ }).getAttribute("title")).toBe("Requer o plano Pro");
  });

  it("keeps English for English", () => {
    renderSelector("en");
    expect(screen.getByText("AI Provider")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Claude/ }).getAttribute("title")).toBe("Requires Pro plan");
  });
});
