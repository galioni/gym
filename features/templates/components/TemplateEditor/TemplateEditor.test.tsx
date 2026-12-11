import React from "react";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TemplateEditor } from "./TemplateEditor";
import { FeedbackContext } from "../../../feedback/context/FeedbackContext";
import { FeedbackContextValue } from "../../../feedback/types/feedbackTypes";

function renderEditor(onCreateSessionType = vi.fn().mockResolvedValue({ status: "success", message: "ok", sessionType: "yoga" })) {
  const handlers = {
    onSaveSection: vi.fn().mockReturnValue([]),
    onSaveVideoUrl: vi.fn(),
    onUndoSection: vi.fn(),
    onResetSection: vi.fn(),
    onCreateSessionType,
    onRenameSessionType: vi.fn(),
    onDeleteSessionType: vi.fn(),
  };
  const feedback = { showToast: vi.fn(), confirm: vi.fn() } as unknown as FeedbackContextValue;
  render(
    <FeedbackContext.Provider value={feedback}>
      <TemplateEditor
        templates={{}}
        sessionOptions={[]}
        saveError={null}
        exerciseLibrary={[]}
        {...handlers}
      />
    </FeedbackContext.Provider>
  );
  return handlers;
}

describe("TemplateEditor with no sessions", () => {
  afterEach(cleanup);

  it("offers only the new-session form, with no row editing, reset or video controls", () => {
    renderEditor();

    expect(screen.getByText("No sessions yet.")).toBeTruthy();
    expect(screen.getByPlaceholderText("e.g. Morning Yoga")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Save$/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Reset/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Add Exercise/ })).toBeNull();
    expect(screen.queryByPlaceholderText("https://youtube.com/watch?v=...")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("creates a session from the form", async () => {
    const { onCreateSessionType } = renderEditor();

    fireEvent.change(screen.getByPlaceholderText("e.g. Morning Yoga"), { target: { value: "Yoga" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => expect(onCreateSessionType).toHaveBeenCalledWith("Yoga"));
  });
});

describe("TemplateEditor reset", () => {
  afterEach(cleanup);

  it("says the section was cleared, since reset now empties it", () => {
    const onResetSection = vi.fn();
    const feedback = { showToast: vi.fn(), confirm: vi.fn() } as unknown as FeedbackContextValue;
    render(
      <FeedbackContext.Provider value={feedback}>
        <TemplateEditor
          templates={{ yoga: { warmup: [], main: [] } }}
          sessionOptions={[{ value: "yoga", label: "Yoga" }]}
          saveError={null}
          exerciseLibrary={[]}
          onSaveSection={vi.fn().mockReturnValue([])}
          onSaveVideoUrl={vi.fn()}
          onUndoSection={vi.fn()}
          onResetSection={onResetSection}
          onCreateSessionType={vi.fn()}
          onRenameSessionType={vi.fn()}
          onDeleteSessionType={vi.fn()}
        />
      </FeedbackContext.Provider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Reset/ }));

    expect(onResetSection).toHaveBeenCalledWith("yoga", "main");
    expect(feedback.showToast).toHaveBeenCalledWith({ tone: "info", title: "Section cleared" });
  });
});
