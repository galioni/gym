import React from "react";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NoSessionsEmptyState } from "./NoSessionsEmptyState";

describe("NoSessionsEmptyState", () => {
  afterEach(cleanup);

  it("renders the title and hint", () => {
    render(<NoSessionsEmptyState onCreate={vi.fn()} onGenerateWithAi={vi.fn()} />);
    expect(screen.getByText("Create your first session")).toBeTruthy();
    expect(screen.getByPlaceholderText("e.g. Workout A, Run, Legs")).toBeTruthy();
  });

  it("disables the button while the input is empty", () => {
    render(<NoSessionsEmptyState onCreate={vi.fn()} onGenerateWithAi={vi.fn()} />);
    expect((screen.getByRole("button", { name: "Create session" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Session name"), { target: { value: "   " } });
    expect((screen.getByRole("button", { name: "Create session" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("calls onCreate with the trimmed label", async () => {
    const onCreate = vi.fn().mockResolvedValue({ status: "success", message: "ok", sessionType: "workout_a" });
    render(<NoSessionsEmptyState onCreate={onCreate} onGenerateWithAi={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Session name"), { target: { value: "  Workout A " } });
    fireEvent.click(screen.getByRole("button", { name: "Create session" }));
    await waitFor(() => expect(onCreate).toHaveBeenCalledWith("Workout A"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the error in an alert and keeps the input", async () => {
    const message = "Enter a session type name using letters or numbers.";
    const onCreate = vi.fn().mockResolvedValue({ status: "error", message });
    render(<NoSessionsEmptyState onCreate={onCreate} onGenerateWithAi={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Session name"), { target: { value: "!!!" } });
    fireEvent.click(screen.getByRole("button", { name: "Create session" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(message);
    expect((screen.getByLabelText("Session name") as HTMLInputElement).value).toBe("!!!");
  });

  it("calls onGenerateWithAi from the secondary action", () => {
    const onGenerateWithAi = vi.fn();
    render(<NoSessionsEmptyState onCreate={vi.fn()} onGenerateWithAi={onGenerateWithAi} />);
    fireEvent.click(screen.getByRole("button", { name: "or generate a plan with AI" }));
    expect(onGenerateWithAi).toHaveBeenCalledTimes(1);
  });
});
