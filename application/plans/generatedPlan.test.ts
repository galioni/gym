import { describe, expect, it } from "vitest";
import type { GeneratedPlanMeta, Templates } from "../../types";
import { planFromGenerated } from "./generatedPlan";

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

  it("is null when no sessions were generated", () => {
    expect(planFromGenerated({}, undefined)).toBeNull();
  });
});
