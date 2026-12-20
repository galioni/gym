import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "./dictionary.en";
import { pt } from "./dictionary.pt";
import { DEFAULT_LANGUAGE, LANGUAGE_STORAGE_KEY, readLanguage, saveLanguage } from "./language";
import { translate, translateFrom, TranslationKey } from "./translate";

function stubStorage() {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  });
}

describe("translate", () => {
  it("returns the English text for en and the Portuguese text for pt", () => {
    expect(translate("en", "tab.today")).toBe("Today");
    expect(translate("pt", "tab.today")).toBe("Hoje");
  });

  it("falls back to English when Portuguese has no value for a key", () => {
    const dicts = { en: { a: "Hello", b: "Only English" }, pt: { a: "Olá" } };
    expect(translateFrom(dicts, "pt", "a")).toBe("Olá");
    expect(translateFrom(dicts, "pt", "b")).toBe("Only English");
  });

  it("returns the key itself for an unknown key and never throws", () => {
    expect(translate("en", "does.not.exist" as TranslationKey)).toBe("does.not.exist");
    expect(translate("pt", "does.not.exist" as TranslationKey)).toBe("does.not.exist");
  });

  it("replaces {name} placeholders and leaves unknown ones untouched", () => {
    expect(translate("en", "today.dayOf", { n: 1, total: 7 })).toBe("Day 1 of 7");
    expect(translate("pt", "today.dayOf", { n: 1, total: 7 })).toBe("Dia 1 de 7");
    expect(translate("en", "today.dayOf", { n: 1 })).toBe("Day 1 of {total}");
  });

  it("only has Portuguese keys that exist in English", () => {
    for (const key of Object.keys(pt)) expect(key in en).toBe(true);
  });
});

describe("language storage", () => {
  beforeEach(stubStorage);
  afterEach(() => vi.unstubAllGlobals());

  it("defaults to English for empty or invalid storage", () => {
    expect(DEFAULT_LANGUAGE).toBe("en");
    expect(readLanguage()).toBe("en");
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "fr");
    expect(readLanguage()).toBe("en");
  });

  it("falls back to English when storage throws", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    });
    expect(readLanguage()).toBe("en");
    expect(() => saveLanguage("pt")).not.toThrow();
  });

  it("round-trips a saved language", () => {
    saveLanguage("pt");
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("pt");
    expect(readLanguage()).toBe("pt");
  });
});
