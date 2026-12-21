import { UNASSIGNED_SESSION_TYPE } from "../../constants";
import type { GeneratedPlanMeta, Plan, Templates, WeekDay } from "../../types";

/** The generator's name for a non-training day; it comes back as a session of its own. */
const REST_DAY = "rest-day";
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
export function planFromGenerated(templates: Templates, meta?: GeneratedPlanMeta, fallbackLabel = DEFAULT_LABEL): PlanDraft | null {
  // Saving the sessions drops blank and placeholder keys, so a plan must not point at them either.
  const available = Object.keys(templates).filter((key) => key !== REST_DAY && key.trim() !== "" && key !== UNASSIGNED_SESSION_TYPE);
  if (available.length === 0) return null;

  const schedule: NonNullable<Plan["schedule"]> = {};
  (meta?.schedule ?? []).slice(0, 7).forEach((session, day) => {
    if (available.includes(session)) schedule[day as WeekDay] = session;
  });
  const scheduledSessions = [...new Set(Object.values(schedule))];
  const hasSchedule = scheduledSessions.length > 0;
  const split = meta?.split?.trim().slice(0, MAX_LABEL);

  return {
    label: split || fallbackLabel,
    sessionIds: hasSchedule ? scheduledSessions : available,
    schedule: hasSchedule ? schedule : undefined,
  };
}

export interface PlanOps {
  createPlan: (label: string, sessionIds: string[], schedule?: Plan["schedule"]) => Promise<Plan>;
  updatePlan: (id: string, updates: Partial<Pick<Plan, "label" | "sessionIds" | "schedule">>) => Promise<void>;
  setActivePlan: (id: string | null) => Promise<void>;
}

/**
 * Makes the generated week the active plan. When a plan is already active (the user is rebuilding) it is rewritten: the
 * old sessions are gone, so a plan left behind would only point at ids that no longer exist. If saving fails no plan
 * stays active (a half-dead one would leave the session picker empty); the result says whether it worked.
 */
export async function applyGeneratedPlan(draft: PlanDraft, activePlanId: string | null, ops: PlanOps): Promise<boolean> {
  try {
    if (activePlanId) {
      await ops.updatePlan(activePlanId, { label: draft.label, sessionIds: draft.sessionIds, schedule: draft.schedule ?? {} });
    } else {
      const created = await ops.createPlan(draft.label, draft.sessionIds, draft.schedule);
      await ops.setActivePlan(created.id);
    }
    return true;
  } catch (error) {
    console.error("Could not save the plan for the generated sessions", error);
    await ops.setActivePlan(null).catch(() => undefined);
    return false;
  }
}
