import { createContext, useCallback, useContext } from "react";
import { DEFAULT_LANGUAGE, Language } from "../../application/i18n/language";
import { translate, TranslateParams, TranslationKey } from "../../application/i18n/translate";

export interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
}

/** Outside a provider (isolated component tests) the interface is English and switching does nothing. */
export const LanguageContext = createContext<LanguageContextValue>({
  language: DEFAULT_LANGUAGE,
  setLanguage: () => undefined,
});

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function useT(): (key: TranslationKey, params?: TranslateParams) => string {
  const { language } = useContext(LanguageContext);
  return useCallback((key: TranslationKey, params?: TranslateParams) => translate(language, key, params), [language]);
}
