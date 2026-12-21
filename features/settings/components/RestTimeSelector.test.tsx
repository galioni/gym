import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RestTimeSelector } from "./RestTimeSelector";
import { getRestSeconds } from "../../../application/workout/restSetting";

describe("RestTimeSelector", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("starts at the saved rest time and saves changes in 15 s steps", () => {
    render(<RestTimeSelector />);
    expect((screen.getByRole("textbox", { name: "Rest between sets" }) as HTMLInputElement).value).toBe("90");
    fireEvent.click(screen.getByRole("button", { name: "Increase Rest between sets" }));
    expect(getRestSeconds()).toBe(105);
    expect((screen.getByRole("textbox", { name: "Rest between sets" }) as HTMLInputElement).value).toBe("105");
  });
});
