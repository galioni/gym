import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DayData } from "../../../../types";
import { HistoryPage } from "./HistoryPage";

const day: DayData = {
  date: "2026-12-21", sessionType: "legs", warmup: [], main: [{ id: "a", text: "Squat", done: true }],
  warmupNotes: "", mainNotes: "", warmupTimerMs: 0, mainTimerMs: 0, weight: "80", checkNotes: "",
};
const props = { allData: { [day.date]: day }, onSelectDay: vi.fn(), onDeleteDay: vi.fn(), onBack: vi.fn() };

describe("HistoryPage weight chart", () => {
  afterEach(cleanup);

  it("shows the body-weight card by default", () => {
    render(<HistoryPage {...props} />);
    expect(screen.getByText("Body weight")).toBeTruthy();
  });

  it("omits it when hideWeightChart is set (the mobile Progress tab shows it instead)", () => {
    render(<HistoryPage {...props} hideWeightChart />);
    expect(screen.queryByText("Body weight")).toBeNull();
  });
});
