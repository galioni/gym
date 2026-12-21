import { describe, expect, it } from "vitest";
import { createEmptyDay } from "../../utils";
import type { DayData, Plan, SessionOption, Templates } from "../../types";
import { buildTodayModel, parsePlannedSets } from "./todayModel";

const push = (n: number) => Array.from({ length: n }, (_, i) => ({ text: `Exercise ${i + 1}`, target: "3x8-12" }));

const templates: Templates = {
  "push-a": { label: "Push A", focus: "Chest and shoulders", warmup: [{ text: "Bike" }], main: push(6) },
  "pull-a": { label: "Pull A", warmup: [], main: push(6) },
  "legs-a": { label: "Legs A", warmup: [], main: push(6) },
  walk: { label: "Easy walk", warmup: [], main: [{ text: "Walk", target: "20-30 min" }] },
};
const sessionOptions: SessionOption[] = [
  { value: "push-a", label: "Push A" },
  { value: "pull-a", label: "Pull A" },
  { value: "legs-a", label: "Legs A" },
  { value: "walk", label: "Easy walk" },
];
const scheduled: Plan = {
  id: "p",
  label: "Plan",
  sessionIds: ["push-a", "pull-a", "legs-a", "walk"],
  schedule: { 0: "push-a", 1: "pull-a", 2: "legs-a", 6: "walk" },
};

const dayFor = (date: string, type: string): DayData => createEmptyDay(date, type, templates);
const build = (date: string, type: string, plan: Plan | undefined, allData: Record<string, DayData> = {}) =>
  buildTodayModel({ currentDate: date, currentDay: dayFor(date, type), plan, templates, sessionOptions, allData });

describe("parsePlannedSets", () => {
  it("reads the leading integer of the target", () => {
    expect(parsePlannedSets("3x8-12")).toBe(3);
    expect(parsePlannedSets("4 x 6")).toBe(4);
    expect(parsePlannedSets("5×5")).toBe(5);
  });

  it("defaults to 3 when the target is empty or has no leading number", () => {
    expect(parsePlannedSets("")).toBe(3);
    expect(parsePlannedSets(undefined)).toBe(3);
    expect(parsePlannedSets("AMRAP")).toBe(3);
  });

  it("treats a duration as the default set count, not as sets", () => {
    expect(parsePlannedSets("30 s")).toBe(3);
    expect(parsePlannedSets("20-30 min")).toBe(3);
  });
});

describe("buildTodayModel", () => {
  it("describes a scheduled Monday", () => {
    const model = build("2026-12-21", "push-a", scheduled);
    expect(model).toMatchObject({
      label: "Push A",
      focus: "Chest and shoulders",
      exerciseCount: 6,
      setCount: 18,
      estimatedMinutes: 45,
      dayNumber: 1,
      dayCount: 4,
      isRestDay: false,
    });
    expect(model.upcoming.map((d) => [d.date, d.sessionType])).toEqual([
      ["2026-12-22", "pull-a"],
      ["2026-12-23", "legs-a"],
      ["2026-12-27", "walk"],
    ]);
  });

  it("marks done upcoming days only when the same session was logged", () => {
    const tue = dayFor("2026-12-22", "pull-a");
    tue.main[0].done = true;
    const wed = dayFor("2026-12-23", "push-a");
    wed.main[0].done = true;
    const model = build("2026-12-21", "push-a", scheduled, { "2026-12-22": tue, "2026-12-23": wed });
    expect(model.upcoming.map((d) => d.done)).toEqual([true, false, false]);
  });

  it("flags a weekday without a scheduled session as a rest day", () => {
    const model = build("2026-12-24", "push-a", scheduled);
    expect(model.isRestDay).toBe(true);
    expect(model.dayNumber).toBeNull();
    expect(model.dayCount).toBe(4);
    expect(model.upcoming.map((d) => d.date)).toEqual(["2026-12-27"]);
  });

  it("uses the session position in the plan when there is no schedule", () => {
    const model = build("2026-12-21", "legs-a", { ...scheduled, schedule: undefined });
    expect(model).toMatchObject({ dayNumber: 3, dayCount: 4, isRestDay: false });
    expect(model.upcoming).toEqual([]);
  });

  it("works without any plan", () => {
    const model = build("2026-12-21", "push-a", undefined);
    expect(model).toMatchObject({ dayNumber: null, dayCount: null, isRestDay: false, exerciseCount: 6, setCount: 18 });
    expect(model.upcoming).toEqual([]);
  });

  it("returns zero counts for a session without exercises", () => {
    const empty = buildTodayModel({
      currentDate: "2026-12-21",
      currentDay: { ...dayFor("2026-12-21", "push-a"), main: [] },
      plan: scheduled,
      templates,
      sessionOptions,
      allData: {},
    });
    expect(empty).toMatchObject({ exerciseCount: 0, setCount: 0, estimatedMinutes: 0 });
  });

  it("falls back to the session type when no label is known", () => {
    const model = buildTodayModel({
      currentDate: "2026-12-21",
      currentDay: dayFor("2026-12-21", "mystery"),
      plan: undefined,
      templates,
      sessionOptions,
      allData: {},
    });
    expect(model.label).toBe("mystery");
  });
});

