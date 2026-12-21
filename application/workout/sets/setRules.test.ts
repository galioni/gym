import { describe, expect, it } from "vitest";
import { DayData, WorkoutItem } from "../../../types";
import {
  defaultsFor,
  findLastSets,
  logSet,
  normalizeExerciseKey,
  clearSet,
  isSuperset,
  parsePlannedSets,
  plannedSets,
  repsFromTarget,
  skipItem,
} from "./setRules";

const item = (extra: Partial<WorkoutItem> = {}): WorkoutItem => ({ id: "a", text: "Squat", target: "3x8-12", done: false, ...extra });
const done = (kg: number, reps: number) => ({ kg, reps, done: true });
const day = (date: string, main: WorkoutItem[]): DayData => ({
  date, sessionType: "legs", warmup: [], main, warmupNotes: "", mainNotes: "", warmupTimerMs: 0, mainTimerMs: 0, weight: "", checkNotes: "",
});

describe("parsePlannedSets / repsFromTarget", () => {
  it("reads N x patterns only", () => {
    expect(parsePlannedSets("3x8-12")).toBe(3);
    expect(parsePlannedSets("5×5")).toBe(5);
    expect(parsePlannedSets("30 s")).toBe(3);
    expect(parsePlannedSets(undefined)).toBe(3);
  });
  it("takes the lower rep bound, else 8", () => {
    expect(repsFromTarget("3x8-12")).toBe(8);
    expect(repsFromTarget("4 x 6")).toBe(6);
    expect(repsFromTarget("30 s")).toBe(8);
    expect(repsFromTarget(undefined)).toBe(8);
  });
});

describe("normalizeExerciseKey", () => {
  it("lowercases, trims, collapses spaces and strips diacritics", () => {
    expect(normalizeExerciseKey("  Supino  Reto ")).toBe("supino reto");
    expect(normalizeExerciseKey("Elevação")).toBe(normalizeExerciseKey("elevacao"));
  });
});

describe("plannedSets", () => {
  it("pads to the planned count and never shrinks", () => {
    expect(plannedSets(item())).toEqual([
      { kg: 0, reps: 0, done: false }, { kg: 0, reps: 0, done: false }, { kg: 0, reps: 0, done: false },
    ]);
    const five = Array.from({ length: 5 }, () => done(10, 5));
    expect(plannedSets(item({ sets: five }))).toHaveLength(5);
  });
});

describe("findLastSets", () => {
  const all = {
    "2026-10-01": day("2026-10-01", [item({ sets: [done(50, 8)] })]),
    "2026-10-05": day("2026-10-05", [item({ text: " squat ", sets: [done(60, 8), done(60, 7), { kg: 0, reps: 0, done: false }] })]),
    "2026-10-08": day("2026-10-08", [item({ sets: [{ kg: 70, reps: 5, done: false }] })]),
    "2026-10-12": day("2026-10-12", [item({ sets: [done(80, 5)] })]),
  };
  it("returns the done sets of the most recent earlier day that has any", () => {
    expect(findLastSets(all, "2026-10-10", "Squat")).toEqual([done(60, 8), done(60, 7)]);
  });
  it("ignores the same date and later dates", () => {
    expect(findLastSets(all, "2026-10-05", "Squat")).toEqual([done(50, 8)]);
  });
  it("is undefined for an exercise never done", () => {
    expect(findLastSets(all, "2026-10-10", "Deadlift")).toBeUndefined();
  });
});

describe("defaultsFor", () => {
  const last = [done(60, 8), done(57.5, 7)];
  it("prefers last time's same-index set, then its last set", () => {
    expect(defaultsFor(item(), last, 1)).toEqual({ kg: 57.5, reps: 7 });
    expect(defaultsFor(item(), last, 2)).toEqual({ kg: 57.5, reps: 7 });
  });
  it("starts a set that is already logged from its own values, not last time's", () => {
    const logged = item({ sets: [done(45, 6)] });
    expect(defaultsFor(logged, [done(60, 8)], 0)).toEqual({ kg: 45, reps: 6 });
  });
  it("a set logged earlier today beats last time, so a heavier first set carries over", () => {
    const today = item({ sets: [done(65, 8), { kg: 0, reps: 0, done: false }, { kg: 0, reps: 0, done: false }] });
    expect(defaultsFor(today, [done(60, 8), done(60, 8), done(60, 8)], 1)).toEqual({ kg: 65, reps: 8 });
    expect(defaultsFor(item(), [done(60, 8), done(57.5, 7)], 0)).toEqual({ kg: 60, reps: 8 });
  });
  it("then the previous set of this session, then zero kg and the target reps", () => {
    expect(defaultsFor(item({ sets: [done(20, 10)] }), undefined, 1)).toEqual({ kg: 20, reps: 10 });
    expect(defaultsFor(item(), undefined, 0)).toEqual({ kg: 0, reps: 8 });
  });
});

describe("clearSet", () => {
  it("undoes one set and reopens the item, keeping the numbers and the other sets", () => {
    const logged = item({ done: true, sets: [done(60, 8), done(60, 8), done(60, 7)] });
    const cleared = clearSet(logged, 2);
    expect(cleared.done).toBe(false);
    expect(cleared.sets).toEqual([done(60, 8), done(60, 8), { kg: 60, reps: 7, done: false }]);
  });
  it("ignores an index that does not exist", () => {
    const logged = item({ sets: [done(60, 8)] });
    expect(clearSet(logged, 5)).toEqual(logged);
    expect(clearSet(item(), 0)).toEqual(item());
  });
});

describe("isSuperset", () => {
  it("is true when the name or target mentions a superset, in either language", () => {
    expect(isSuperset(item({ text: "Superset: Row + Curl" }))).toBe(true);
    expect(isSuperset(item({ text: "Press", target: "3x10 super-set" }))).toBe(true);
    expect(isSuperset(item({ text: "Press", target: "3x10 biset" }))).toBe(true);
  });
  it("is false otherwise", () => {
    expect(isSuperset(item({ text: "Squat" }))).toBe(false);
  });
});

describe("logSet / skipItem", () => {
  it("marks the item done only once every planned set is done", () => {
    let current = item();
    current = logSet(current, 0, { kg: 60, reps: 8 });
    current = logSet(current, 1, { kg: 60, reps: 8 });
    expect(current.done).toBe(false);
    current = logSet(current, 2, { kg: 60, reps: 7 });
    expect(current.done).toBe(true);
    expect(current.sets).toEqual([done(60, 8), done(60, 8), done(60, 7)]);
  });
  it("clamps values and ignores an index outside 0..19", () => {
    expect(logSet(item(), 0, { kg: 5000, reps: -3 }).sets?.[0]).toEqual(done(999, 0));
    expect(logSet(item(), 25, { kg: 1, reps: 1 })).toEqual(item());
    expect(logSet(item(), -1, { kg: 1, reps: 1 })).toEqual(item());
  });
  it("keeps an item that was ticked by hand done", () => {
    expect(logSet(item({ done: true }), 0, { kg: 1, reps: 1 }).done).toBe(true);
  });
  it("skip marks done and keeps logged sets", () => {
    const skipped = skipItem(item({ sets: [done(60, 8)] }));
    expect(skipped.done).toBe(true);
    expect(skipped.sets).toEqual([done(60, 8)]);
  });
});
