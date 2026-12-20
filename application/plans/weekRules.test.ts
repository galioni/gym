import { describe, expect, it } from "vitest";
import { createEmptyDay } from "../../utils";
import { getWeekDates, isDayDone } from "./weekRules";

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
