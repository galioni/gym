import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMediaQuery } from "./useMediaQuery";

describe("useMediaQuery", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is false when matchMedia is unavailable", () => {
    vi.stubGlobal("matchMedia", undefined);
    const { result } = renderHook(() => useMediaQuery("(max-width: 767px)"));
    expect(result.current).toBe(false);
  });

  it("reads the initial match and follows changes", () => {
    let listener: () => void = () => undefined;
    const list = {
      matches: true,
      addEventListener: (_: string, fn: () => void) => void (listener = fn),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal("matchMedia", () => list);
    const { result } = renderHook(() => useMediaQuery("(max-width: 767px)"));
    expect(result.current).toBe(true);
    list.matches = false;
    act(() => listener());
    expect(result.current).toBe(false);
  });
});
