import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEmptyDay } from "../../utils";
import type { Plan, SessionOption, Templates } from "../../types";
import { PlanScreen } from "./PlanScreen";

const templates: Templates = {
  "push-a": { label: "Push A", warmup: [], main: [{ text: "Press", target: "3x8" }] },
  "pull-a": { label: "Pull A", warmup: [], main: [{ text: "Row", target: "3x8" }] },
};
const sessionOptions: SessionOption[] = [
  { value: "push-a", label: "Push A" },
  { value: "pull-a", label: "Pull A" },
];
const plan: Plan = {
  id: "p",
  label: "4 weeks",
  sessionIds: ["push-a", "pull-a"],
  schedule: { 0: "push-a", 1: "pull-a" },
};

const baseProps = {
  plan,
  currentDate: "2026-12-23", // Wednesday; the week runs 21 to 27 Dec
  sessionOptions,
  allData: {},
  onSelectDay: vi.fn(),
  onManagePlans: vi.fn(),
};

describe("PlanScreen", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("lists the seven days of the week, Monday first, with scheduled labels", () => {
    render(<PlanScreen {...baseProps} />);
    const rows = screen.getAllByRole("button");
    expect(rows).toHaveLength(7);
    expect(within(rows[0]).getByText("Push A")).toBeTruthy();
    expect(within(rows[1]).getByText("Pull A")).toBeTruthy();
    expect(within(rows[0]).getByText("21")).toBeTruthy();
    expect(within(rows[6]).getByText("27")).toBeTruthy();
  });

  it("shows the rest label on an unscheduled weekday", () => {
    render(<PlanScreen {...baseProps} />);
    expect(within(screen.getAllByRole("button")[2]).getByText("Rest")).toBeTruthy();
  });

  it("puts a check on a day that was done", () => {
    const tue = createEmptyDay("2026-12-22", "pull-a", templates);
    tue.main[0].done = true;
    render(<PlanScreen {...baseProps} allData={{ "2026-12-22": tue }} />);
    const rows = screen.getAllByRole("button");
    expect(within(rows[1]).getByLabelText("Done")).toBeTruthy();
    expect(within(rows[0]).queryByLabelText("Done")).toBeNull();
  });

  it("opens the tapped day", () => {
    render(<PlanScreen {...baseProps} />);
    fireEvent.click(screen.getAllByRole("button")[1]);
    expect(baseProps.onSelectDay).toHaveBeenCalledWith("2026-12-22");
  });

  it("highlights today", () => {
    const today = new Date().toLocaleDateString("en-CA");
    render(<PlanScreen {...baseProps} currentDate={today} />);
    expect(document.querySelectorAll('[aria-current="date"]')).toHaveLength(1);
  });

  it("shows an empty state with a manage button when there is no plan", () => {
    render(<PlanScreen {...baseProps} plan={undefined} />);
    expect(screen.getByText("No plan yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Manage plans" }));
    expect(baseProps.onManagePlans).toHaveBeenCalledTimes(1);
  });

  it("lists the plan's sessions in order, not seven rest days, when it has no day schedule", () => {
    const tue = createEmptyDay("2026-12-22", "pull-a", templates);
    tue.main[0].done = true;
    render(<PlanScreen {...baseProps} plan={{ ...plan, schedule: undefined }} allData={{ "2026-12-22": tue }} />);
    expect(screen.queryByText("Rest")).toBeNull();
    const items = screen.getAllByRole("listitem");
    expect(items.map((i) => i.textContent?.replace("Done", ""))).toEqual(["Push A", "Pull A"]);
    expect(within(items[1]).getByLabelText("Done")).toBeTruthy();
    expect(within(items[0]).queryByLabelText("Done")).toBeNull();
  });
});
