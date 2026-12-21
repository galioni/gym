import { describe, expect, it } from "vitest";
import { extend, remainingSeconds } from "./restTimer";

describe("restTimer", () => {
  it("counts down by ceiling and never goes below zero", () => {
    expect(remainingSeconds(10_000, 0)).toBe(10);
    expect(remainingSeconds(10_000, 9_100)).toBe(1);
    expect(remainingSeconds(10_000, 10_000)).toBe(0);
    expect(remainingSeconds(10_000, 50_000)).toBe(0);
  });

  it("extends the end time by whole seconds", () => {
    expect(extend(10_000, 15)).toBe(25_000);
  });
});
