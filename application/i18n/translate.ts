import { en } from "./dictionary.en";
import { pt } from "./dictionary.pt";
import type { Language } from "./language";

export type TranslationKey = keyof typeof en;
export type TranslateParams = Record<string, string | number>;

interface Dictionaries {
  en: Record<string, string>;
  pt: Partial<Record<string, string>>;
}

/** Pure lookup: the language's value, else English, else the key itself. Placeholders {name} are filled from params. */
export function translateFrom(dicts: Dictionaries, language: Language, key: string, params?: TranslateParams): string {
  const template = (language === "pt" ? dicts.pt[key] : undefined) ?? dicts.en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder
  );
}

export function translate(language: Language, key: TranslationKey, params?: TranslateParams): string {
  return translateFrom({ en, pt }, language, key, params);
}
