import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DayData, Plan, WorkoutItem } from "../../types";
import { LanguageContext } from "../i18n/useI18n";
import { ProgressScreen } from "./ProgressScreen";

const item = (text: string, extra: Partial<WorkoutItem> = {}): WorkoutItem => ({ id: text, text, done: false, ...extra });
const day = (date: string, main: WorkoutItem[], weight = ""): DayData => ({
  date, sessionType: "legs", warmup: [], main, warmupNotes: "", mainNotes: "", warmupTimerMs: 0, mainTimerMs: 0, weight, checkNotes: "",
});
const plan: Plan = { id: "p", label: "P", sessionIds: ["a", "b", "c"], schedule: { 0: "a", 2: "b", 4: "c" } };
const today = "2026-12-23";

describe("ProgressScreen", () => {
  afterEach(cleanup);

  it("shows both empty states and no NaN with no data", () => {
    const { container } = render(<ProgressScreen allData={{}} today={today} onShowDays={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Progress" })).toBeTruthy();
    expect(screen.getByText("Log sets in the guided workout to see your lifts here.")).toBeTruthy();
    expect(container.textContent).not.toMatch(/NaN|undefined/);
  });

  it("shows this week against the plan, the strength cards and the weight chart", () => {
    const data = {
      "2026-12-21": day("2026-12-21", [item("Squat", { done: true, sets: [{ kg: 60, reps: 8, done: true }] })], "80"),
      "2026-12-22": day("2026-12-22", [item("Lunge", { done: true })]),
    };
    render(<ProgressScreen allData={data} plan={plan} today={today} onShowDays={vi.fn()} />);
    expect(screen.getByText("2 of 3 sessions")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Squat/ })).toBeTruthy();
    expect(screen.getByText("Body weight")).toBeTruthy();
  });

  it("says how many sessions were done when there is no plan", () => {
    const data = { "2026-12-21": day("2026-12-21", [item("Squat", { done: true })]) };
    render(<ProgressScreen allData={data} today={today} onShowDays={vi.fn()} />);
    expect(screen.getByText("1 session done")).toBeTruthy();
  });

  it("the week bars are 8 list items, each with a labelled image inside", () => {
    render(<ProgressScreen allData={{}} plan={plan} today={today} onShowDays={vi.fn()} />);
    const bars = screen.getAllByRole("img", { name: /^Week of / });
    expect(bars).toHaveLength(8);
    // the list keeps its listitem semantics: the labelled image is inside the item, not the item itself
    expect(bars[7].tagName.toLowerCase()).not.toBe("li");
    expect(bars[7].closest("li")).not.toBeNull();
    expect(bars[7].getAttribute("aria-label")).toBe("Week of 21 Dec: 0 of 3 sessions");
  });

  it("scrolls to the top when it appears (coming back from All days)", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    render(<ProgressScreen allData={{}} today={today} onShowDays={vi.fn()} />);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    scrollTo.mockRestore();
  });

  it("calls onShowDays from All days", () => {
    const onShowDays = vi.fn();
    render(<ProgressScreen allData={{}} today={today} onShowDays={onShowDays} />);
    fireEvent.click(screen.getByRole("button", { name: "All days" }));
    expect(onShowDays).toHaveBeenCalled();
  });

  it("renders in Portuguese", () => {
    render(
      <LanguageContext.Provider value={{ language: "pt", setLanguage: () => undefined }}>
        <ProgressScreen allData={{}} today={today} onShowDays={vi.fn()} />
      </LanguageContext.Provider>
    );
    expect(screen.getByRole("heading", { name: "Progresso" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Todos os dias" })).toBeTruthy();
  });
});
