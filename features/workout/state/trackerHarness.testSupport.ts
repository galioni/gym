import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { vi } from "vitest";
import { useWorkoutTracker } from "./useWorkoutTracker";
import { WorkoutDataService } from "../../../application/workout/WorkoutDataService";
import { WorkoutDataRepository } from "../../../interfaces/workout/WorkoutDataRepository";
import { NO_TEMPLATES } from "../../../constants";
import { DayData, Templates } from "../../../types";

export type TrackerTestState = ReturnType<typeof useWorkoutTracker>;

/**
 * Mounts useWorkoutTracker against an in-memory repository (every method a spy) and returns a way to read its latest state.
 * Call the returned `unmount` from afterEach.
 */
export async function mountTracker(stored: Record<string, DayData> = {}, templates: Templates = NO_TEMPLATES) {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const repository: WorkoutDataRepository = {
    readAll: vi.fn().mockResolvedValue(stored),
    writeAll: vi.fn().mockResolvedValue(undefined),
    readSnapshot: vi.fn().mockResolvedValue(null),
    writeSnapshot: vi.fn().mockResolvedValue(undefined),
  };
  const service = new WorkoutDataService(repository);
  const state: { latest: TrackerTestState | null } = { latest: null };
  const Harness = () => {
    state.latest = useWorkoutTracker(service, templates);
    return null;
  };

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(createElement(Harness));
  });
  await act(async () => {
    await Promise.resolve();
  });

  return {
    repository,
    getLatest: (): TrackerTestState => {
      if (!state.latest) throw new Error("Hook state is not ready");
      return state.latest;
    },
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}
