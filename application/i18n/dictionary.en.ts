/**
 * English is the source of truth: every key lives here, and `TranslationKey` is derived from it.
 * Placeholders look like {name}. Portuguese lives in dictionary.pt.ts and may lag behind (it falls back to this).
 */
export const en = {
  "tab.today": "Today",
  "tab.plan": "Plan",
  "tab.progress": "Progress",
  "tab.you": "You",
  "tab.navLabel": "Main navigation",
  "common.close": "Close",
  "today.start": "Start workout",
  "today.dayOf": "Day {n} of {total}",
  "settings.language": "Language",
} as const;
