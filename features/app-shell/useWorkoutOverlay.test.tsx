import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWorkoutOverlay } from "./useWorkoutOverlay";

const firePopState = () => window.dispatchEvent(new PopStateEvent("popstate"));

describe("useWorkoutOverlay", () => {
  beforeEach(() => {
    window.history.replaceState(null, "");
  });
  afterEach(() => vi.restoreAllMocks());

  it("starts closed", () => {
    const { result } = renderHook(() => useWorkoutOverlay());
    expect(result.current.open).toBe(false);
  });

  it("opens and pushes one history entry, even if opened twice", () => {
    const push = vi.spyOn(window.history, "pushState");
    const { result } = renderHook(() => useWorkoutOverlay());
    act(() => result.current.openWorkout());
    act(() => result.current.openWorkout());
    expect(result.current.open).toBe(true);
    expect(push).toHaveBeenCalledTimes(1);
    expect(window.history.state).toMatchObject({ dgWorkout: true });
  });

  it("closes on the back gesture (popstate) and stays closed on a second one", () => {
    const { result } = renderHook(() => useWorkoutOverlay());
    act(() => result.current.openWorkout());
    act(() => firePopState());
    expect(result.current.open).toBe(false);
    act(() => firePopState());
    expect(result.current.open).toBe(false);
  });

  it("closeWorkout goes back one history entry and closes once popstate arrives", () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => firePopState());
    const { result } = renderHook(() => useWorkoutOverlay());
    act(() => result.current.openWorkout());
    act(() => result.current.closeWorkout());
    expect(back).toHaveBeenCalledTimes(1);
    expect(result.current.open).toBe(false);
  });

  it("closeWorkout does nothing when the overlay is not open", () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => undefined);
    const { result } = renderHook(() => useWorkoutOverlay());
    act(() => result.current.closeWorkout());
    expect(back).not.toHaveBeenCalled();
    expect(result.current.open).toBe(false);
  });
});

describe("useWorkoutOverlay mode", () => {
  beforeEach(() => {
    window.history.replaceState(null, "");
  });

  it("opens in guided mode, can switch to the checklist, and reopens in guided mode", () => {
    const { result } = renderHook(() => useWorkoutOverlay());
    act(() => result.current.openWorkout());
    expect(result.current.mode).toBe("guided");
    act(() => result.current.setMode("checklist"));
    expect(result.current.mode).toBe("checklist");
    act(() => firePopState());
    act(() => result.current.openWorkout());
    expect(result.current.mode).toBe("guided");
  });
});
