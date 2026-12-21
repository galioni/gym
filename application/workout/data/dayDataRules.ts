import { DayData, SetLog, Templates } from "../../../types";
import { MAX_KG, MAX_REPS, MAX_SETS_PER_ITEM } from "../sets/setLimits";
import { createEmptyDay } from "../../../utils";
import { getValidSessionType } from "../sessionTypes/sessionTypeRules";

const clampNumber = (value: unknown, max: number, decimals: 0 | 1): number => {
  if (typeof value !== "number" || Number.isNaN(value)) return 0;
  const clamped = Math.min(max, Math.max(0, value));
  return decimals === 1 ? Math.round(clamped * 10) / 10 : Math.round(clamped);
};

/**
 * Valid logged sets, or undefined when there are none. The caller must OMIT the key on undefined: the content hash
 * includes explicit undefined keys, so writing `sets: undefined` would change the hash of every existing day.
 */
export function sanitizeSets(raw: unknown): SetLog[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const sets = raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object" && !Array.isArray(entry))
    .slice(0, MAX_SETS_PER_ITEM)
    .map((entry) => ({
      kg: clampNumber(entry.kg, MAX_KG, 1),
      reps: clampNumber(entry.reps, MAX_REPS, 0),
      done: Boolean(entry.done),
    }));
  return sets.length > 0 ? sets : undefined;
}

/**
 * Coerces unknown day payload into a safe DayData shape with section-level recovery.
 */
export function sanitizeDayData(raw: unknown, date: string, templates: Templates): DayData {
  const record = (raw && typeof raw === "object" ? raw : {}) as Partial<DayData>;
  const sessionType = getValidSessionType(record.sessionType);
  const baseline = createEmptyDay(date, sessionType, templates);

  const normalizeItems = (items: unknown, fallback: DayData["warmup"]) => {
    if (!Array.isArray(items)) {
      return fallback;
    }
    const normalized = items
      .map((item) => (item && typeof item === "object" ? item : null))
      .filter((item): item is { id?: string; text?: string; target?: string; videoUrl?: string; done?: boolean; sets?: unknown } => Boolean(item))
      .map((item, index) => {
        const sets = sanitizeSets(item.sets);
        return {
          id: typeof item.id === "string" && item.id.length > 0 ? item.id : `${date}-${index}`,
          text: typeof item.text === "string" ? item.text : "",
          target: typeof item.target === "string" ? item.target : undefined,
          videoUrl: typeof item.videoUrl === "string" && item.videoUrl.trim().length > 0 ? item.videoUrl.trim() : undefined,
          done: Boolean(item.done),
          ...(sets ? { sets } : {}),
        };
      })
      .filter((item) => item.text.trim().length > 0);

    return normalized.length > 0 ? normalized : fallback;
  };

  return {
    ...baseline,
    sessionType,
    warmup: normalizeItems(record.warmup, baseline.warmup),
    main: normalizeItems(record.main, baseline.main),
    warmupNotes: typeof record.warmupNotes === "string" ? record.warmupNotes : baseline.warmupNotes,
    mainNotes: typeof record.mainNotes === "string" ? record.mainNotes : baseline.mainNotes,
    warmupTimerMs: typeof record.warmupTimerMs === "number" ? Math.max(0, record.warmupTimerMs) : baseline.warmupTimerMs,
    mainTimerMs: typeof record.mainTimerMs === "number" ? Math.max(0, record.mainTimerMs) : baseline.mainTimerMs,
    weight: typeof record.weight === "string" ? record.weight : baseline.weight,
    checkNotes: typeof record.checkNotes === "string" ? record.checkNotes : baseline.checkNotes,
  };
}

export function sanitizeDayDataRecord(
  raw: unknown,
  templates: Templates
): Record<string, DayData> {
  if (!raw || typeof raw !== "object") {
    return {};
  }

  const input = raw as Record<string, unknown>;
  return Object.entries(input).reduce<Record<string, DayData>>((accumulator, [date, value]) => {
    accumulator[date] = sanitizeDayData(value, date, templates);
    return accumulator;
  }, {});
}