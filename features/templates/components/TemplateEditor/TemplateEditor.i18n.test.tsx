import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TemplateEditor } from "./TemplateEditor";
import { FeedbackContext } from "../../../feedback/context/FeedbackContext";
import { FeedbackContextValue } from "../../../feedback/types/feedbackTypes";
import { LanguageContext } from "../../../i18n/useI18n";

function renderEditor(language: "en" | "pt", over: Partial<React.ComponentProps<typeof TemplateEditor>> = {}) {
  const showToast = vi.fn();
  const feedback = { showToast, confirm: vi.fn() } as unknown as FeedbackContextValue;
  render(
    <LanguageContext.Provider value={{ language, setLanguage: () => undefined }}>
      <FeedbackContext.Provider value={feedback}>
        <TemplateEditor
          templates={{ legs: { warmup: [], main: [{ id: "1", text: "Squat", target: "3x8" }] } }}
          sessionOptions={[{ value: "legs", label: "Legs" }]}
          saveError={null}
          exerciseLibrary={[]}
          onSaveSection={vi.fn().mockReturnValue([])}
          onSaveVideoUrl={vi.fn()}
          onUndoSection={vi.fn()}
          onResetSection={vi.fn()}
          onCreateSessionType={vi.fn()}
          onRenameSessionType={vi.fn()}
          onDeleteSessionType={vi.fn()}
          {...over}
        />
      </FeedbackContext.Provider>
    </LanguageContext.Provider>
  );
  return { showToast };
}

describe("TemplateEditor language", () => {
  afterEach(cleanup);

  it("shows the editor in Portuguese", () => {
    renderEditor("pt");
    expect(screen.getByText("Modelos de sessão")).toBeTruthy();
    expect(screen.getByText("Link do vídeo da sessão")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Adicionar exercício/ })).toBeTruthy();
    expect(screen.getByPlaceholderText("Exercício")).toBeTruthy();
    expect(screen.getByText("Adicionar link do YouTube")).toBeTruthy();
  });

  it("toasts in Portuguese, including messages that come from the rules", () => {
    const { showToast } = renderEditor("pt");
    fireEvent.click(screen.getByRole("button", { name: /Salvar/ }));
    expect(showToast).toHaveBeenCalledWith({ tone: "success", title: "Modelo salvo" });
  });

  it("translates a validation error returned by the rules", () => {
    const { showToast } = renderEditor("pt", {
      onSaveSection: vi.fn().mockReturnValue([{ rowIndex: 0, field: "text", message: "Exercise name is required." }]),
    });
    fireEvent.click(screen.getByRole("button", { name: /Salvar/ }));
    expect(showToast).toHaveBeenCalledWith({ tone: "error", title: "O nome do exercício é obrigatório." });
    expect(screen.getAllByText("O nome do exercício é obrigatório.").length).toBeGreaterThan(0);
  });

  it("keeps English for English", () => {
    renderEditor("en");
    expect(screen.getByText("Session Templates")).toBeTruthy();
    expect(screen.getByText("Add YT Link")).toBeTruthy();
  });
});
