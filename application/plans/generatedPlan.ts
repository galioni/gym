import type { GeneratedPlanMeta, Plan, Templates, WeekDay } from "../../types";

const DEFAULT_LABEL = "AI plan";
const MAX_LABEL = 50;

export interface PlanDraft {
  label: string;
  sessionIds: string[];
  schedule?: Plan["schedule"];
}

/**
 * The plan that goes with a freshly generated set of sessions: the model's week (Monday first, "rest-day" or unknown
 * entries are rest) becomes the schedule. Null when nothing was generated.
 */
export function planFromGenerated(templates: Templates, meta?: GeneratedPlanMeta): PlanDraft | null {
  const available = Object.keys(templates);
  if (available.length === 0) return null;

  const schedule: NonNullable<Plan["schedule"]> = {};
  (meta?.schedule ?? []).slice(0, 7).forEach((session, day) => {
    if (available.includes(session)) schedule[day as WeekDay] = session;
  });
  const scheduledSessions = [...new Set(Object.values(schedule))];
  const hasSchedule = scheduledSessions.length > 0;
  const split = meta?.split?.trim().slice(0, MAX_LABEL);

  return {
    label: split || DEFAULT_LABEL,
    sessionIds: hasSchedule ? scheduledSessions : available,
    schedule: hasSchedule ? schedule : undefined,
  };
}
