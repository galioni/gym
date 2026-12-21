import { describe, expect, it } from "vitest";
import { sanitizeDayData, sanitizeDayDataRecord } from "./dayDataRules";
import { NO_TEMPLATES } from "../../../constants";
import { SAMPLE_TEMPLATES } from "../templates/sampleTemplates.testSupport";

describe("dayDataRules", () => {
  it("recovers malformed day payload", () => {
    const date = "2026-02-18";
    const output = sanitizeDayDataRecord(
      {
        [date]: {
          sessionType: "gym",
          warmup: "bad",
          main: [{ text: "Leg Press", done: true }],
          warmupTimerMs: -20,
        },
      },
      SAMPLE_TEMPLATES
    );

    expect(output[date].sessionType).toBe("gym");
    expect(output[date].warmup.length).toBeGreaterThan(0);
    expect(output[date].main.length).toBeGreaterThan(0);
    expect(output[date].warmupTimerMs).toBe(0);
  });

  it("gives an empty warmup and main when no templates exist", () => {
    const day = sanitizeDayData({ sessionType: "gym" }, "2026-02-18", NO_TEMPLATES);

    expect(day.sessionType).toBe("gym");
    expect(day.warmup).toEqual([]);
    expect(day.main).toEqual([]);
  });
});

describe("dayDataRules sets", () => {
  const day = (sets: unknown) =>
    sanitizeDayData({ sessionType: "gym", main: [{ id: "a", text: "Squat", done: false, sets }] }, "2026-02-18", NO_TEMPLATES);

  it("rounds kg to 0.1, reps to an integer and done to a boolean", () => {
    expect(day([{ kg: 62.54, reps: 8.7, done: 1 }]).main[0].sets).toEqual([{ kg: 62.5, reps: 9, done: true }]);
  });

  it.each([[[]], ["x"], [[null, 3, "a"]], [undefined], [{}]])("drops the key entirely for %j", (sets) => {
    expect("sets" in day(sets).main[0]).toBe(false);
  });

  it("clamps kg and reps and caps the number of sets", () => {
    const out = day([
      { kg: -5, reps: -3, done: false },
      { kg: Number.NaN, reps: Number.POSITIVE_INFINITY, done: false },
      { kg: 5000, reps: 400, done: true },
    ]).main[0].sets;
    expect(out).toEqual([
      { kg: 0, reps: 0, done: false },
      { kg: 0, reps: 99, done: false },
      { kg: 999, reps: 99, done: true },
    ]);
    const many = Array.from({ length: 25 }, () => ({ kg: 10, reps: 5, done: true }));
    expect(day(many).main[0].sets).toHaveLength(20);
  });

  it("leaves an item without sets exactly as before", () => {
    const item = day(undefined).main[0];
    expect(item).toEqual({ id: "a", text: "Squat", target: undefined, videoUrl: undefined, done: false });
  });
});
