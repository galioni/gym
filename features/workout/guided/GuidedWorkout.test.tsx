import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DayData, WorkoutItem } from "../../../types";
import { LanguageContext } from "../../i18n/useI18n";
import { GuidedWorkout } from "./GuidedWorkout";

const item = (id: string, text: string, extra: Partial<WorkoutItem> = {}): WorkoutItem => ({ id, text, target: "3x8-12", done: false, ...extra });
const day = (main: WorkoutItem[], date = "2026-12-21", warmup: WorkoutItem[] = []): DayData => ({
  date, sessionType: "push-a", warmup, main, warmupNotes: "", mainNotes: "", warmupTimerMs: 0, mainTimerMs: 0, weight: "", checkNotes: "",
});

const handlers = () => ({
  onLogSet: vi.fn(), onClearSet: vi.fn(), onToggleWarmup: vi.fn(), onSkip: vi.fn(), onShowChecklist: vi.fn(), onFinish: vi.fn(), onUpdateTimer: vi.fn(),
});

describe("GuidedWorkout warm-up", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
  });

  const warmup = () => [item("w1", "Bike", { target: "5 min" }), item("w2", "Arm circles", { target: "2 x 10" })];
  const open = (today: DayData, h = handlers(), focusItemId?: string) =>
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} focusItemId={focusItemId} {...h} />);

  it("starts with the warm-up: its items first, the exercises after", () => {
    open(day([item("a", "Bench")], "2026-12-21", warmup()));
    expect(screen.getByRole("heading", { name: "Warm-up" })).toBeTruthy();
    expect(screen.getByText("Bike")).toBeTruthy();
    expect(screen.getByText("5 min")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Bench" })).toBeNull();
  });

  it("ticks and unticks a warm-up item", () => {
    const h = handlers();
    open(day([item("a", "Bench")], "2026-12-21", [item("w1", "Bike"), item("w2", "Arm circles", { done: true })]), h);
    fireEvent.click(screen.getByRole("checkbox", { name: /Bike/ }));
    expect(h.onToggleWarmup).toHaveBeenCalledWith("w1", true);
    fireEvent.click(screen.getByRole("checkbox", { name: /Arm circles/ }));
    expect(h.onToggleWarmup).toHaveBeenCalledWith("w2", false);
  });

  it("moves on to the exercises, skipping the warm-up if nothing was ticked", () => {
    open(day([item("a", "Bench")], "2026-12-21", warmup()));
    fireEvent.click(screen.getByRole("button", { name: "Skip warm-up" }));
    expect(screen.getByRole("heading", { name: "Bench" })).toBeTruthy();
  });

  it("keeps offering to skip while an item is unticked, and opens on the exercises when every item is already ticked", () => {
    const done = warmup().map((entry) => ({ ...entry, done: true }));
    open(day([item("a", "Bench")], "2026-12-21", [...done, item("w3", "Hip circles")]));
    expect(screen.getByRole("button", { name: "Skip warm-up" })).toBeTruthy();
    cleanup();
    open(day([item("a", "Bench")], "2026-12-21", done.map((entry) => ({ ...entry }))));
    // All ticked from the start: nothing left to warm up, so it opens on the exercises.
    expect(screen.getByRole("heading", { name: "Bench" })).toBeTruthy();
  });

  it("shows 'Start exercises' after ticking the last item in the screen", () => {
    const today = day([item("a", "Bench")], "2026-12-21", [item("w1", "Bike")]);
    const h = handlers();
    const { rerender } = render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...h} />);
    rerender(<GuidedWorkout day={{ ...today, warmup: [item("w1", "Bike", { done: true })] }} allData={{ [today.date]: today }} {...h} />);
    expect(screen.getByRole("button", { name: "Start exercises" })).toBeTruthy();
  });

  it("does not interrupt a workout in progress or one opened on a tapped exercise", () => {
    open(day([item("a", "Bench", { done: true }), item("b", "Fly")], "2026-12-21", warmup()));
    expect(screen.getByRole("heading", { name: "Fly" })).toBeTruthy();
    cleanup();
    open(day([item("a", "Bench"), item("b", "Fly")], "2026-12-21", warmup()), handlers(), "b");
    expect(screen.getByRole("heading", { name: "Fly" })).toBeTruthy();
  });

  it("has no warm-up screen when the day has no warm-up", () => {
    open(day([item("a", "Bench")]));
    expect(screen.queryByRole("heading", { name: "Warm-up" })).toBeNull();
  });
});

