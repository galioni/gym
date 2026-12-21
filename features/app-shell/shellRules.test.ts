import { describe, expect, it } from "vitest";
import { shouldShowStickyFooter } from "./shellRules";

describe("shouldShowStickyFooter", () => {
  const base = { page: "dashboard" as const, hasSessions: true, isMobile: false, inWorkout: false };

  it("shows on the desktop dashboard", () => {
    expect(shouldShowStickyFooter(base)).toBe(true);
  });
  it("shows inside the full-screen workout on mobile (progress and Clear Day)", () => {
    expect(shouldShowStickyFooter({ ...base, isMobile: true, inWorkout: true })).toBe(true);
  });
  it("is hidden on the mobile Today screen, other pages, and with no sessions", () => {
    expect(shouldShowStickyFooter({ ...base, isMobile: true })).toBe(false);
    expect(shouldShowStickyFooter({ ...base, page: "plan" })).toBe(false);
    expect(shouldShowStickyFooter({ ...base, hasSessions: false })).toBe(false);
  });
});
