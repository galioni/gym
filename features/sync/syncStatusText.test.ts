import { describe, expect, it } from "vitest";
import { translate } from "../../application/i18n/translate";
import { deriveSyncStatus, SyncStatusInput } from "../../application/sync/syncStatus";
import { localizeSyncStatus } from "./syncStatusText";

const NOW = Date.parse("2026-11-10T12:00:00Z");
const base: SyncStatusInput = { isSyncing: false, isOnline: true, conflictCount: 0, lastError: null, lastSyncedAt: null, now: NOW };
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();

const scenarios: Record<string, SyncStatusInput> = {
  oneConflict: { ...base, conflictCount: 1 },
  twoConflicts: { ...base, conflictCount: 2 },
  offline: { ...base, isOnline: false },
  error: { ...base, lastError: "Failed to save template changes." },
  syncing: { ...base, isSyncing: true },
  justNow: { ...base, lastSyncedAt: minutesAgo(0) },
  minutes: { ...base, lastSyncedAt: minutesAgo(12) },
  hours: { ...base, lastSyncedAt: minutesAgo(180) },
  days: { ...base, lastSyncedAt: minutesAgo(3 * 24 * 60) },
  syncedFreeWaiting: { ...base, lastSyncedAt: minutesAgo(5), allowance: { nextAvailableAt: "2026-12-03T12:00:00Z" } },
  syncedFreeOpen: { ...base, lastSyncedAt: minutesAgo(5), allowance: { nextAvailableAt: null } },
  idleFree: { ...base, allowance: { nextAvailableAt: "2026-12-03T12:00:00Z" } },
  idlePro: base,
};

describe("localizeSyncStatus", () => {
  const tEn = (k: Parameters<typeof translate>[1], p?: Parameters<typeof translate>[2]) => translate("en", k, p);
  const tPt = (k: Parameters<typeof translate>[1], p?: Parameters<typeof translate>[2]) => translate("pt", k, p);

  for (const [name, input] of Object.entries(scenarios)) {
    it(`gives deriveSyncStatus's exact English for ${name}`, () => {
      const status = deriveSyncStatus(input);
      expect(localizeSyncStatus(tEn, "en-GB", status, input)).toEqual(status);
    });
  }

  it("speaks Portuguese, dates included", () => {
    const input = scenarios.syncedFreeWaiting;
    const result = localizeSyncStatus(tPt, "pt-BR", deriveSyncStatus(input), input);
    expect(result.label).toBe("Sincronizado");
    expect(result.detail).toBe(
      "Tudo atualizado. Última sincronização há 5 min. Plano gratuito: a próxima sincronização estará disponível em 3 de dez. de 2026."
    );
  });
});
