import { plannedSets } from "../../application/workout/sets/setRules";
import { DayData, Plan, SessionOption, Templates, WeekDay, WorkoutItem } from "../../types";
import { getWeekDates, isDayDone } from "../../application/plans/weekRules";
import { toLocalDateKey } from "../../utils";
import { parsePlannedSets } from "../../application/workout/sets/setRules";

const WEEK_DAYS: readonly WeekDay[] = [0, 1, 2, 3, 4, 5, 6];

export interface UpcomingDay {
  date: string;
  weekday: WeekDay;
  sessionType: string;
  label: string;
  done: boolean;
}

export interface PlannedExercise {
  id: string;
  text: string;
  target?: string;
  plannedSets: number;
  doneSets: number;
  done: boolean;
}

export interface TodayModel {
  label: string;
  focus?: string;
  exerciseCount: number;
  setCount: number;
  estimatedMinutes: number;
  dayNumber: number | null;
  dayCount: number | null;
  isRestDay: boolean;
  /** The day's main exercises in order (empty on a rest day). */
  exercises: PlannedExercise[];
  warmup: PlannedExercise[];
  upcoming: UpcomingDay[];
}

const toPlanned = (item: WorkoutItem): PlannedExercise => ({
  id: item.id,
  text: item.text,
  target: item.target,
  plannedSets: plannedSets(item).length,
  doneSets: (item.sets ?? []).filter((set) => set.done).length,
  done: item.done,
});

export { parsePlannedSets };

function estimateMinutes(exerciseCount: number, setCount: number): number {
  if (exerciseCount === 0) return 0;
  return Math.round((setCount * 2.2 + 5) / 5) * 5;
}

export function buildTodayModel(input: {
  currentDate: string;
  currentDay: DayData;
  plan?: Plan;
  templates: Templates;
  sessionOptions: SessionOption[];
  allData: Record<string, DayData>;
}): TodayModel {
  const { currentDate, currentDay, plan, templates, sessionOptions, allData } = input;
  const labelFor = (sessionType: string) =>
    sessionOptions.find((o) => o.value === sessionType)?.label ?? templates[sessionType]?.label ?? sessionType;

  const exerciseCount = currentDay.main.length;
  const setCount = currentDay.main.reduce((sum, item) => sum + parsePlannedSets(item.target), 0);

  const weekDates = getWeekDates(currentDate);
  const weekday = weekDates.indexOf(currentDate) as WeekDay;
  const schedule = plan?.schedule ?? {};
  const scheduledDays = WEEK_DAYS.filter((d) => schedule[d] != null);
  const hasSchedule = scheduledDays.length > 0;

  let dayNumber: number | null = null;
  let dayCount: number | null = null;
  if (plan && hasSchedule) {
    const position = scheduledDays.indexOf(weekday);
    dayNumber = position >= 0 ? position + 1 : null;
    dayCount = scheduledDays.length;
  } else if (plan) {
    const position = plan.sessionIds.indexOf(currentDay.sessionType);
    if (position >= 0) {
      dayNumber = position + 1;
      dayCount = plan.sessionIds.length;
    }
  }

  const upcoming: UpcomingDay[] = hasSchedule
    ? scheduledDays
        .filter((d) => d > weekday)
        .map((d) => {
          const sessionType = schedule[d]!;
          const date = weekDates[d];
          const entry = allData[date];
          return {
            date,
            weekday: d,
            sessionType,
            label: labelFor(sessionType),
            done: entry != null && entry.sessionType === sessionType && isDayDone(entry),
          };
        })
    : [];

  if (upcoming.length === 0 && hasSchedule) {
    const first = scheduledDays[0];
    const monday = new Date(weekDates[0] + "T00:00:00");
    monday.setDate(monday.getDate() + 7 + first);
    const date = toLocalDateKey(monday);
    const sessionType = schedule[first]!;
    const entry = allData[date];
    upcoming.push({ date, weekday: first, sessionType, label: labelFor(sessionType), done: entry != null && entry.sessionType === sessionType && isDayDone(entry) });
  }

  const isRestDay = hasSchedule && !scheduledDays.includes(weekday) && !isDayDone(currentDay);

  return {
    label: labelFor(currentDay.sessionType),
    focus: templates[currentDay.sessionType]?.focus,
    exerciseCount,
    setCount,
    estimatedMinutes: estimateMinutes(exerciseCount, setCount),
    dayNumber,
    dayCount,
    isRestDay,
    exercises: isRestDay ? [] : currentDay.main.map(toPlanned),
    warmup: isRestDay ? [] : currentDay.warmup.map(toPlanned),
    upcoming,
  };
}
