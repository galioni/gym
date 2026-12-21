import React, { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { deriveSyncStatus } from "../../../../application/sync/syncStatus";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { SyncStatusIndicator } from "../SyncStatusIndicator/SyncStatusIndicator";
import { Card } from "../../../../components/ui/Card";
import { Button } from "../../../../components/ui/Button";
import {
  ConflictResolution,
  SyncConflict,
  SyncEntity,
  SyncNowResult,
  SyncRestorePoint,
} from "../../../../application/sync/syncTypes";
import { useFeedback } from "../../../feedback/hooks/useFeedback";
import { useAuthSession } from "../../../auth/hooks/useAuthSession";
import { canSyncNow, formatNextSync, isAllowanceLimited, SyncAllowanceStatus } from "../../../../application/sync/syncAllowance";
import type { TranslateParams, TranslationKey } from "../../../../application/i18n/translate";
import { useLanguage, useT } from "../../../i18n/useI18n";
import { localizeMessage } from "../../../i18n/localizeMessage";
import { localizeSyncStatus } from "../../syncStatusText";

type T = (key: TranslationKey, params?: TranslateParams) => string;

function relativeTime(t: T, iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return t("sync.ago.justNow");
  if (m < 60) return t("sync.ago.minutes", { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return t("sync.ago.hours", { n: h });
  return t("sync.ago.days", { n: Math.floor(h / 24) });
}

function formatConflictPath(t: T, locale: string, entity: SyncEntity, path: string): string {
  const parts = path.split(".");
  if (entity === "workoutData") {
    const [dateKey, field, idx, sub] = parts;
    if (!dateKey) return path;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
    const dateStr = match
      ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toLocaleDateString(
          locale,
          { day: "numeric", month: "short" }
        )
      : dateKey;
    const simple: Record<string, TranslationKey> = {
      weight: "sync.path.weight",
      warmupNotes: "sync.path.warmupNotes",
      mainNotes: "sync.path.mainNotes",
      checkNotes: "sync.path.checkNotes",
      sessionType: "sync.path.sessionType",
    };
    if (!field) return dateStr;
    if (simple[field]) return `${dateStr} — ${t(simple[field])}`;
    if (field === "warmup" || field === "main") {
      const sec = field === "warmup" ? t("sync.path.warmup") : t("sync.path.main");
      const n = idx !== undefined ? ` #${Number(idx) + 1}` : "";
      const head = dateStr;
      if (sub === "done") return t("sync.path.rowChecked", { head, sec, n });
      if (sub === "text") return t("sync.path.rowName", { head, sec, n });
      if (sub === "target") return t("sync.path.rowTarget", { head, sec, n });
      return `${head} — ${sec}${n}`;
    }
    return `${dateStr} — ${field}`;
  }
  if (entity === "templates") {
    const [sessionKey, section, idx, sub] = parts;
    if (!sessionKey) return path;
    const session = sessionKey.split(/[-_]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    if (!section) return session;
    const sec = section === "warmup" ? t("sync.path.warmup") : section === "main" ? t("sync.path.main") : section;
    const n = idx !== undefined ? ` #${Number(idx) + 1}` : "";
    if (sub === "text") return t("sync.path.rowName", { head: session, sec, n });
    if (sub === "target") return t("sync.path.rowTarget", { head: session, sec, n });
    return `${session} — ${sec}${n}`;
  }
  if (entity === "plans") {
    return t("sync.path.plan", { name: path });
  }
  if (entity === "settings") {
    return path === "activePlanId" ? t("sync.path.activePlan") : t("sync.path.planDetails");
  }
  return path;
}

interface SyncSettingsPanelProps {
  lastSyncedAt: string | null;
  lastError: string | null;
  syncMessage: string;
  conflicts: SyncConflict[];
  restorePoints: SyncRestorePoint[];
  isSyncing: boolean;
  /** The Free plan's monthly sync, when the person is on it (null when there is no limit). */
  allowance?: SyncAllowanceStatus | null;
  onUpgrade?: () => void;
  onSyncNow: (
    resolution?: Partial<Record<SyncEntity, ConflictResolution>>
  ) => Promise<SyncNowResult>;
  onRollback: (id: string) => Promise<SyncNowResult>;
  onPruneRestorePoints: () => Promise<void>;
}

export const SyncSettingsPanel: React.FC<SyncSettingsPanelProps> = ({
  lastSyncedAt,
  lastError,
  syncMessage,
  conflicts,
  restorePoints,
  isSyncing,
  allowance = null,
  onUpgrade,
  onSyncNow,
  onRollback,
  onPruneRestorePoints,
}) => {
  const { showToast, confirm } = useFeedback();
  const t = useT();
  const { language } = useLanguage();
  const locale = language === "pt" ? "pt-BR" : "en-GB";
  // English keeps the browser's own format for date and time, as before.
  const dateTimeLocale = language === "pt" ? "pt-BR" : undefined;
  const { session } = useAuthSession();
  const isAuthenticated = Boolean(session);
  const [resolutions, setResolutions] = useState<Partial<Record<SyncEntity, ConflictResolution>>>({});

  const isOnline = useOnlineStatus();
  const limited = isAllowanceLimited(allowance);
  const syncAvailable = canSyncNow(allowance);
  const nextSync = allowance?.nextAvailableAt ?? null;
  const statusInput = {
    isSyncing,
    isOnline,
    conflictCount: conflicts.length,
    lastError,
    lastSyncedAt,
    allowance: limited ? { nextAvailableAt: nextSync } : null,
  };
  const englishStatus = deriveSyncStatus(statusInput);
  const status = localizeSyncStatus(t, locale, englishStatus, statusInput);
  // The red banner below carries the error text; the headline only summarises it.
  const headlineDetail = lastError && englishStatus.detail === lastError ? t("sync.problemHeadline") : status.detail;
  const hasConflicts = conflicts.length > 0;
  const showMessage = Boolean(syncMessage) && syncMessage !== lastError && !hasConflicts && syncMessage !== "Sync completed.";
  const canResolve = useMemo(
    () => conflicts.every((conflict) => Boolean(resolutions[conflict.entity])),
    [conflicts, resolutions]
  );

  const toastSyncResult = (result: SyncNowResult) => {
    if (result.status === "success") {
      showToast({ tone: "success", title: result.message ? localizeMessage(t, result.message) : t("sync.completed") });
      return;
    }
    if (result.status === "conflict") {
      showToast({
        tone: "info",
        title: t("sync.conflictRequired"),
        description: localizeMessage(t, result.message),
      });
      return;
    }
    if (result.status === "error" && result.reason === "allowance") {
      showToast({
        tone: "info",
        title: t("sync.allowanceUsed"),
        description: result.nextAvailableAt
          ? t("sync.allowanceNext", { date: formatNextSync(result.nextAvailableAt, locale) })
          : t("sync.allowanceSafe"),
        ...(onUpgrade ? { action: { label: t("settings.upgradePro"), onClick: onUpgrade } } : {}),
      });
      return;
    }
    if (result.status === "error") {
      showToast({ tone: "error", title: t("sync.failed"), description: localizeMessage(t, result.message) });
    }
  };

  const handleSyncNow = async () => {
    // Starting a sync opens the month's window, so say so before it happens. Inside an open window it is the same sync.
    if (limited && allowance?.windowEndsAt === null) {
      const nextOpens = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const go = await confirm({
        title: t("sync.confirmTitle"),
        description: t("sync.confirmBody", { date: formatNextSync(nextOpens, locale) }),
        confirmLabel: t("sync.syncNow"),
        cancelLabel: t("sync.notNow"),
      });
      if (!go) return;
    }
    try {
      const result = await onSyncNow(hasConflicts ? resolutions : undefined);
      toastSyncResult(result);
    } catch (error) {
      const description = error instanceof Error ? localizeMessage(t, error.message) : t("sync.unexpectedSync");
      showToast({ tone: "error", title: t("sync.failed"), description });
    }
  };

  const handleRollback = async (id: string) => {
    try {
      const result = await onRollback(id);
      if (result.status === "success") {
        showToast({ tone: "success", title: t("sync.rollbackComplete") });
        return;
      }
      showToast({ tone: "error", title: t("sync.rollbackFailed"), description: localizeMessage(t, result.message) });
    } catch (error) {
      const description = error instanceof Error ? localizeMessage(t, error.message) : t("sync.unexpectedRollback");
      showToast({ tone: "error", title: t("sync.rollbackFailed"), description });
    }
  };

  return (
    <Card
      className="motion-rise"
      title={t("sync.title")}
      headerAction={
        <Button
          variant="secondary"
          size="sm"
          className="w-full sm:w-auto min-h-11 gap-2 justify-center"
          onClick={() => void handleSyncNow()}
          disabled={isSyncing || !isAuthenticated || (hasConflicts && !canResolve) || (limited && !syncAvailable)}
        >
          <RefreshCw size={14} className={isSyncing ? "animate-spin" : ""} />
          {isSyncing ? t("sync.syncing") : t("sync.syncNow")}
        </Button>
      }
    >
      <div className="mb-4 flex items-start gap-3 rounded-xl border border-border bg-background/40 p-3">
        <SyncStatusIndicator status={status} onClick={() => undefined} className="-m-1 shrink-0 pointer-events-none" />
        <div className="min-w-0 space-y-0.5">
          <div className="text-sm font-semibold text-label">{limited ? t("sync.titleLimited") : t("sync.titleAuto")}</div>
          <div className="text-xs text-labelSecondary">{headlineDetail}</div>
          <div className="text-xs text-labelTertiary break-words">
            {isAuthenticated ? t("sync.signedIn", { email: session?.user.email ?? "Google" }) : t("sync.notSignedIn")}
            {lastSyncedAt ? ` · ${t("sync.lastSync", { date: new Date(lastSyncedAt).toLocaleString(dateTimeLocale) })}` : ""}
          </div>
        </div>
      </div>

      {limited && (
        <div className="mb-3 flex flex-col gap-2 rounded-xl border border-border bg-background/40 p-3 text-xs text-labelSecondary sm:flex-row sm:items-center sm:justify-between">
          <span>
            {syncAvailable
              ? t("sync.availableNow")
              : t("sync.usedUp", { date: formatNextSync(nextSync ?? new Date().toISOString(), locale) })}{" "}
            {t("sync.keeps7")}
          </span>
          {onUpgrade && (
            <Button variant="primary" size="sm" className="shrink-0" onClick={onUpgrade}>
              {t("settings.upgradePro")}
            </Button>
          )}
        </div>
      )}

      {/* The headline already says "synced" / "needs your decision" / the error; only show other messages
          (for example a rollback result) so nothing is said twice. */}
      {showMessage && (
        <div className="mb-3 rounded-xl border border-border bg-background/40 p-3 text-xs text-labelSecondary">
          {localizeMessage(t, syncMessage)}
        </div>
      )}
      {lastError && (
        <div className="mb-3 rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-dangerText">
          {localizeMessage(t, lastError)}
        </div>
      )}

      {hasConflicts && (
        <div className="space-y-3">
          {conflicts.map((conflict) => {
            const entityLabel =
              conflict.entity === "workoutData"
                ? t("sync.entity.workoutData")
                : conflict.entity === "templates"
                  ? t("sync.entity.templates")
                  : t("sync.entity.plans");
            const localNewer = conflict.localUpdatedAt >= conflict.cloudUpdatedAt;
            const chosen = resolutions[conflict.entity];
            return (
              <div key={conflict.entity} className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-label">{t("sync.conflictTitle", { entity: entityLabel })}</div>
                    <div className="text-xs text-labelSecondary mt-0.5">
                      {t("sync.deviceAge", { ago: relativeTime(t, conflict.localUpdatedAt) })}
                      {" · "}
                      {t("sync.cloudAge", { ago: relativeTime(t, conflict.cloudUpdatedAt) })}
                      {localNewer
                        ? <span className="text-primary"> · {t("sync.deviceNewer")}</span>
                        : <span className="text-labelSecondary"> · {t("sync.cloudNewer")}</span>}
                    </div>
                  </div>
                </div>

                {conflict.previewPaths.length > 0 && (
                  <div className="rounded-lg border border-border bg-background/40 px-2.5 py-2">
                    <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-labelTertiary mb-1.5">
                      {t("sync.whatDiffers")}
                    </div>
                    <ul className="space-y-0.5">
                      {conflict.previewPaths.map((path) => (
                        <li key={`${conflict.entity}-${path}`} className="text-xs text-labelSecondary">
                          {formatConflictPath(t, locale, conflict.entity, path)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap gap-2" role="group" aria-label={t("sync.chooseGroup", { entity: entityLabel })}>
                  <Button
                    size="sm"
                    aria-pressed={chosen === "keepLocal"}
                    variant={chosen === "keepLocal" ? "primary" : "secondary"}
                    onClick={() =>
                      setResolutions((current) => ({ ...current, [conflict.entity]: "keepLocal" }))
                    }
                  >
                    {t("sync.keepDevice")}
                  </Button>
                  <Button
                    size="sm"
                    aria-pressed={chosen === "keepCloud"}
                    variant={chosen === "keepCloud" ? "primary" : "secondary"}
                    onClick={() =>
                      setResolutions((current) => ({ ...current, [conflict.entity]: "keepCloud" }))
                    }
                  >
                    {t("sync.keepCloud")}
                  </Button>
                </div>

                {chosen && (
                  <p className="text-[11px] text-labelTertiary">
                    {chosen === "keepLocal"
                      ? t("sync.keepDeviceNote")
                      : t("sync.keepCloudNote")}
                  </p>
                )}
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              size="sm"
              variant="primary"
              className="gap-2"
              onClick={() => void handleSyncNow()}
              disabled={isSyncing || !canResolve}
            >
              <RefreshCw size={14} className={isSyncing ? "animate-spin" : ""} />
              {t("sync.apply")}
            </Button>
            {!canResolve && <p className="text-xs text-labelSecondary">{t("sync.chooseEach")}</p>}
          </div>
        </div>
      )}

      {restorePoints.length > 0 && (
        <div className="mt-4 rounded-xl border border-border p-3">
          <div className="flex items-center justify-between mb-2">
            <div>
              <div className="text-sm text-label font-semibold">{t("sync.snapshots")}</div>
              <div className="text-xs text-labelTertiary mt-0.5">{t("sync.snapshotsBody")}</div>
            </div>
            {restorePoints.length > 1 && (
              <Button
                size="sm"
                variant="ghost"
                className="text-xs text-labelSecondary hover:text-dangerText"
                onClick={() => void onPruneRestorePoints()}
              >
                {t("sync.keepNewest")}
              </Button>
            )}
          </div>
          <div className="space-y-2">
            {restorePoints.map((point) => (
              <div key={point.id} className="flex flex-col items-start gap-2 rounded-lg border border-border p-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs text-labelSecondary">
                  {new Date(point.createdAt).toLocaleString(dateTimeLocale)}
                </div>
                <Button size="sm" variant="ghost" onClick={() => void handleRollback(point.id)}>
                  {t("sync.rollback")}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
};
