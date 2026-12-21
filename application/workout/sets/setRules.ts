import { DayData, SetLog, WorkoutItem } from "../../../types";
import { MAX_KG, MAX_REPS, MAX_SETS_PER_ITEM } from "./setLimits";

const DEFAULT_SETS = 3;
const DEFAULT_REPS = 8;

export interface SetValues {
  kg: number;
  reps: number;
}

/** Planned sets from a target such as "3x8-12" or "4 x 6". Anything else ("30 s", "AMRAP", empty) counts as 3. */
export function parsePlannedSets(target: string | undefined): number {
  const match = /^\s*(\d+)\s*[x×]/i.exec(target ?? "");
  const sets = match ? Number(match[1]) : DEFAULT_SETS;
  return sets > 0 ? sets : DEFAULT_SETS;
}

/** Lower rep bound of "3x8-12" (8); 8 when the target has no reps part. */
export function repsFromTarget(target: string | undefined): number {
  const match = /[x×]\s*(\d+)/i.exec(target ?? "");
  const reps = match ? Number(match[1]) : DEFAULT_REPS;
  return reps > 0 && reps <= MAX_REPS ? reps : DEFAULT_REPS;
}

export function normalizeExerciseKey(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
}

const emptySet = (): SetLog => ({ kg: 0, reps: 0, done: false });

/** The item's sets padded with empty ones up to the planned count (never shrinks). */
export function plannedSets(item: WorkoutItem): SetLog[] {
  const sets = [...(item.sets ?? [])];
  const planned = Math.min(MAX_SETS_PER_ITEM, parsePlannedSets(item.target));
  while (sets.length < planned) sets.push(emptySet());
  return sets;
}

/** Done sets of the most recent day strictly before `beforeDate` that logged any for this exercise. */
export function findLastSets(allData: Record<string, DayData>, beforeDate: string, text: string): SetLog[] | undefined {
  const key = normalizeExerciseKey(text);
  const dates = Object.keys(allData).filter((date) => date < beforeDate).sort().reverse();
  for (const date of dates) {
    const day = allData[date];
    for (const entry of [...day.main, ...day.warmup]) {
      if (normalizeExerciseKey(entry.text) !== key) continue;
      const doneSets = (entry.sets ?? []).filter((set) => set.done);
      if (doneSets.length > 0) return doneSets;
    }
  }
  return undefined;
}

/** Starting stepper values for a set: the set's own values when already logged, else last time's same set, last time's last set, the previous set today, then the target. */
export function defaultsFor(item: WorkoutItem, last: SetLog[] | undefined, setIndex: number): SetValues {
  const pick = (set: SetLog | undefined): SetValues | undefined => (set ? { kg: set.kg, reps: set.reps } : undefined);
  const logged = (item.sets ?? []).filter((set) => set.done);
  return (
    (item.sets?.[setIndex]?.done ? pick(item.sets[setIndex]) : undefined) ??
    pick(last?.[setIndex]) ??
    pick(last?.[(last?.length ?? 0) - 1]) ??
    pick(logged[logged.length - 1]) ?? { kg: 0, reps: repsFromTarget(item.target) }
  );
}

const clamp = (value: number, max: number, decimals: 0 | 1): number => {
  if (Number.isNaN(value)) return 0;
  const bounded = Math.min(max, Math.max(0, value));
  return decimals === 1 ? Math.round(bounded * 10) / 10 : Math.round(bounded);
};

/** Records one set as done; the item turns done once every planned set is. An index outside 0..19 changes nothing. */
export function logSet(item: WorkoutItem, index: number, values: SetValues): WorkoutItem {
  if (!Number.isInteger(index) || index < 0 || index >= MAX_SETS_PER_ITEM) return item;
  const sets = plannedSets(item);
  while (sets.length <= index) sets.push(emptySet());
  sets[index] = { kg: clamp(values.kg, MAX_KG, 1), reps: clamp(values.reps, MAX_REPS, 0), done: true };
  const planned = Math.min(MAX_SETS_PER_ITEM, parsePlannedSets(item.target));
  const allDone = sets.slice(0, planned).every((set) => set.done);
  return { ...item, sets, done: item.done || allDone };
}

/** Skipping finishes the item without touching what was logged. */
export function skipItem(item: WorkoutItem): WorkoutItem {
  return { ...item, done: true };
}
