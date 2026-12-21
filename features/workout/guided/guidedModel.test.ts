import { describe, expect, it } from "vitest";
import { WorkoutItem } from "../../../types";
import { currentExerciseIndex, nextSetIndex } from "./guidedModel";

const item = (extra: Partial<WorkoutItem> = {}): WorkoutItem => ({ id: "a", text: "Squat", target: "3x8", done: false, ...extra });

describe("guidedModel", () => {
  it("currentExerciseIndex is the first item not done, or the length when all are", () => {
    expect(currentExerciseIndex([item({ done: true }), item({ id: "b" }), item({ id: "c" })])).toBe(1);
    expect(currentExerciseIndex([item({ done: true })])).toBe(1);
    expect(currentExerciseIndex([])).toBe(0);
  });

  it("nextSetIndex is the first planned set not done", () => {
    expect(nextSetIndex(item())).toBe(0);
    expect(nextSetIndex(item({ sets: [{ kg: 1, reps: 1, done: true }] }))).toBe(1);
    expect(nextSetIndex(item({ sets: [{ kg: 1, reps: 1, done: true }, { kg: 1, reps: 1, done: false }] }))).toBe(1);
  });

  it("nextSetIndex is the last set when every set is already done (an unticked, fully logged exercise)", () => {
    const all = Array.from({ length: 3 }, () => ({ kg: 1, reps: 1, done: true }));
    expect(nextSetIndex(item({ sets: all }))).toBe(2);
  });
});
