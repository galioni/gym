import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlansEditor } from "./PlansEditor";
import { LanguageContext } from "../../../i18n/useI18n";
import type { Plan } from "../../../../types";

const options = [{ value: "push", label: "Push" }];
const handlers = {
  onCreatePlan: vi.fn(),
  onUpdatePlan: vi.fn(),
  onDeletePlan: vi.fn(),
  onSetActivePlan: vi.fn(),
};

function renderEditor(language: "en" | "pt", plans: Plan[] = []) {
  render(
    <LanguageContext.Provider value={{ language, setLanguage: () => undefined }}>
      <PlansEditor plans={plans} activePlanId={plans[0]?.id ?? null} sessionOptions={options} {...handlers} />
    </LanguageContext.Provider>
  );
}

describe("PlansEditor language", () => {
  afterEach(cleanup);

  it("shows the empty state and the create form in Portuguese", () => {
    renderEditor("pt");
    expect(screen.getByText("Nenhum plano ainda.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Novo plano/ }));
    expect(screen.getByPlaceholderText("Nome do plano (ex.: Bloco de força)")).toBeTruthy();
    expect(screen.getByText("Sessões deste plano")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Atribuir sessões a dias/ }));
    expect(screen.getByText("Segunda-feira")).toBeTruthy();
  });

  it("shows an existing plan in Portuguese", () => {
    renderEditor("pt", [{ id: "p1", label: "Bloco", sessionIds: [], createdAt: "", updatedAt: "" } as unknown as Plan]);
    expect(screen.getByText("Ativo")).toBeTruthy();
    expect(screen.getByText("Nenhuma sessão")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Editar plano" })).toBeTruthy();
  });

  it("keeps the English text for English", () => {
    renderEditor("en");
    expect(screen.getByText("No plans yet.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /New plan/ })).toBeTruthy();
  });
});
