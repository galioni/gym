import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mountTracker } from "./trackerHarness.testSupport";
import { SAMPLE_TEMPLATES } from "../../../application/workout/templates/sampleTemplates.testSupport";
import { createEmptyDay, toLocalDateKey } from "../../../utils";
import { DayData, Templates } from "../../../types";
import { NO_TEMPLATES, UNASSIGNED_SESSION_TYPE } from "../../../constants";

describe("useWorkoutTracker", () => {
  let unmount: (() => void) | null = null;
  const mountEmptyTracker = async (...args: Parameters<typeof mountTracker>) => {
    const mounted = await mountTracker(...args);
    unmount = mounted.unmount;
    return mounted;
  };

  afterEach(() => {
    unmount?.();
    unmount = null;
  });

  it("uses local date keys and duplicates previous-day notes/weight", async () => {
    const date = "2026-02-18";
    const previousDate = "2026-02-17";
    const { getLatest } = await mountEmptyTracker(
      {
        [previousDate]: {
          ...createEmptyDay(previousDate, "gym", SAMPLE_TEMPLATES),
          warmupNotes: "Prev warmup",
          mainNotes: "Prev main",
          checkNotes: "Prev check",
          weight: "81.2",
        },
      },
      SAMPLE_TEMPLATES
    );

    expect(getLatest().currentDate).toBe(toLocalDateKey(new Date()));

    act(() => {
      getLatest().setCurrentDate(date);
    });

    // A day only exists once a session is chosen, so pick one before duplicating onto it.
    act(() => {
      getLatest().changeSessionType("gym");
    });

    let duplicated = false;
    act(() => {
      duplicated = getLatest().duplicatePreviousDayNotesAndWeight();
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(duplicated).toBe(true);
    expect(getLatest().currentDay.warmupNotes).toBe("Prev warmup");
    expect(getLatest().currentDay.mainNotes).toBe("Prev main");
    expect(getLatest().currentDay.checkNotes).toBe("Prev check");
    expect(getLatest().currentDay.weight).toBe("81.2");
  });

  it("starts an empty day unassigned and persists nothing until the user changes it", async () => {
    const { repository, getLatest } = await mountEmptyTracker();

    expect(getLatest().currentDay.sessionType).toBe(UNASSIGNED_SESSION_TYPE);
    expect(repository.writeAll).not.toHaveBeenCalled();
  });

  it("stores the chosen session type once the user changes it", async () => {
    const { repository, getLatest } = await mountEmptyTracker();

    await act(async () => {
      getLatest().changeSessionType("workout-a");
    });

    const date = getLatest().currentDate;
    expect(getLatest().allData[date].sessionType).toBe("workout-a");
    expect(repository.writeAll).toHaveBeenCalledTimes(1);
    expect(vi.mocked(repository.writeAll).mock.calls[0][0][date].sessionType).toBe("workout-a");
  });

  it("never persists a placeholder day when edited before a session is chosen", async () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = toLocalDateKey(yesterday);
    const { repository, getLatest } = await mountEmptyTracker({
      [yesterdayKey]: { ...createEmptyDay(yesterdayKey, "workout-a", NO_TEMPLATES), mainNotes: "Prev", weight: "80" },
    });
    const date = getLatest().currentDate;

    await act(async () => {
      getLatest().updateDay({ weight: "81" });
    });
    await act(async () => {
      getLatest().updateDayDebounced({ mainNotes: "typed" });
    });
    await act(async () => {
      getLatest().clearCurrentDay();
    });
    await act(async () => {
      getLatest().duplicatePreviousDayNotesAndWeight();
    });

    expect(repository.writeAll).not.toHaveBeenCalled();
    expect(getLatest().allData[date]).toBeUndefined();
  });

  it("keeps a stored day editable even if its session type is unassigned", async () => {
    const today = toLocalDateKey(new Date());
    const { repository, getLatest } = await mountEmptyTracker({
      [today]: createEmptyDay(today, UNASSIGNED_SESSION_TYPE, NO_TEMPLATES),
    });

    await act(async () => {
      getLatest().updateDay({ weight: "82" });
    });

    expect(repository.writeAll).toHaveBeenCalledTimes(1);
    expect(vi.mocked(repository.writeAll).mock.calls[0][0][today].weight).toBe("82");
  });

  it("leaves a stored orphan day untouched when the first session is created and today is selected", async () => {
    const orphanKey = "2026-01-05";
    const orphan: DayData = { ...createEmptyDay(orphanKey, "swim", NO_TEMPLATES), mainNotes: "kept", weight: "79" };
    const templates: Templates = { "workout-a": { source: "user", warmup: [], main: [] } };
    const { repository, getLatest } = await mountEmptyTracker({ [orphanKey]: orphan }, templates);

    await act(async () => {
      getLatest().setCurrentDate(orphanKey);
    });
    expect(getLatest().currentDay.sessionType).toBe("swim");

    await act(async () => {
      getLatest().setCurrentDate(toLocalDateKey(new Date()));
    });

    expect(getLatest().currentDate).toBe(toLocalDateKey(new Date()));
    expect(getLatest().currentDay.sessionType).toBe("workout-a");
    expect(getLatest().allData[orphanKey]).toEqual(orphan);
    expect(repository.writeAll).not.toHaveBeenCalled();
  });

  it("falls back to the first session by label when sessions exist but the day is not stored", async () => {
    const templates: Templates = {
      zeta: { label: "Zeta", warmup: [], main: [] },
      alpha: { label: "Alpha", warmup: [], main: [] },
    };
    const { repository, getLatest } = await mountEmptyTracker({}, templates);
    expect(getLatest().currentDay.sessionType).toBe("alpha");

    await act(async () => {
      getLatest().updateDay({ weight: "83" });
    });

    const date = getLatest().currentDate;
    expect(repository.writeAll).toHaveBeenCalledTimes(1);
    const saved = vi.mocked(repository.writeAll).mock.calls[0][0][date];
    expect(saved.sessionType).toBe("alpha");
    expect(saved.weight).toBe("83");
  });
});

describe("useWorkoutTracker set logging", () => {
  it("logs a set, saves it, and skip keeps it", async () => {
    const date = toLocalDateKey(new Date());
    const day = createEmptyDay(date, "gym", SAMPLE_TEMPLATES);
    const { getLatest, repository, unmount } = await mountTracker({ [date]: day }, SAMPLE_TEMPLATES);
    const id = getLatest().currentDay.main[0].id;

    act(() => getLatest().logSet("main", id, 0, { kg: 42.5, reps: 9 }));
    await act(async () => { await Promise.resolve(); });

    expect(getLatest().currentDay.main[0].sets?.[0]).toEqual({ kg: 42.5, reps: 9, done: true });
    const saved = vi.mocked(repository.writeAll).mock.calls.at(-1)?.[0] as Record<string, DayData>;
    expect(saved[date].main[0].sets?.[0]).toEqual({ kg: 42.5, reps: 9, done: true });

    act(() => getLatest().skipItem("main", id));
    expect(getLatest().currentDay.main[0].done).toBe(true);
    expect(getLatest().currentDay.main[0].sets).toHaveLength(3);
    unmount();
  });
});
