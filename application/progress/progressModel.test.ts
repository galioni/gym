import { describe, expect, it } from "vitest";
import { DayData, Plan, SetLog, WorkoutItem } from "../../types";
import { exerciseProgress, weeklyConsistency } from "./progressModel";

const set = (kg: number, reps: number, done = true): SetLog => ({ kg, reps, done });
const item = (text: string, extra: Partial<WorkoutItem> = {}): WorkoutItem => ({ id: `${text}-${Math.random()}`, text, done: false, ...extra });
const day = (date: string, main: WorkoutItem[] = [], warmup: WorkoutItem[] = []): DayData => ({
  date, sessionType: "legs", warmup, main, warmupNotes: "", mainNotes: "", warmupTimerMs: 0, mainTimerMs: 0, weight: "", checkNotes: "",
});
const all = (...days: DayData[]) => Object.fromEntries(days.map((d) => [d.date, d]));

describe("weeklyConsistency", () => {
  const today = "2026-12-23"; // Wednesday; its week starts 2026-12-21
  const scheduled: Plan = { id: "p", label: "P", sessionIds: ["a", "b", "c"], schedule: { 0: "a", 2: "b", 4: "c" } };

  it("returns 8 weeks, oldest first, the last being the current week", () => {
    const weeks = weeklyConsistency({}, scheduled, today);
    expect(weeks).toHaveLength(8);
    expect(weeks[7].weekStart).toBe("2026-12-21");
    expect(weeks[0].weekStart).toBe("2026-11-02");
  });

  it("counts completed days against the scheduled days and rounds the percentage", () => {
    const data = all(day("2026-12-21", [item("Squat", { done: true })]), day("2026-12-22", [item("Lunge", { done: true })]));
    expect(weeklyConsistency(data, scheduled, today)[7]).toMatchObject({ completed: 2, scheduled: 3, percent: 67 });
  });

  it("a day with items but none ticked is not completed", () => {
    expect(weeklyConsistency(all(day("2026-12-21", [item("Squat")])), scheduled, today)[7].completed).toBe(0);
  });

  it("uses the number of sessions when the plan has no schedule", () => {
    const plan: Plan = { id: "p", label: "P", sessionIds: ["a", "b"] };
    const data = all(day("2026-12-21", [item("Squat", { done: true })]));
    expect(weeklyConsistency(data, plan, today)[7]).toMatchObject({ completed: 1, scheduled: 2, percent: 50 });
  });

  it("has no scheduled count or percentage without a plan", () => {
    const data = all(day("2026-12-21", [item("Squat", { done: true })]));
    expect(weeklyConsistency(data, null, today)[7]).toEqual({ weekStart: "2026-12-21", completed: 1, scheduled: null, percent: null });
  });

  it("caps the percentage at 100", () => {
    const data = all(...["21", "22", "23", "24", "25"].map((d) => day(`2026-12-${d}`, [item("X", { done: true })])));
    expect(weeklyConsistency(data, scheduled, today)[7].percent).toBe(100);
  });

  it("a plan with an empty session list has no percentage (no division by zero)", () => {
    const plan: Plan = { id: "p", label: "P", sessionIds: [] };
    expect(weeklyConsistency({}, plan, today)[7]).toMatchObject({ scheduled: null, percent: null });
  });
});

describe("exerciseProgress", () => {
  it("merges name variants and takes the name from the latest session", () => {
    const data = all(
      day("2026-12-01", [item("Squat", { sets: [set(60, 8)] })]),
      day("2026-12-08", [item(" squat ", { sets: [set(62.5, 8)] })])
    );
    const result = exerciseProgress(data);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("squat");
    expect(result[0].sessions.map((s) => s.date)).toEqual(["2026-12-01", "2026-12-08"]);
  });

  it("best is the heaviest done set; ties go to more reps, then the earlier date", () => {
    const data = all(
      day("2026-12-01", [item("Bench", { sets: [set(60, 8), set(70, 5)] })]),
      day("2026-12-08", [item("Bench", { sets: [set(70, 6)] })]),
      day("2026-12-15", [item("Bench", { sets: [set(70, 6)] })])
    );
    expect(exerciseProgress(data)[0].best).toEqual({ kg: 70, reps: 6, date: "2026-12-08" });
  });

  it("ignores sets not done or with zero reps, and omits exercises with nothing logged", () => {
    const data = all(
      day("2026-12-01", [
        item("Bench", { sets: [set(80, 5, false), set(90, 0)] }),
        item("Row", { sets: [set(50, 10)] }),
      ])
    );
    expect(exerciseProgress(data).map((e) => e.name)).toEqual(["Row"]);
  });

  it("merges two items with the same name on one day into one session", () => {
    const data = all(day("2026-12-01", [item("Curl", { sets: [set(10, 10)] }), item("Curl", { sets: [set(12, 8)] })]));
    const [curl] = exerciseProgress(data);
    expect(curl.sessions).toHaveLength(1);
    expect(curl.sessions[0]).toMatchObject({ topKg: 12, topReps: 8 });
    expect(curl.sessions[0].sets).toHaveLength(2);
  });

  it("ignores warm-up items and orders exercises by latest session", () => {
    const data = all(
      day("2026-12-01", [item("Old", { sets: [set(20, 10)] })], [item("Bike", { sets: [set(1, 1)] })]),
      day("2026-12-08", [item("New", { sets: [set(30, 10)] })])
    );
    expect(exerciseProgress(data).map((e) => e.name)).toEqual(["New", "Old"]);
  });
});
