import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../../i18n/I18nProvider";
import { LANGUAGE_STORAGE_KEY } from "../../../../application/i18n/language";
import { createEmptyDay } from "../../../../utils";
import { DashboardContent } from "./DashboardContent";

describe("DashboardContent in Portuguese", () => {
  beforeEach(() => {
    const data = new Map<string, string>([[LANGUAGE_STORAGE_KEY, "pt"]]);
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("translates the empty-state heading", () => {
    render(
      <I18nProvider>
        <DashboardContent
          currentDay={createEmptyDay("2026-12-21", "push-a", {})}
          onToggleItem={vi.fn()}
          onDeleteItem={vi.fn()}
          onUpdateDay={vi.fn()}
          onUpdateDayDebounced={vi.fn()}
          currentDate="2026-12-21"
          onDateChange={vi.fn()}
          sessionOptions={[]}
          onSessionTypeChange={vi.fn()}
          onJumpToday={vi.fn()}
          hasSessions={false}
          onCreateFirstSession={vi.fn()}
          onGenerateWithAi={vi.fn()}
        />
      </I18nProvider>
    );
    expect(screen.getByText("Crie sua primeira sessão")).toBeTruthy();
    expect(screen.queryByText("Create your first session")).toBeNull();
  });
});
