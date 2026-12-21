import { describe, expect, it } from "vitest";
import { NO_TEMPLATES } from "../../constants";
import { sanitizeDayData } from "../../application/workout/data/dayDataRules";
import { dayContentHash } from "../../application/sync/contentHash";
import { DayData } from "../../types";
import { dayToRow, rowToRawDay } from "./postgresRows";

describe("workout_days rows keep logged sets", () => {
  it("survives dayToRow, rowToRawDay and the sanitizer with an unchanged hash", () => {
    const day: DayData = {
      date: "2026-10-04", sessionType: "push", warmup: [],
      main: [{ id: "m1", text: "Bench", target: "3x8", videoUrl: undefined, done: true, sets: [{ kg: 62.5, reps: 8, done: true }] }],
      warmupNotes: "", mainNotes: "", warmupTimerMs: 0, mainTimerMs: 0, weight: "", checkNotes: "",
    };
    const row = dayToRow("user-1", day.date, day)!;
    const back = sanitizeDayData(rowToRawDay(row as never), day.date, NO_TEMPLATES);

    expect(back.main[0].sets).toEqual([{ kg: 62.5, reps: 8, done: true }]);
    expect(dayContentHash(back)).toBe(dayContentHash(day));
  });
});
