import { describe, expect, it } from "vitest";
import { createEmptyDay } from "../../../utils";
import { SAMPLE_TEMPLATES } from "../templates/sampleTemplates.testSupport";
import {
  applyDayUpdates,
  clearDayKeepingSession,
  deleteItemInSection,
  clearSetInSection,
  logSetInSection,
  resetSectionsFromTemplate,
  skipItemInSection,
  toggleItemInSection,
} from "./WorkoutStateTransitions";

describe("WorkoutStateTransitions sets", () => {
  const base = () => createEmptyDay("2026-02-17", "tennis", SAMPLE_TEMPLATES);

  it("logs a set on the matching item only and leaves the others identical", () => {
    const day = base();
    const [first, ...rest] = day.main;
    const updated = logSetInSection(day, "main", first.id, 0, { kg: 20, reps: 10 });

    expect(updated.main[0].sets?.[0]).toEqual({ kg: 20, reps: 10, done: true });
    rest.forEach((item, index) => expect(updated.main[index + 1]).toBe(item));
  });

  it("skips an item without losing its sets", () => {
    const day = base();
    const id = day.main[0].id;
    const logged = logSetInSection(day, "main", id, 0, { kg: 20, reps: 10 });
    const skipped = skipItemInSection(logged, "main", id);

    expect(skipped.main[0].done).toBe(true);
    expect(skipped.main[0].sets).toEqual(logged.main[0].sets);
  });

  it("clears one set and reopens the item", () => {
    const day = base();
    const id = day.main[0].id;
    let current = logSetInSection(day, "main", id, 0, { kg: 20, reps: 10 });
    current = logSetInSection(current, "main", id, 1, { kg: 20, reps: 10 });
    const cleared = clearSetInSection(current, "main", id, 1);

    expect(cleared.main[0].sets?.[1]).toEqual({ kg: 20, reps: 10, done: false });
    expect(cleared.main[0].sets?.[0].done).toBe(true);
  });

  it("unticking an item keeps its logged sets", () => {
    const day = base();
    const id = day.main[0].id;
    const logged = logSetInSection(day, "main", id, 0, { kg: 20, reps: 10 });
    const unticked = toggleItemInSection(toggleItemInSection(logged, "main", id, true), "main", id, false);

    expect(unticked.main[0].done).toBe(false);
    expect(unticked.main[0].sets).toEqual(logged.main[0].sets);
  });
});

describe("WorkoutStateTransitions", () => {
  it("applies partial updates without mutating unrelated fields", () => {
    const day = createEmptyDay("2026-02-17", "tennis", SAMPLE_TEMPLATES);
    const updated = applyDayUpdates(day, { warmupNotes: "Felt good" });

    expect(updated.warmupNotes).toBe("Felt good");
    expect(updated.mainNotes).toBe(day.mainNotes);
    expect(updated.sessionType).toBe(day.sessionType);
  });

  it("toggles a warmup item state", () => {
    const day = createEmptyDay("2026-02-17", "tennis", SAMPLE_TEMPLATES);
    const id = day.warmup[0].id;

    const updated = toggleItemInSection(day, "warmup", id, true);

    expect(updated.warmup.find((item) => item.id === id)?.done).toBe(true);
  });

  it("deletes an item from main section", () => {
    const day = createEmptyDay("2026-02-17", "tennis", SAMPLE_TEMPLATES);
    const id = day.main[0].id;

    const updated = deleteItemInSection(day, "main", id);

    expect(updated.main.some((item) => item.id === id)).toBe(false);
    expect(updated.main.length).toBe(day.main.length - 1);
  });

  it("resets sections from template and keeps check-in fields", () => {
    const day = createEmptyDay("2026-02-17", "gym");
    day.warmupNotes = "keep warmup notes";
    day.mainNotes = "keep main notes";
    day.weight = "79.5";
    day.checkNotes = "sleep ok";

    const updated = resetSectionsFromTemplate("2026-02-17", "gym", day);

    expect(updated.warmupNotes).toBe("keep warmup notes");
    expect(updated.mainNotes).toBe("keep main notes");
    expect(updated.weight).toBe("79.5");
    expect(updated.checkNotes).toBe("sleep ok");
    expect(updated.warmupTimerMs).toBe(0);
    expect(updated.mainTimerMs).toBe(0);
  });

  it("clears day while keeping the provided session type", () => {
    const cleared = clearDayKeepingSession("2026-02-17", "swim");

    expect(cleared.sessionType).toBe("swim");
    expect(cleared.date).toBe("2026-02-17");
  });
});

