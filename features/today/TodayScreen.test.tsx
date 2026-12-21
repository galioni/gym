import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TodayScreen } from "./TodayScreen";
import type { TodayModel } from "./todayModel";

const model: TodayModel = {
  label: "Push A",
  focus: "Chest and shoulders",
  exerciseCount: 6,
  setCount: 18,
  estimatedMinutes: 45,
  dayNumber: 1,
  dayCount: 7,
  isRestDay: false,
  exercises: [
    { id: "a", text: "Bench press", target: "3x8-12", plannedSets: 3, doneSets: 2, done: false },
    { id: "b", text: "Fly", target: "3x12", plannedSets: 3, doneSets: 0, done: true },
  ],
  warmup: [{ id: "w", text: "Bike", target: "5 min", plannedSets: 3, doneSets: 0, done: false }],
  upcoming: [
    { date: "2026-12-22", weekday: 1, sessionType: "pull-a", label: "Pull A", done: false },
    { date: "2026-12-23", weekday: 2, sessionType: "legs-a", label: "Legs A", done: true },
  ],
};

const baseProps = {
  model,
  currentDate: "2026-12-21",
  sessionType: "push-a",
  sessionOptions: [
    { value: "push-a", label: "Push A" },
    { value: "pull-a", label: "Pull A" },
  ],
  progress: 0,
  hasSessions: true,
  hasPlan: true,
  onSetupPlan: vi.fn(),
  onStart: vi.fn(),
  onDateChange: vi.fn(),
  onSessionChange: vi.fn(),
  onJumpToday: vi.fn(),
  onSelectUpcoming: vi.fn(),
  onCreateFirstSession: vi.fn(),
  onGenerateWithAi: vi.fn(),
};

describe("TodayScreen plan card", () => {
  afterEach(cleanup);

  it("offers to set up a plan when sessions exist but there is no active plan", () => {
    const onSetupPlan = vi.fn();
    render(<TodayScreen {...baseProps} hasPlan={false} onSetupPlan={onSetupPlan} />);
    expect(screen.getByText("No plan yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Set up a plan" }));
    expect(onSetupPlan).toHaveBeenCalled();
  });

  it("does not show it when a plan is active", () => {
    render(<TodayScreen {...baseProps} hasPlan />);
    expect(screen.queryByText("No plan yet")).toBeNull();
  });
});

describe("TodayScreen planned exercises", () => {
  afterEach(cleanup);

  it("lists the exercises with their targets and set progress, plus the warm-up", () => {
    render(<TodayScreen {...baseProps} />);
    const list = screen.getByRole("list", { name: "Today's exercises" });
    expect(list.textContent).toContain("Bench press");
    expect(list.textContent).toContain("3x8-12");
    expect(list.textContent).toContain("2/3 sets");
    expect(screen.getByRole("list", { name: "Warm-up" }).textContent).toContain("Bike");
  });

  it("tapping an exercise opens the workout on that exercise", () => {
    const onStart = vi.fn();
    render(<TodayScreen {...baseProps} onStart={onStart} />);
    fireEvent.click(screen.getByRole("button", { name: /Fly/ }));
    expect(onStart).toHaveBeenCalledWith("b");
  });

  it("the main button opens the workout on the next pending exercise (no exercise given)", () => {
    const onStart = vi.fn();
    render(<TodayScreen {...baseProps} onStart={onStart} />);
    fireEvent.click(screen.getByRole("button", { name: /Start workout|Continue|Review|Train anyway/ }));
    expect(onStart).toHaveBeenCalledWith();
  });

  it("says in words which exercises are done, and does not show set progress for a skipped one", () => {
    render(<TodayScreen {...baseProps} />);
    const fly = screen.getByRole("button", { name: /Fly/ });
    expect(fly.textContent).toContain("Done");
    expect(fly.textContent).not.toContain("0/3 sets");
    expect(screen.getByRole("button", { name: /Bench press/ }).textContent).not.toContain("Done");
  });

  it("shows no list on a rest day", () => {
    render(<TodayScreen {...baseProps} model={{ ...model, isRestDay: true, exercises: [], warmup: [] }} />);
    expect(screen.queryByRole("list", { name: "Today's exercises" })).toBeNull();
  });
});

describe("TodayScreen", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows the session, its counts and a Start button", () => {
    render(<TodayScreen {...baseProps} />);
    expect(screen.getByRole("heading", { name: "Push A" })).toBeTruthy();
    expect(screen.getByText("Day 1 of 7")).toBeTruthy();
    expect(screen.getByText("Chest and shoulders")).toBeTruthy();
    expect(screen.getByText("6 exercises")).toBeTruthy();
    expect(screen.getByText("18 sets")).toBeTruthy();
    expect(screen.getByText("~45 min")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start workout" }));
    expect(baseProps.onStart).toHaveBeenCalledTimes(1);
  });

  it("uses the singular for exactly one exercise and one set", () => {
    render(<TodayScreen {...baseProps} model={{ ...model, exerciseCount: 1, setCount: 1 }} />);
    expect(screen.getByText("1 exercise")).toBeTruthy();
    expect(screen.getByText("1 set")).toBeTruthy();
  });

  it("says Continue while in progress and View workout once complete", () => {
    const { rerender } = render(<TodayScreen {...baseProps} progress={40} />);
    expect(screen.getByRole("button", { name: "Continue workout" })).toBeTruthy();
    rerender(<TodayScreen {...baseProps} progress={100} />);
    expect(screen.getByRole("button", { name: "View workout" })).toBeTruthy();
  });

  it("on a rest day shows the rest text, the next session and Train anyway", () => {
    render(<TodayScreen {...baseProps} model={{ ...model, isRestDay: true, dayNumber: null }} />);
    expect(screen.getByRole("heading", { name: "Rest day" })).toBeTruthy();
    expect(screen.getByText("Next: Pull A")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Train anyway" }));
    expect(baseProps.onStart).toHaveBeenCalledTimes(1);
  });

  it("shows only the empty state when there are no sessions", () => {
    render(<TodayScreen {...baseProps} hasSessions={false} />);
    expect(screen.getByText("Create your first session")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Start workout" })).toBeNull();
  });

  it("opens an upcoming day when its row is tapped", () => {
    render(<TodayScreen {...baseProps} />);
    fireEvent.click(screen.getByRole("button", { name: /Pull A/ }));
    expect(baseProps.onSelectUpcoming).toHaveBeenCalledWith("2026-12-22");
  });

  it("lets the user change the date and the session", () => {
    render(<TodayScreen {...baseProps} />);
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-12-24" } });
    expect(baseProps.onDateChange).toHaveBeenCalledWith("2026-12-24");
    fireEvent.change(screen.getByLabelText("Change session"), { target: { value: "pull-a" } });
    expect(baseProps.onSessionChange).toHaveBeenCalledWith("pull-a");
  });
});
