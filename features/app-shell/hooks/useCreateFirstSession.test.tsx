import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCreateFirstSession } from "./useCreateFirstSession";
import { CreateSessionTypeResult } from "../../../application/workout/sessionTypes/sessionTypeRules";
import { toLocalDateKey } from "../../../utils";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("useCreateFirstSession", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
  });

  async function run(addSessionType: (label: string) => Promise<CreateSessionTypeResult>) {
    const setCurrentDate = vi.fn();
    let create: ((label: string) => Promise<CreateSessionTypeResult>) | null = null;
    const Harness = () => {
      create = useCreateFirstSession({ addSessionType, setCurrentDate });
      return null;
    };
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(<Harness />));
    let result: CreateSessionTypeResult | undefined;
    await act(async () => {
      result = await create!("Workout A");
    });
    return { result: result!, setCurrentDate };
  }

  it("adds the session and then moves to today without touching any stored day", async () => {
    const success: CreateSessionTypeResult = { status: "success", message: "ok", sessionType: "workout-a" };
    const addSessionType = vi.fn().mockResolvedValue(success);
    const { result, setCurrentDate } = await run(addSessionType);

    expect(addSessionType).toHaveBeenCalledWith("Workout A");
    expect(setCurrentDate).toHaveBeenCalledWith(toLocalDateKey(new Date()));
    expect(result).toBe(success);
  });

  it("stays on the selected date when the session could not be created", async () => {
    const failure: CreateSessionTypeResult = { status: "error", message: "nope" };
    const { result, setCurrentDate } = await run(vi.fn().mockResolvedValue(failure));

    expect(setCurrentDate).not.toHaveBeenCalled();
    expect(result).toBe(failure);
  });
});
