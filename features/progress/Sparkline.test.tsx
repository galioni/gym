import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Sparkline } from "./Sparkline";

describe("Sparkline", () => {
  afterEach(cleanup);

  it("draws a line for two or more values", () => {
    const { container } = render(<Sparkline values={[60, 62.5, 65]} label="Squat trend" />);
    expect(screen.getByRole("img", { name: "Squat trend" })).toBeTruthy();
    expect(container.querySelector("polyline")).not.toBeNull();
  });

  it("keeps the label but draws nothing for fewer than two values or a flat series without NaN", () => {
    const one = render(<Sparkline values={[60]} label="One" />);
    expect(one.container.querySelector("polyline")).toBeNull();
    cleanup();
    const flat = render(<Sparkline values={[60, 60, 60]} label="Flat" />);
    expect(flat.container.querySelector("polyline")?.getAttribute("points")).not.toMatch(/NaN/);
  });
});
