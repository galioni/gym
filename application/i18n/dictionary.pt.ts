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
  "today.continue": "Continuar treino",
  "today.review": "Ver treino",
  "today.restDay": "Dia de descanso",
  "today.trainAnyway": "Treinar mesmo assim",
  "today.comingUp": "Próximos dias",
  "today.exercises": "{n} exercícios",
  "today.sets": "{n} séries",
  "today.minutes": "~{n} min",
  "today.changeSession": "Trocar sessão",
  "today.date": "Data",
  "today.backToToday": "Voltar para hoje",
  "today.nextUp": "Próximo: {label}",
};
