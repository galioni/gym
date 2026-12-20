import type { TranslationKey } from "./translate";

/** Brazilian Portuguese. Partial on purpose: a missing key falls back to English. */
export const pt: Partial<Record<TranslationKey, string>> = {
  "tab.today": "Hoje",
  "tab.plan": "Plano",
  "tab.progress": "Evolução",
  "tab.you": "Você",
  "tab.navLabel": "Navegação principal",
  "common.close": "Fechar",
  "today.start": "Começar treino",
  "today.dayOf": "Dia {n} de {total}",
  "settings.language": "Idioma",
};
