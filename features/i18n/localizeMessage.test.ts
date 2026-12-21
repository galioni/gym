import { describe, expect, it } from "vitest";
import { translate } from "../../application/i18n/translate";
import type { Language } from "../../application/i18n/language";
import { describeHistoryWindow, describeLimit } from "../../application/sync/syncErrors";
import {
  createSessionType,
  deleteSessionType,
  renameSessionType,
} from "../../application/workout/sessionTypes/sessionTypeRules";
import { validateTemplateRows } from "../../application/workout/templates/templateRules";
import { localizeMessage } from "./localizeMessage";

const tFor = (language: Language) => (key: Parameters<typeof translate>[1], params?: Parameters<typeof translate>[2]) =>
  translate(language, key, params);

const en = (message: string) => localizeMessage(tFor("en"), message);
const pt = (message: string) => localizeMessage(tFor("pt"), message);

describe("localizeMessage", () => {
  it("returns the exact English text for every message the rules produce", () => {
    const templates = { legs: { warmup: [], main: [] } };
    const messages = [
      createSessionType(templates, "!!!").message,
      createSessionType(templates, "Unassigned").message,
      createSessionType(templates, "Legs").message,
      createSessionType(templates, "Push day").message,
      deleteSessionType(templates, "ghost").message,
      deleteSessionType(templates, "legs").message,
      renameSessionType(templates, "legs", "Legs").message,
      renameSessionType(templates, "legs", "Push").message,
      renameSessionType(templates, "legs", "  ").message,
      ...validateTemplateRows([{ text: "" }, { text: "x".repeat(200), target: "y".repeat(200) }]).map((e) => e.message),
      describeLimit("workout_days"),
      describeLimit("templates"),
      describeLimit("plans"),
      describeLimit("other"),
      describeHistoryWindow(),
      "Failed to save template changes.",
      "Sync completed.",
      "Restore point not found.",
      "Rollback completed from restore point.",
    ];
    for (const message of messages) expect(en(message)).toBe(message);
  });

  it("translates the same messages to Portuguese, keeping the dynamic parts", () => {
    const templates = { legs: { warmup: [], main: [] } };
    expect(pt(createSessionType(templates, "Legs").message)).toBe('O tipo de sessão "Legs" já existe.');
    expect(pt(createSessionType(templates, "Push day").message)).toBe('Tipo de sessão "Push Day" adicionado.');
    expect(pt(renameSessionType(templates, "legs", "Pull").message)).toBe('Tipo de sessão renomeado para "Pull".');
    expect(pt(validateTemplateRows([{ text: "" }])[0].message)).toBe("O nome do exercício é obrigatório.");
    expect(pt(describeLimit("plans"))).toContain("planos");
    expect(pt("Failed to save template changes.")).toBe("Não foi possível salvar as alterações do modelo.");
  });

  it("leaves a message it does not know (for example a server error) untouched", () => {
    expect(pt("duplicate key value violates unique constraint")).toBe("duplicate key value violates unique constraint");
  });
});
