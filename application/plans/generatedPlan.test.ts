import { describe, expect, it, vi } from "vitest";
import type { GeneratedPlanMeta, Templates } from "../../types";
import { applyGeneratedPlan, planFromGenerated } from "./generatedPlan";

const templates: Templates = {
  push: { label: "Push", warmup: [], main: [{ text: "Press" }] },
  pull: { label: "Pull", warmup: [], main: [{ text: "Row" }] },
  legs: { label: "Legs", warmup: [], main: [{ text: "Squat" }] },
};
const meta = (schedule: string[], split = "Push/Pull/Legs"): GeneratedPlanMeta => ({ split, schedule, progression: "add weight" });

describe("planFromGenerated", () => {
  it("schedules each session on its weekday (Monday = 0) and skips rest days", () => {
    const plan = planFromGenerated(templates, meta(["push", "pull", "rest-day", "legs", "push", "rest-day", "rest-day"]));
    expect(plan).toEqual({
      label: "Push/Pull/Legs",
      sessionIds: ["push", "pull", "legs"],
      schedule: { 0: "push", 1: "pull", 3: "legs", 4: "push" },
    });
  });

  it("ignores schedule entries that are not generated sessions", () => {
    const plan = planFromGenerated(templates, meta(["push", "yoga", "legs", "", "rest-day", "rest-day", "rest-day"]));
    expect(plan?.schedule).toEqual({ 0: "push", 2: "legs" });
    expect(plan?.sessionIds).toEqual(["push", "legs"]);
  });

  it("uses every generated session and no schedule when there is no meta or no usable schedule", () => {
    expect(planFromGenerated(templates, undefined)).toEqual({ label: "AI plan", sessionIds: ["push", "pull", "legs"], schedule: undefined });
    expect(planFromGenerated(templates, meta(["rest-day"], "  "))).toEqual({ label: "AI plan", sessionIds: ["push", "pull", "legs"], schedule: undefined });
  });

  it("caps the label and ignores schedule entries beyond Sunday", () => {
    const plan = planFromGenerated(templates, meta(["push", "pull", "legs", "push", "pull", "legs", "push", "pull"], "x".repeat(80)));
    expect(plan?.label).toHaveLength(50);
    expect(Object.keys(plan?.schedule ?? {})).toHaveLength(7);
  });

  it("treats the generated 'rest-day' session as rest, not as a training day", () => {
    const withRest: Templates = { ...templates, "rest-day": { label: "Rest day", warmup: [], main: [] } };
    const plan = planFromGenerated(withRest, meta(["push", "rest-day", "pull", "rest-day", "legs", "rest-day", "rest-day"]));
    expect(plan?.schedule).toEqual({ 0: "push", 2: "pull", 4: "legs" });
    expect(plan?.sessionIds).toEqual(["push", "pull", "legs"]);
    expect(planFromGenerated(withRest, undefined)?.sessionIds).toEqual(["push", "pull", "legs"]);
  });

  it("uses the given fallback label (the app passes it translated)", () => {
    expect(planFromGenerated(templates, undefined, "Plano da IA")?.label).toBe("Plano da IA");
  });

  it("ignores session keys that saving the sessions drops (blank or the unassigned placeholder)", () => {
    const odd: Templates = { ...templates, " ": { label: "x", warmup: [], main: [] }, unassigned: { label: "u", warmup: [], main: [] } };
    expect(planFromGenerated(odd, undefined)?.sessionIds).toEqual(["push", "pull", "legs"]);
  });

  it("is null when no sessions were generated", () => {
    expect(planFromGenerated({}, undefined)).toBeNull();
  });
});

describe("applyGeneratedPlan", () => {
  const draft = { label: "PPL", sessionIds: ["push", "pull"], schedule: { 0: "push", 1: "pull" } as const };
  const ops = () => ({
    createPlan: vi.fn(async (label: string) => ({ id: "new", label, sessionIds: [] })),
    updatePlan: vi.fn(async () => undefined),
    setActivePlan: vi.fn(async () => undefined),
  });

  it("creates and activates a plan when there is none", async () => {
    const o = ops();
    await applyGeneratedPlan(draft, null, o);
    expect(o.createPlan).toHaveBeenCalledWith("PPL", ["push", "pull"], draft.schedule);
    expect(o.setActivePlan).toHaveBeenCalledWith("new");
    expect(o.updatePlan).not.toHaveBeenCalled();
  });

  it("rewrites the active plan instead of adding another one when the plan is rebuilt", async () => {
    const o = ops();
    await applyGeneratedPlan(draft, "old", o);
    expect(o.updatePlan).toHaveBeenCalledWith("old", { label: "PPL", sessionIds: ["push", "pull"], schedule: draft.schedule });
    expect(o.createPlan).not.toHaveBeenCalled();
  });

  it("clears the schedule of the rewritten plan when the new week has none", async () => {
    const o = ops();
    await applyGeneratedPlan({ label: "x", sessionIds: ["push"] }, "old", o);
    expect(o.updatePlan).toHaveBeenCalledWith("old", { label: "x", sessionIds: ["push"], schedule: {} });
  });

  it("deactivates the plan and reports false when saving fails, so no dead plan stays active", async () => {
    const o = ops();
    o.updatePlan.mockRejectedValueOnce(new Error("boom"));
    await expect(applyGeneratedPlan(draft, "old", o)).resolves.toBe(false);
    expect(o.setActivePlan).toHaveBeenCalledWith(null);
  });

  it("is true when it worked", async () => {
    await expect(applyGeneratedPlan(draft, null, ops())).resolves.toBe(true);
  });
});
