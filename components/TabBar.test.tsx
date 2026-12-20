import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TabBar } from "./TabBar";

describe("TabBar", () => {
  afterEach(cleanup);

  it("shows the four tabs and marks the active one", () => {
    render(<TabBar active="dashboard" onSelect={vi.fn()} />);
    const names = screen.getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["Today", "Plan", "Progress", "You"]);
    expect(screen.getByRole("button", { name: "Today" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("button", { name: "Plan" }).getAttribute("aria-current")).toBeNull();
  });

  it("maps each tab to its page", () => {
    const onSelect = vi.fn();
    render(<TabBar active="dashboard" onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "Plan" }));
    fireEvent.click(screen.getByRole("button", { name: "Progress" }));
    fireEvent.click(screen.getByRole("button", { name: "You" }));
    expect(onSelect.mock.calls.map((c) => c[0])).toEqual(["plan", "history", "settings"]);
  });

  it("is mobile-only and keeps clear of the iPhone home indicator", () => {
    render(<TabBar active="plan" onSelect={vi.fn()} />);
    const nav = screen.getByRole("navigation");
    expect(nav.className).toContain("md:hidden");
    expect(nav.className).toContain("fixed");
    expect(nav.style.paddingBottom).toContain("safe-area-inset-bottom");
  });
});
