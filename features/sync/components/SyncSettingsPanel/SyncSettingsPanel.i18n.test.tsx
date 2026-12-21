import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SyncSettingsPanel } from "./SyncSettingsPanel";
import { FeedbackContext } from "../../../feedback/context/FeedbackContext";
import { FeedbackContextValue } from "../../../feedback/types/feedbackTypes";
import { LanguageContext } from "../../../i18n/useI18n";
import type { SyncConflict } from "../../../../application/sync/syncTypes";

vi.mock("../../../auth/hooks/useAuthSession", () => ({
  useAuthSession: () => ({ session: { user: { email: "a@b.c" }, accessToken: "x" } }),
}));

const conflict: SyncConflict = {
  entity: "templates",
  localUpdatedAt: new Date(Date.now() - 3 * 3_600_000).toISOString(),
  cloudUpdatedAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
  previewPaths: ["legs.main.0.text"],
} as SyncConflict;

function renderPanel(language: "en" | "pt", over: Partial<React.ComponentProps<typeof SyncSettingsPanel>> = {}) {
  const feedback = { showToast: vi.fn(), confirm: vi.fn() } as unknown as FeedbackContextValue;
  render(
    <LanguageContext.Provider value={{ language, setLanguage: () => undefined }}>
      <FeedbackContext.Provider value={feedback}>
        <SyncSettingsPanel
          lastSyncedAt={null}
          lastError={null}
          syncMessage=""
          conflicts={[]}
          restorePoints={[]}
          isSyncing={false}
          onSyncNow={vi.fn()}
          onRollback={vi.fn()}
          onPruneRestorePoints={vi.fn()}
          {...over}
        />
      </FeedbackContext.Provider>
    </LanguageContext.Provider>
  );
}

describe("SyncSettingsPanel language", () => {
  afterEach(cleanup);

  it("shows the panel in Portuguese", () => {
    renderPanel("pt");
    expect(screen.getByText("Ajustes de sincronização")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Sincronizar agora/ })).toBeTruthy();
    expect(screen.getByText("Seus dados são sincronizados automaticamente")).toBeTruthy();
    expect(screen.getByText(/Conectado como a@b\.c/)).toBeTruthy();
    expect(screen.getByText("Ainda não sincronizado")).toBeTruthy();
  });

  it("shows conflicts, their diff and the choices in Portuguese", () => {
    renderPanel("pt", { conflicts: [conflict] });
    expect(screen.getByText("Conflito em Modelos")).toBeTruthy();
    expect(screen.getByText(/Este dispositivo há 3h/)).toBeTruthy();
    expect(screen.getByText("O que é diferente")).toBeTruthy();
    expect(screen.getByText("Legs — principal #1: nome")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Manter este dispositivo" })).toBeTruthy();
    expect(screen.getByText(/1 conflito precisa da sua decisão/)).toBeTruthy();
  });

  it("translates the error the sync service reported", () => {
    renderPanel("pt", { lastError: "Failed to save template changes." });
    expect(screen.getByText("Não foi possível salvar as alterações do modelo.")).toBeTruthy();
    expect(screen.getByText("Houve um problema na sincronização. Seus dados estão seguros neste dispositivo.")).toBeTruthy();
  });

  it("keeps English for English", () => {
    renderPanel("en", { conflicts: [conflict] });
    expect(screen.getByText("Templates conflict")).toBeTruthy();
    expect(screen.getByText("Legs — main #1 name")).toBeTruthy();
    expect(screen.getByText(/1 conflict needs your decision/)).toBeTruthy();
  });
});
