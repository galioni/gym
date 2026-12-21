import { DayData, Plan, SetLog } from "../../types";
import { toLocalDateKey } from "../../utils";
import { getWeekDates, isDayDone } from "../plans/weekRules";
import { normalizeExerciseKey } from "../workout/sets/setRules";

export interface WeekConsistency {
  weekStart: string;
  completed: number;
  /** Sessions the plan schedules per week; null when there is no plan (or it has no sessions). */
  scheduled: number | null;
  percent: number | null;
}

function scheduledPerWeek(plan: Plan | null | undefined): number | null {
  if (!plan) return null;
  const scheduledDays = plan.schedule ? Object.values(plan.schedule).filter((session) => session != null).length : 0;
  const count = scheduledDays > 0 ? scheduledDays : plan.sessionIds.length;
  return count > 0 ? count : null;
}

/** The last `weeks` weeks (Monday first), oldest first, the last being the week of `today`. */
export function weeklyConsistency(
  allData: Record<string, DayData>,
  plan: Plan | null | undefined,
  today: string,
  weeks = 8
): WeekConsistency[] {
  const scheduled = scheduledPerWeek(plan);
  const currentMonday = new Date(`${getWeekDates(today)[0]}T00:00:00`);
  return Array.from({ length: weeks }, (_, index) => {
    const monday = new Date(currentMonday);
    monday.setDate(currentMonday.getDate() - 7 * (weeks - 1 - index));
    const weekStart = toLocalDateKey(monday);
    const completed = getWeekDates(weekStart).filter((date) => allData[date] && isDayDone(allData[date])).length;
    return {
      weekStart,
      completed,
      scheduled,
      percent: scheduled === null ? null : Math.min(100, Math.round((completed / scheduled) * 100)),
    };
  });
}

export interface ExerciseSession {
  date: string;
  topKg: number;
  topReps: number;
  sets: SetLog[];
}

export interface ExerciseProgress {
  key: string;
  name: string;
  /** Oldest first. */
  sessions: ExerciseSession[];
  best: { kg: number; reps: number; date: string };
}

const isBetter = (a: { kg: number; reps: number }, b: { kg: number; reps: number }) =>
  a.kg > b.kg || (a.kg === b.kg && a.reps > b.reps);

/** Per-exercise history of the done sets of `main` items, matched by normalised name. */
export function exerciseProgress(allData: Record<string, DayData>): ExerciseProgress[] {
  const byKey = new Map<string, { name: string; sessions: Map<string, SetLog[]> }>();
  const dates = Object.keys(allData).sort();

  for (const date of dates) {
    for (const entry of allData[date].main) {
      const doneSets = (entry.sets ?? []).filter((set) => set.done && set.reps > 0);
      if (doneSets.length === 0) continue;
      const key = normalizeExerciseKey(entry.text);
      const record = byKey.get(key) ?? { name: entry.text.trim(), sessions: new Map<string, SetLog[]>() };
      record.name = entry.text.trim(); // dates ascend, so the last write is the latest name
      record.sessions.set(date, [...(record.sessions.get(date) ?? []), ...doneSets]);
      byKey.set(key, record);
    }
  }

  const result: ExerciseProgress[] = [];
  for (const [key, record] of byKey) {
    const sessions: ExerciseSession[] = [...record.sessions.entries()].map(([date, sets]) => {
      const top = sets.reduce((best, set) => (isBetter(set, best) ? set : best));
      return { date, topKg: top.kg, topReps: top.reps, sets };
    });
    let best = { kg: sessions[0].topKg, reps: sessions[0].topReps, date: sessions[0].date };
    for (const session of sessions) {
      if (isBetter({ kg: session.topKg, reps: session.topReps }, best)) {
        best = { kg: session.topKg, reps: session.topReps, date: session.date };
      }
    }
    result.push({ key, name: record.name, sessions, best });
  }

  return result.sort((a, b) => b.sessions[b.sessions.length - 1].date.localeCompare(a.sessions[a.sessions.length - 1].date));
}
