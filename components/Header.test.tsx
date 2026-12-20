import React from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Header } from "./Header";

const todayKey = new Date().toLocaleDateString("en-CA");

const baseProps = {
  currentDate: todayKey,
  onDateChange: vi.fn(),
  sessionType: "workout_a",
  sessionOptions: [{ value: "workout_a", label: "Workout A" }],
  onSessionTypeChange: vi.fn(),
  onJumpToday: vi.fn(),
  onNavigateSettings: vi.fn(),
  onNavigateHistory: vi.fn(),
  onUpgrade: vi.fn(),
};

describe("Header", () => {
  afterEach(cleanup);

  it("hides the Date, Session and Today controls when there are no sessions", () => {
    render(<Header {...baseProps} hasSessions={false} />);
    expect(screen.queryByText("Date")).toBeNull();
    expect(screen.queryByText("Session")).toBeNull();
    expect(screen.queryByRole("button", { name: "Today" })).toBeNull();
    expect(screen.getAllByRole("button", { name: /upgrade/i }).length).toBeGreaterThan(0);
    expect(screen.getByTitle("Settings")).toBeTruthy();
  });

  it("shows the Date, Session and Today controls when sessions exist", () => {
    render(<Header {...baseProps} hasSessions />);
    expect(screen.getByText("Session")).toBeTruthy();
    expect(screen.getByText("Date")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Today" })).toBeTruthy();
  });

  it("has no mobile menu toggle: navigation lives in the bottom tab bar", () => {
    render(<Header {...baseProps} hasSessions />);
    expect(screen.queryByRole("button", { name: /toggle menu/i })).toBeNull();
    expect(screen.queryByText("Upgrade to Pro")).toBeNull();
  });
});
