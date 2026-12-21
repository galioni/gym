import { describe, expect, it } from "vitest";
import { createEmptyDay } from "../../utils";
import { getWeekDates, isDayDone, scheduledSessionFor } from "./weekRules";

describe("getWeekDates", () => {
  it("returns Monday to Sunday for a Monday", () => {
    expect(getWeekDates("2026-12-21")).toEqual([
      "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27",
    ]);
  });

  it("treats Sunday as the last day of its week", () => {
    const week = getWeekDates("2026-12-20");
    expect(week[0]).toBe("2026-12-14");
    expect(week[6]).toBe("2026-12-20");
  });
});

describe("isDayDone", () => {
  it("is true once any item is done and false for an untouched day", () => {
    const day = createEmptyDay("2026-12-21", "push-a", {
      "push-a": { warmup: [{ text: "Bike" }], main: [{ text: "Press", target: "3x8" }] },
    });
    expect(isDayDone(day)).toBe(false);
    day.main[0].done = true;
    expect(isDayDone(day)).toBe(true);
  });
});

describe("scheduledSessionFor", () => {
  const plan = {
    id: "p",
    label: "Plan",
    sessionIds: ["push-a", "pull-a"],
    schedule: { 0: "push-a", 1: "pull-a" },
  } as const;

  it("returns the session scheduled for the weekday of the date", () => {
    expect(scheduledSessionFor(plan, "2026-12-21")).toBe("push-a"); // Monday
    expect(scheduledSessionFor(plan, "2026-12-22")).toBe("pull-a"); // Tuesday
  });

  it("returns null for an unscheduled weekday, a plan without a schedule, or no plan", () => {
    expect(scheduledSessionFor(plan, "2026-12-23")).toBeNull();
    expect(scheduledSessionFor({ ...plan, schedule: undefined }, "2026-12-21")).toBeNull();
    expect(scheduledSessionFor(null, "2026-12-21")).toBeNull();
    expect(scheduledSessionFor(undefined, "2026-12-21")).toBeNull();
  });
});
