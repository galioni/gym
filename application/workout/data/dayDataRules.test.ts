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
