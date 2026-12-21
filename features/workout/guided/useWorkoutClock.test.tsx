import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWorkoutClock } from "./useWorkoutClock";

describe("useWorkoutClock", () => {
  let total = 0;
  let unmount: () => void = () => undefined;
  const mount = (baseMs: number, running: boolean, onSave: (ms: number) => void) => {
    const Harness = () => {
      total = useWorkoutClock(baseMs, running, onSave);
      return null;
    };
    const root = createRoot(document.createElement("div"));
    act(() => root.render(createElement(Harness)));
    unmount = () => act(() => root.unmount());
  };

  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });
  afterEach(() => {
    unmount();
    vi.useRealTimers();
  });

  it("starts from the saved time and counts up", () => {
    mount(60_000, true, vi.fn());
    expect(total).toBe(60_000);
    act(() => { vi.advanceTimersByTime(5_000); });
    expect(total).toBe(65_000);
  });

  it("saves every 30 seconds and when it is closed", () => {
    const onSave = vi.fn();
    mount(0, true, onSave);
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(onSave).toHaveBeenLastCalledWith(30_000);
    act(() => { vi.advanceTimersByTime(10_000); });
    unmount();
    expect(onSave).toHaveBeenLastCalledWith(40_000);
  });

  it("does not count while not running", () => {
    mount(10_000, false, vi.fn());
    act(() => { vi.advanceTimersByTime(20_000); });
    expect(total).toBe(10_000);
  });

  it("does not count a long gap (phone asleep or app left open) beyond five minutes", () => {
    mount(0, true, vi.fn());
    act(() => {
      vi.setSystemTime(Date.now() + 3 * 60 * 60 * 1000);
      vi.advanceTimersByTime(1_000);
    });
    expect(total).toBeLessThanOrEqual(5 * 60 * 1000 + 1_000);
  });
});
