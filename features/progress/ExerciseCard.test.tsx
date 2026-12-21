import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ExerciseCard } from "./ExerciseCard";
import type { ExerciseProgress } from "../../application/progress/progressModel";

const progress: ExerciseProgress = {
  key: "squat",
  name: "Squat",
  sessions: [
    { date: "2026-12-01", topKg: 60, topReps: 8, sets: [{ kg: 60, reps: 8, done: true }] },
    { date: "2026-12-08", topKg: 65, topReps: 5, sets: [{ kg: 62.5, reps: 8, done: true }, { kg: 65, reps: 5, done: true }] },
  ],
  best: { kg: 65, reps: 5, date: "2026-12-08" },
};

describe("ExerciseCard", () => {
  afterEach(cleanup);

  it("shows the name, the personal best and the number of sessions", () => {
    render(<ExerciseCard progress={progress} />);
    expect(screen.getByText("Squat")).toBeTruthy();
    expect(screen.getByText(/Best: 65 kg × 5/)).toBeTruthy();
    expect(screen.getByText("2 sessions")).toBeTruthy();
  });

  it("expands to list recent sessions newest first with their sets", () => {
    render(<ExerciseCard progress={progress} />);
    const toggle = screen.getByRole("button", { name: /Squat/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const items = screen.getAllByRole("listitem").slice(1); // the first is the card itself
    expect(items[0].textContent).toContain("62.5 kg × 8, 65 kg × 5");
    expect(items[1].textContent).toContain("60 kg × 8");
  });
});