describe("buildTodayModel after the review", () => {
  it("is not a rest day once something was ticked on that day", () => {
    const day = dayFor("2026-12-24", "push-a");
    day.main[0].done = true;
    const model = buildTodayModel({ currentDate: "2026-12-24", currentDay: day, plan: scheduled, templates, sessionOptions, allData: {} });
    expect(model.isRestDay).toBe(false);
  });

  it("points to next week's first session when nothing is left this week", () => {
    const model = build("2026-12-27", "walk", scheduled); // Sunday, last scheduled day
    expect(model.upcoming.map((d) => [d.date, d.sessionType])).toEqual([["2026-12-28", "push-a"]]);
    const rest = build("2026-12-26", "push-a", { ...scheduled, schedule: { 0: "push-a", 1: "pull-a" } }); // Saturday
    expect(rest.isRestDay).toBe(true);
    expect(rest.upcoming.map((d) => d.date)).toEqual(["2026-12-28"]);
  });
});

describe("buildTodayModel planned exercises", () => {
  it("lists the day's main exercises and warm-up with targets, planned sets and progress", () => {
    const day = dayFor("2026-12-21", "push-a");
    day.main[0] = { ...day.main[0], sets: [{ kg: 40, reps: 8, done: true }, { kg: 40, reps: 8, done: true }, { kg: 0, reps: 0, done: false }] };
    day.main[1] = { ...day.main[1], done: true };
    const model = buildTodayModel({ currentDate: "2026-12-21", currentDay: day, plan: scheduled, templates, sessionOptions, allData: {} });

    expect(model.exercises).toHaveLength(6);
    expect(model.exercises[0]).toMatchObject({ text: "Exercise 1", target: "3x8-12", plannedSets: 3, doneSets: 2, done: false });
    expect(model.exercises[1]).toMatchObject({ done: true, doneSets: 0 });
    expect(model.warmup.map((item) => item.text)).toEqual(["Bike"]);
  });

  it("counts planned sets like the guided view: capped at 20, never fewer than the sets already logged", () => {
    const day = dayFor("2026-12-21", "push-a");
    day.main[0] = { ...day.main[0], target: "30x5" };
    day.main[1] = { ...day.main[1], target: "3x8", sets: Array.from({ length: 4 }, () => ({ kg: 10, reps: 8, done: true })) };
    const model = buildTodayModel({ currentDate: "2026-12-21", currentDay: day, plan: scheduled, templates, sessionOptions, allData: {} });
    expect(model.exercises[0].plannedSets).toBe(20);
    expect(model.exercises[1]).toMatchObject({ plannedSets: 4, doneSets: 4 });
  });

  it("has no exercises on a rest day and for a session without any", () => {
    const rest = buildTodayModel({ currentDate: "2026-12-24", currentDay: dayFor("2026-12-24", "push-a"), plan: scheduled, templates, sessionOptions, allData: {} });
    expect(rest.isRestDay).toBe(true);
    expect(rest.exercises).toEqual([]);
    expect(rest.warmup).toEqual([]);
  });
});
