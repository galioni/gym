import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "./I18nProvider";
import { useLanguage, useT } from "./useI18n";
import { LanguageSelector } from "../settings/components/LanguageSelector";
import { LANGUAGE_STORAGE_KEY } from "../../application/i18n/language";

function stubStorage() {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  });
}

const Probe: React.FC = () => {
  const t = useT();
  const { language, setLanguage } = useLanguage();
  return (
    <div>
      <span data-testid="text">{t("tab.today")}</span>
      <span data-testid="lang">{language}</span>
      <button onClick={() => setLanguage("pt")}>go-pt</button>
    </div>
  );
};

describe("I18nProvider", () => {
  beforeEach(() => {
    stubStorage();
    document.documentElement.lang = "en";
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("renders English by default", () => {
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>
    );
    expect(screen.getByTestId("text").textContent).toBe("Today");
    expect(screen.getByTestId("lang").textContent).toBe("en");
  });

  it("switches to Portuguese, saves the choice and updates the document language", () => {
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>
    );
    fireEvent.click(screen.getByText("go-pt"));
    expect(screen.getByTestId("text").textContent).toBe("Hoje");
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("pt");
    expect(document.documentElement.lang).toBe("pt");
  });

  it("starts in the saved language", () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "pt");
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>
    );
    expect(screen.getByTestId("text").textContent).toBe("Hoje");
  });

  it("falls back to English when rendered without a provider", () => {
    render(<Probe />);
    expect(screen.getByTestId("text").textContent).toBe("Today");
  });
});

describe("LanguageSelector", () => {
  beforeEach(stubStorage);
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("offers English and Português and switches the provider language", () => {
    render(
      <I18nProvider>
        <LanguageSelector />
        <Probe />
      </I18nProvider>
    );
    expect(screen.getByRole("radio", { name: "English" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: "Português" }));
    expect(screen.getByTestId("text").textContent).toBe("Hoje");
    expect(screen.getByRole("radio", { name: "Português" }).getAttribute("aria-checked")).toBe("true");
  });
});
