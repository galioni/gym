import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Stepper } from "./Stepper";

const setup = (value: number, extra: Partial<React.ComponentProps<typeof Stepper>> = {}) => {
  const onChange = vi.fn();
  render(<Stepper value={value} step={2.5} min={0} max={999} decimals={1} label="Weight" unit="kg" onChange={onChange} {...extra} />);
  return onChange;
};

describe("Stepper", () => {
  afterEach(cleanup);

  it("moves by the step with the plus and minus buttons", () => {
    const onChange = setup(60);
    fireEvent.click(screen.getByRole("button", { name: "Increase Weight" }));
    fireEvent.click(screen.getByRole("button", { name: "Decrease Weight" }));
    expect(onChange).toHaveBeenNthCalledWith(1, 62.5);
    expect(onChange).toHaveBeenNthCalledWith(2, 57.5);
  });

  it("clamps at the bounds", () => {
    const low = setup(1, { min: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Decrease Weight" }));
    expect(low).toHaveBeenCalledWith(0);
  });

  it("accepts a typed value with a comma as decimal separator", () => {
    const onChange = setup(60);
    fireEvent.change(screen.getByRole("textbox", { name: "Weight" }), { target: { value: "62,5" } });
    expect(onChange).toHaveBeenLastCalledWith(62.5);
  });

  it("ignores garbage and clamps typed numbers", () => {
    const onChange = setup(60);
    const input = screen.getByRole("textbox", { name: "Weight" });
    fireEvent.change(input, { target: { value: "abc" } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "5000" } });
    expect(onChange).toHaveBeenLastCalledWith(999);
  });

  it("rounds to whole numbers when decimals is 0", () => {
    const onChange = setup(8, { step: 1, decimals: 0, label: "Reps", unit: undefined });
    fireEvent.change(screen.getByRole("textbox", { name: "Reps" }), { target: { value: "9.6" } });
    expect(onChange).toHaveBeenLastCalledWith(10);
  });
});
