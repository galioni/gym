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
  "today.continue": "Continue workout",
  "today.review": "View workout",
  "today.restDay": "Rest day",
  "today.trainAnyway": "Train anyway",
  "today.comingUp": "Coming up",
  "today.exercises": "{n} exercises",
  "today.sets": "{n} sets",
  "today.minutes": "~{n} min",
  "today.changeSession": "Change session",
  "today.date": "Date",
  "today.backToToday": "Back to today",
  "today.nextUp": "Next: {label}",
  "plan.rest": "Rest",
  "plan.done": "Done",
  "plan.empty.title": "No plan yet",
  "plan.empty.body": "Create a plan to see your training week here.",
  "plan.manage": "Manage plans",
  "plan.thisWeek": "This week",
} as const;
