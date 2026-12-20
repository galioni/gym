import React from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardContent } from "./DashboardContent";
import { DayData, SessionOption } from "../../../../types";

vi.mock("./DashboardWorkoutGrid", () => ({
  DashboardWorkoutGrid: () => <div data-testid="workout-grid" />,
}));

const day: DayData = {
  date: "2026-12-10",
  sessionType: "workout_a",
  warmup: [],
  main: [],
  warmupNotes: "",
  mainNotes: "",
  warmupTimerMs: 0,
  mainTimerMs: 0,
  weight: "",
  checkNotes: "",
};

const options: SessionOption[] = [{ value: "workout_a", label: "Workout A" } as SessionOption];

const baseProps = {
  currentDay: day,
  onToggleItem: vi.fn(),
  onDeleteItem: vi.fn().mockResolvedValue(true),
  onUpdateDay: vi.fn(),
  onUpdateDayDebounced: vi.fn(),
  currentDate: "2026-12-10",
  onCreateFirstSession: vi.fn(),
  onGenerateWithAi: vi.fn(),
};

describe("DashboardContent", () => {
  afterEach(cleanup);

  it("shows only the empty state when there are no sessions", () => {
    render(<DashboardContent {...baseProps} hasSessions={false} sessionOptions={[]} />);
    expect(screen.getByText("Create your first session")).toBeTruthy();
    expect(screen.queryByTestId("workout-grid")).toBeNull();
    expect(screen.queryByText("Date")).toBeNull();
    expect(screen.queryByText("Session")).toBeNull();
  });

  it("shows the dashboard when sessions exist", () => {
    render(<DashboardContent {...baseProps} hasSessions sessionOptions={options} />);
    expect(screen.queryByText("Create your first session")).toBeNull();
    expect(screen.getByTestId("workout-grid")).toBeTruthy();
    // Date and session are picked in the header (desktop) or on the Today screen (mobile), not inside the workout itself.
    expect(document.querySelector('input[type="date"]')).toBeNull();
  });

  it("swaps the empty state for the dashboard when templates arrive, and back when the last session is gone", () => {
    const { rerender } = render(<DashboardContent {...baseProps} hasSessions={false} sessionOptions={[]} />);
    expect(screen.getByText("Create your first session")).toBeTruthy();

    rerender(<DashboardContent {...baseProps} hasSessions sessionOptions={options} />);
    expect(screen.queryByText("Create your first session")).toBeNull();
    expect(screen.getByTestId("workout-grid")).toBeTruthy();

    rerender(<DashboardContent {...baseProps} hasSessions={false} sessionOptions={[]} />);
    expect(screen.getByText("Create your first session")).toBeTruthy();
    expect(screen.queryByTestId("workout-grid")).toBeNull();
  });
});
