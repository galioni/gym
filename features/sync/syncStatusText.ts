import type { TranslateParams, TranslationKey } from "../../application/i18n/translate";
import type { SyncStatus, SyncStatusInput } from "../../application/sync/syncStatus";
import { formatNextSync } from "../../application/sync/syncAllowance";
import { localizeMessage } from "../i18n/localizeMessage";

type T = (key: TranslationKey, params?: TranslateParams) => string;

function ago(t: T, iso: string, now: number): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return t("sync.status.ago.justNow");
  if (minutes < 60) return t("sync.status.ago.minutes", { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("sync.status.ago.hours", { n: hours });
  return t("sync.status.ago.days", { n: Math.floor(hours / 24) });
}

/**
 * deriveSyncStatus keeps its English wording (the Flutter app shares it through the contract tests); this gives the same
 * status in the reader's language. localizeSyncStatus.test.ts checks that the English output equals deriveSyncStatus.
 */
export function localizeSyncStatus(t: T, locale: string, status: SyncStatus, input: SyncStatusInput): SyncStatus {
  const now = input.now ?? Date.now();
  const freePlan = input.allowance
    ? input.allowance.nextAvailableAt
      ? ` ${t("sync.status.freeNext", { date: formatNextSync(input.allowance.nextAvailableAt, locale) })}`
      : ` ${t("sync.status.freeNow")}`
    : "";
  switch (status.kind) {
    case "attention":
      if (input.conflictCount > 0) {
        return {
          kind: status.kind,
          label: t("sync.status.attention"),
          detail: t(input.conflictCount === 1 ? "sync.status.conflictOne" : "sync.status.conflictMany", { n: input.conflictCount }),
        };
      }
      return { kind: status.kind, label: t("sync.status.problem"), detail: localizeMessage(t, status.detail) };
    case "offline":
      return { kind: status.kind, label: t("sync.status.offline"), detail: t("sync.status.offlineDetail") };
    case "syncing":
      return { kind: status.kind, label: t("sync.status.syncing"), detail: t("sync.status.syncingDetail") };
    case "synced":
      return {
        kind: status.kind,
        label: t("sync.status.synced"),
        detail: `${t("sync.status.syncedDetail", { ago: ago(t, input.lastSyncedAt ?? "", now) })}${freePlan}`,
      };
    default:
      return {
        kind: status.kind,
        label: t("sync.status.idle"),
        detail: input.allowance ? `${t("sync.status.idleFree")}${freePlan}` : t("sync.status.idleAuto"),
      };
  }
}
