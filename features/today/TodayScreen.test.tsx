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
  onStart: vi.fn(),
  onDateChange: vi.fn(),
  onSessionChange: vi.fn(),
  onJumpToday: vi.fn(),
  onSelectUpcoming: vi.fn(),
  onCreateFirstSession: vi.fn(),
  onGenerateWithAi: vi.fn(),
};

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
