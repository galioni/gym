import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRestTimer } from "./useRestTimer";

type Timer = ReturnType<typeof useRestTimer>;

describe("useRestTimer", () => {
  let latest: Timer | null = null;
  let unmount: () => void = () => undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const Harness = () => {
      latest = useRestTimer();
      return null;
    };
    const container = document.createElement("div");
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));
    unmount = () => act(() => root.unmount());
  });

  afterEach(() => {
    unmount();
    vi.useRealTimers();
  });

  const get = () => latest as Timer;

  it("is idle until started", () => {
    expect(get().remaining).toBeNull();
  });

  it("counts down, can be extended and ends at null", () => {
    act(() => get().start(90));
    expect(get().remaining).toBe(90);
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(get().remaining).toBe(60);
    act(() => get().add(15));
    expect(get().remaining).toBe(75);
    act(() => { vi.advanceTimersByTime(80_000); });
    expect(get().remaining).toBeNull();
  });

  it("stop clears it", () => {
    act(() => get().start(30));
    act(() => get().stop());
    expect(get().remaining).toBeNull();
  });
});
