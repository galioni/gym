const MINUTE = 60;
const HOUR = 3_600;
const DAY = 86_400;

import type { TranslateParams, TranslationKey } from "../../../application/i18n/translate";

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** A wait in plain language, rounded up so nobody retries too early: "1 minute", "5 hours", "2 days". */
export function formatRetryWait(seconds: number): string {
  if (seconds <= MINUTE) return "1 minute";
  if (seconds < HOUR) return plural(Math.ceil(seconds / MINUTE), "minute");
  if (seconds <= 48 * HOUR) return plural(Math.ceil(seconds / HOUR), "hour");
  return plural(Math.ceil(seconds / DAY), "day");
}

/** The same wait as formatRetryWait, in the reader's language. */
export function localizedRetryWait(
  t: (key: TranslationKey, params?: TranslateParams) => string,
  seconds: number
): string {
  const part = (n: number, one: TranslationKey, many: TranslationKey) => t(n === 1 ? one : many, { n });
  if (seconds <= MINUTE) return part(1, "onb.wait.minuteOne", "onb.wait.minuteMany");
  if (seconds < HOUR) return part(Math.ceil(seconds / MINUTE), "onb.wait.minuteOne", "onb.wait.minuteMany");
  if (seconds <= 48 * HOUR) return part(Math.ceil(seconds / HOUR), "onb.wait.hourOne", "onb.wait.hourMany");
  return part(Math.ceil(seconds / DAY), "onb.wait.dayOne", "onb.wait.dayMany");
}
