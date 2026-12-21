import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_REST_SECONDS, REST_STORAGE_KEY, getRestSeconds, setRestSeconds } from "./restSetting";

describe("rest setting", () => {
  afterEach(() => localStorage.clear());

  it("defaults to 90 seconds", () => {
    expect(DEFAULT_REST_SECONDS).toBe(90);
    expect(getRestSeconds()).toBe(90);
  });

  it("stores a value and clamps it to 15..600", () => {
    setRestSeconds(120);
    expect(getRestSeconds()).toBe(120);
    setRestSeconds(5);
    expect(getRestSeconds()).toBe(15);
    setRestSeconds(5000);
    expect(getRestSeconds()).toBe(600);
  });

  it("falls back to the default for garbage in storage", () => {
    localStorage.setItem(REST_STORAGE_KEY, "abc");
    expect(getRestSeconds()).toBe(90);
    localStorage.setItem(REST_STORAGE_KEY, "-4");
    expect(getRestSeconds()).toBe(15);
  });
});
