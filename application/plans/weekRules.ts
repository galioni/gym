import { DayData, Plan, WeekDay } from "../../types";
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

/** The session the plan schedules for the weekday of `date`, or null (no plan, no schedule, or a rest day). */
export function scheduledSessionFor(plan: Plan | null | undefined, date: string): string | null {
  if (!plan?.schedule) return null;
  const weekday = getWeekDates(date).indexOf(date) as WeekDay;
  return plan.schedule[weekday] ?? null;
}
