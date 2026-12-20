import { DayData } from "../../types";
import { toLocalDateKey } from "../../utils";

/** The seven date keys (Monday first) of the week that contains `dateStr` (YYYY-MM-DD). */
export function getWeekDates(dateStr: string): string[] {
  const d = new Date(dateStr + "T00:00:00");
  const dow = d.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(d);
    date.setDate(d.getDate() + mondayOffset + i);
    return toLocalDateKey(date);
  });
}

/** A day counts as done as soon as any item is ticked. */
export function isDayDone(day: DayData): boolean {
  return [...day.warmup, ...day.main].some((item) => item.done);
}