describe("GuidedWorkout", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
  });

  it("shows the first unfinished exercise and its set position", () => {
    const today = day([item("a", "Bench", { done: true }), item("b", "Fly")]);
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...handlers()} />);
    expect(screen.getByRole("heading", { name: "Fly" })).toBeTruthy();
    expect(screen.getByText("Set 1 of 3")).toBeTruthy();
    expect(screen.getByText("Exercise 2 of 2")).toBeTruthy();
  });

  it("Complete set logs the steppers' values and starts the rest countdown", () => {
    const today = day([item("a", "Bench")]);
    const h = handlers();
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...h} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Weight" }), { target: { value: "40" } });
    fireEvent.click(screen.getByRole("button", { name: "Complete set" }));
    expect(h.onLogSet).toHaveBeenCalledWith("a", 0, { kg: 40, reps: 8 });
    expect(screen.getByText("1:30")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(screen.getByText("1:00")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "+15 s" }));
    expect(screen.getByText("1:15")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Skip rest" }));
    expect(screen.queryByText("1:15")).toBeNull();
  });

  it("uses the saved rest time", () => {
    localStorage.setItem("dg-rest-seconds", "120");
    const today = day([item("a", "Bench")]);
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...handlers()} />);
    fireEvent.click(screen.getByRole("button", { name: "Complete set" }));
    expect(screen.getByText("2:00")).toBeTruthy();
  });

  it("moves to the next exercise when the item is done and shows logged sets as chips", () => {
    const logged = item("a", "Bench", { sets: [{ kg: 40, reps: 8, done: true }, { kg: 42.5, reps: 7, done: true }], target: "3x8" });
    const today = day([logged, item("b", "Fly")]);
    const { rerender } = render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...handlers()} />);
    expect(screen.getByText("40 kg × 8")).toBeTruthy();
    expect(screen.getByText("Set 3 of 3")).toBeTruthy();
    const finished = day([{ ...logged, done: true }, item("b", "Fly")]);
    rerender(<GuidedWorkout day={finished} allData={{ [finished.date]: finished }} {...handlers()} />);
    expect(screen.getByRole("heading", { name: "Fly" })).toBeTruthy();
  });

  it("tapping a logged set edits it without starting the rest, and Clear set undoes it", () => {
    const logged = item("a", "Bench", { target: "3x8", sets: [{ kg: 40, reps: 8, done: true }, { kg: 42.5, reps: 7, done: true }] });
    const today = day([logged]);
    const h = handlers();
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...h} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit set 2: 42.5 kg × 7" }));
    expect(screen.getByText("Set 2 of 3")).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: "Reps" }), { target: { value: "9" } });
    fireEvent.click(screen.getByRole("button", { name: "Update set" }));
    expect(h.onLogSet).toHaveBeenCalledWith("a", 1, { kg: 42.5, reps: 9 });
    expect(screen.queryByText("1:30")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Edit set 1: 40 kg × 8" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear set" }));
    expect(h.onClearSet).toHaveBeenCalledWith("a", 0);
  });

  it("opens on the exercise that was tapped on Today", () => {
    const today = day([item("a", "Bench", { target: "1x8" }), item("b", "Fly", { target: "1x12" })]);
    const h = handlers();
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} focusItemId="b" {...h} />);
    expect(screen.getByRole("heading", { name: "Fly" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Complete set" }));
    expect(h.onLogSet).toHaveBeenCalledWith("b", 0, { kg: 0, reps: 12 });
  });

  it("hides Skip exercise while a logged set is being edited, so a double tap on Clear cannot skip", () => {
    const logged = item("a", "Bench", { target: "3x8", sets: [{ kg: 40, reps: 8, done: true }] });
    const today = day([logged]);
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...handlers()} />);
    expect(screen.getByRole("button", { name: "Skip exercise" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit set 1: 40 kg × 8" }));
    expect(screen.queryByRole("button", { name: "Skip exercise" })).toBeNull();
  });

  it("announces the workout clock as a timer", () => {
    const today = { ...day([item("a", "Bench")]), mainTimerMs: 65_000 };
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...handlers()} />);
    expect(screen.getByRole("timer", { name: "Workout time" }).textContent).toBe("1:05");
  });

  it("shows the workout clock from the saved time", () => {
    const today = { ...day([item("a", "Bench")]), mainTimerMs: 65_000 };
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...handlers()} />);
    expect(screen.getByText("1:05")).toBeTruthy();
  });

  it("hints at a superset when the exercise is one", () => {
    const today = day([item("a", "Superset: Row + Curl")]);
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...handlers()} />);
    expect(screen.getByText("Superset: go straight to the next exercise and rest after both.")).toBeTruthy();
  });

  it("Skip calls onSkip", () => {
    const today = day([item("a", "Bench")]);
    const h = handlers();
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...h} />);
    fireEvent.click(screen.getByRole("button", { name: "Skip exercise" }));
    expect(h.onSkip).toHaveBeenCalledWith("a");
  });

  it("shows last time's numbers only when an earlier day logged the exercise", () => {
    const earlier = day([item("x", "bench", { sets: [{ kg: 60, reps: 8, done: true }, { kg: 57.5, reps: 7, done: true }] })], "2026-12-14");
    const today = day([item("a", "Bench")]);
    const { unmount } = render(<GuidedWorkout day={today} allData={{ [earlier.date]: earlier, [today.date]: today }} {...handlers()} />);
    expect(screen.getByText("Last time: 60 kg × 8, 57.5 kg × 7")).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "Weight" }) as HTMLInputElement).value).toBe("60");
    unmount();
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...handlers()} />);
    expect(screen.queryByText(/Last time/)).toBeNull();
  });

  it("says '1 exercise done' in the singular", () => {
    const today = day([item("a", "Bench", { done: true })]);
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...handlers()} />);
    expect(screen.getByText("1 exercise done")).toBeTruthy();
  });

  it("writes weights with a decimal comma in Portuguese", () => {
    const logged = item("a", "Bench", { target: "3x8", sets: [{ kg: 62.5, reps: 8, done: true }] });
    const today = day([logged]);
    render(
      <LanguageContext.Provider value={{ language: "pt", setLanguage: () => undefined }}>
        <GuidedWorkout day={today} allData={{ [today.date]: today }} {...handlers()} />
      </LanguageContext.Provider>
    );
    expect(screen.getByRole("button", { name: "Editar série 1: 62,5 kg × 8" })).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "Carga" }) as HTMLInputElement).value).toBe("62,5");
  });

  it("ignores a second tap on Complete set made right after the first", () => {
    const today = day([item("a", "Bench", { target: "3x8" })]);
    const h = handlers();
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...h} />);
    const button = screen.getByRole("button", { name: "Complete set" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(h.onLogSet).toHaveBeenCalledTimes(1);
  });

  it("shows a completion state and Finish when everything is done", () => {
    const today = day([item("a", "Bench", { done: true })]);
    const h = handlers();
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...h} />);
    expect(screen.getByText("Workout complete")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(h.onFinish).toHaveBeenCalled();
  });

  it("offers the checklist from the completion screen (warm-up, notes and check-in live there)", () => {
    const today = day([item("a", "Bench", { done: true })]);
    const h = handlers();
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...h} />);
    fireEvent.click(screen.getByRole("button", { name: "Checklist" }));
    expect(h.onShowChecklist).toHaveBeenCalled();
  });

  it("re-entering an unticked, fully logged exercise edits its last set with its own numbers instead of restarting at set 1", () => {
    const logged = item("a", "Bench", { target: "3x8", sets: [{ kg: 40, reps: 8, done: true }, { kg: 42.5, reps: 8, done: true }, { kg: 45, reps: 6, done: true }] });
    const today = day([logged]);
    const h = handlers();
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...h} />);
    expect(screen.getByText("Set 3 of 3")).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "Weight" }) as HTMLInputElement).value).toBe("45");
    fireEvent.click(screen.getByRole("button", { name: "Complete set" }));
    expect(h.onLogSet).toHaveBeenCalledWith("a", 2, { kg: 45, reps: 6 });
  });

  it("with no exercises offers the checklist instead of crashing", () => {
    const today = day([]);
    const h = handlers();
    render(<GuidedWorkout day={today} allData={{}} {...h} />);
    expect(screen.getByText("No exercises in this session.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Checklist" }));
    expect(h.onShowChecklist).toHaveBeenCalled();
  });

  it("links the video when the exercise has one", () => {
    const today = day([item("a", "Bench", { videoUrl: "https://youtu.be/abc" })]);
    render(<GuidedWorkout day={today} allData={{ [today.date]: today }} {...handlers()} />);
    expect((screen.getByRole("link", { name: /Watch video/ }) as HTMLAnchorElement).href).toBe("https://youtu.be/abc");
  });
});
