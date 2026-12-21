import type { TranslateParams, TranslationKey } from "../../application/i18n/translate";

type T = (key: TranslationKey, params?: TranslateParams) => string;

interface Rule {
  pattern: RegExp;
  key: TranslationKey;
  params?: (match: RegExpMatchArray, t: T) => TranslateParams;
}

const exact = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);

const WHAT_KEYS: Record<string, TranslationKey> = {
  "workout days": "err.what.workout_days",
  "session templates": "err.what.templates",
  plans: "err.what.plans",
  items: "err.what.items",
};

/** The collection names SyncService puts in its integrity message. */
const ENTITY_KEYS: Record<string, TranslationKey> = {
  templates: "err.what.templates",
  plans: "err.what.plans",
  settings: "err.what.settings",
};

/**
 * Messages that the application rules (session types, template validation, sync) return as English text. The
 * rules keep their wording because the Flutter app shares it through the contract tests, so the UI translates it
 * here instead. Each rule is checked against the real producer in localizeMessage.test.ts.
 */
const RULES: Rule[] = [
  { pattern: exact("Enter a session type name using letters or numbers."), key: "err.sessionNameInvalid" },
  { pattern: exact('The name "Unassigned" is reserved. Choose another name.'), key: "err.sessionNameReserved" },
  { pattern: /^Session type "(.*)" already exists\.$/, key: "err.sessionExists", params: (m) => ({ name: m[1] }) },
  { pattern: /^Session type "(.*)" added\.$/, key: "err.sessionAdded", params: (m) => ({ name: m[1] }) },
  { pattern: /^Session type "(.*)" not found\.$/, key: "err.sessionNotFound", params: (m) => ({ name: m[1] }) },
  { pattern: /^Session type "(.*)" deleted\.$/, key: "err.sessionDeleted", params: (m) => ({ name: m[1] }) },
  { pattern: exact("New name is the same as the current name."), key: "err.sessionSameName" },
  { pattern: /^Session type renamed to "(.*)"\.$/, key: "err.sessionRenamed", params: (m) => ({ name: m[1] }) },
  { pattern: exact("Exercise name is required."), key: "err.exerciseRequired" },
  { pattern: /^Exercise name must be <= (\d+) characters\.$/, key: "err.exerciseTooLong", params: (m) => ({ n: m[1] }) },
  { pattern: /^Target must be <= (\d+) characters\.$/, key: "err.targetTooLong", params: (m) => ({ n: m[1] }) },
  { pattern: exact("Failed to save template changes."), key: "err.templateSaveFailed" },
  { pattern: exact("Restore point not found."), key: "err.restoreNotFound" },
  { pattern: exact("Restore point workout data is corrupted."), key: "err.restoreWorkoutCorrupt" },
  { pattern: exact("Restore point template data is corrupted."), key: "err.restoreTemplatesCorrupt" },
  { pattern: exact("Restore point plans data is corrupted."), key: "err.restorePlansCorrupt" },
  { pattern: exact("Rollback completed from restore point."), key: "err.rollbackDone" },
  { pattern: exact("Sync completed."), key: "err.syncDone" },
  { pattern: exact("Conflicts detected. Choose Keep Local or Keep Cloud."), key: "err.syncConflicts" },
  {
    pattern: exact("Cloud sync mode is selected, but cloud repositories are unavailable. Check sync env vars."),
    key: "err.syncNoCloud",
  },
  {
    pattern: exact(
      "This browser holds another account's data, so nothing was synced. Choose \"Switch to this account\" or sign out."
    ),
    key: "err.syncOtherAccount",
  },
  { pattern: exact("Unknown sync error"), key: "err.syncUnknown" },
  { pattern: exact("Cloud sync is not configured."), key: "err.syncNotConfigured" },
  {
    pattern: exact("Cloud workout data failed integrity check and was not written locally."),
    key: "err.syncIntegrity",
  },
  {
    pattern: /^Cloud (\w+) data failed integrity check and was not written locally\.$/,
    key: "err.syncIntegrityOf",
    params: (m, t) => ({ what: ENTITY_KEYS[m[1]] ? t(ENTITY_KEYS[m[1]]) : m[1] }),
  },
  { pattern: exact("Missing authenticated session. Sign in again and retry sync."), key: "err.sessionMissing" },
  { pattern: /^Could not start the sync: (.*)$/s, key: "err.syncStartFailed", params: (m) => ({ detail: m[1] }) },
  { pattern: /^Could not read the sync allowance: (.*)$/s, key: "err.allowanceReadFailed", params: (m) => ({ detail: m[1] }) },
  { pattern: exact("Uploads are held back for this sync."), key: "err.syncUploadsHeld" },
  { pattern: exact("The Free plan syncs once every 30 days."), key: "err.allowance" },
  {
    pattern:
      /^Your account has reached its cloud storage limit for (.+?)\. Your data is safe on this device; delete older .+ to sync new ones\.$/,
    key: "err.limit",
    params: (m, t) => ({ what: WHAT_KEYS[m[1]] ? t(WHAT_KEYS[m[1]]) : m[1] }),
  },
  {
    pattern: exact(
      "The cloud refused a day older than the last 7 days that the Free plan keeps. This usually means this device's date or time is wrong, so please check it. Your data is safe on this device."
    ),
    key: "err.historyWindow",
  },
];

/** The message in the reader's language when it is one the application rules produce; anything else (server text) unchanged. */
export function localizeMessage(t: T, message: string): string {
  for (const rule of RULES) {
    const match = message.match(rule.pattern);
    if (match) return t(rule.key, rule.params?.(match, t));
  }
  return message;
}
