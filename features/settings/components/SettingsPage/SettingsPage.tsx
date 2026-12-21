import React, { useEffect, useRef } from "react";
import { ArrowLeft, LogOut, Sparkles, Trash2 } from "lucide-react";
import { TemplateEditor } from "../../../templates/components/TemplateEditor/TemplateEditor";
import { SyncSettingsPanel } from "../../../sync/components/SyncSettingsPanel/SyncSettingsPanel";
import { PlansEditor } from "../../../plans/components/PlansEditor/PlansEditor";
import { Card } from "../../../../components/ui/Card";
import { Button } from "../../../../components/ui/Button";
import { GeneratedPlanMeta, Plan, PlanParams, SessionOption, SessionType, TemplateData, TemplateSectionKey, Templates } from "../../../../types";
import { SyncConflict, SyncNowResult, SyncRestorePoint } from "../../../../application/sync/syncTypes";
import { SyncAllowanceStatus } from "../../../../application/sync/syncAllowance";
import { TemplateValidationError } from "../../../../application/workout/templates/templateRules";
import {
  CreateSessionTypeResult,
  DeleteSessionTypeResult,
  RenameSessionTypeResult,
} from "../../../../application/workout/sessionTypes/sessionTypeRules";
import { ExerciseLibraryEntry } from "../../../../application/workout/exerciseLibrary";
import { AiProviderSelector } from "../AiProviderSelector";
import { ThemeSelector } from "../ThemeSelector";
import { LanguageSelector } from "../LanguageSelector";
import { RestTimeSelector } from "../RestTimeSelector";
import { useLanguage, useT } from "../../../i18n/useI18n";
import { useAuthSession } from "../../../auth/hooks/useAuthSession";
import { useFeedback } from "../../../feedback/hooks/useFeedback";
import { useSubscription } from "../../../billing/hooks/useSubscription";
import {
  STORAGE_KEY,
  SYNC_RESTORE_POINTS_STORAGE_KEY,
  SYNC_SETTINGS_STORAGE_KEY,
  TEMPLATE_STORAGE_KEY,
  PLANS_STORAGE_KEY,
  ACTIVE_PLAN_STORAGE_KEY,
} from "../../../../constants";
import { billingCopy } from "../../planCopy";

interface SettingsPageProps {
  onBack: () => void;
  /** Scroll to the Plans section when the page opens (used by Today's "Set up a plan"); called once it has. */
  focusPlans?: boolean;
  onFocusPlansHandled?: () => void;
  templates: Templates;
  sessionOptions: SessionOption[];
  templateSaveError: string | null;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  syncMessage: string;
  conflicts: SyncConflict[];
  restorePoints: SyncRestorePoint[];
  isSyncing: boolean;
  /** The Free plan's monthly sync, when the person is on it. */
  syncAllowance: SyncAllowanceStatus | null;
  onUpgrade?: () => void;
  onSaveSectionTemplate: (
    session: SessionType,
    section: TemplateSectionKey,
    rows: TemplateData[TemplateSectionKey]
  ) => TemplateValidationError[];
  onSaveTemplateVideoUrl: (session: SessionType, videoUrl: string | undefined) => void;
  onUndoSectionTemplate: (session: SessionType, section: TemplateSectionKey) => void;
  onResetSectionTemplate: (session: SessionType, section: TemplateSectionKey) => void;
  onCreateSessionType: (label: string) => Promise<CreateSessionTypeResult>;
  onDeleteSessionType: (sessionType: SessionType) => Promise<DeleteSessionTypeResult>;
  onRenameSessionType: (oldType: SessionType, newLabel: string) => Promise<RenameSessionTypeResult>;
  onSyncNow: (
    resolution?: Partial<Record<string, "keepLocal" | "keepCloud">>
  ) => Promise<SyncNowResult>;
  onRollback: (id: string) => Promise<SyncNowResult>;
  onPruneRestorePoints: () => Promise<void>;
  planParams?: PlanParams;
  planMeta?: GeneratedPlanMeta;
  onRegeneratePlan: () => void;
  plans: Plan[];
  activePlanId: string | null;
  onCreatePlan: (label: string, sessionIds: string[]) => Promise<Plan>;
  onUpdatePlan: (id: string, updates: Partial<Pick<Plan, "label" | "sessionIds">>) => Promise<void>;
  onDeletePlan: (id: string) => Promise<void>;
  onSetActivePlan: (id: string | null) => Promise<void>;
  exerciseLibrary: ExerciseLibraryEntry[];
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  onBack,
  focusPlans = false,
  onFocusPlansHandled,
  templates,
  sessionOptions,
  templateSaveError,
  lastSyncedAt,
  lastSyncError,
  syncMessage,
  conflicts,
  restorePoints,
  isSyncing,
  syncAllowance,
  onUpgrade,
  onSaveSectionTemplate,
  onSaveTemplateVideoUrl,
  onUndoSectionTemplate,
  onResetSectionTemplate,
  onCreateSessionType,
  onDeleteSessionType,
  onRenameSessionType,
  onSyncNow,
  onRollback,
  onPruneRestorePoints,
  planParams,
  planMeta,
  onRegeneratePlan,
  plans,
  activePlanId,
  onCreatePlan,
  onUpdatePlan,
  onDeletePlan,
  onSetActivePlan,
  exerciseLibrary,
}) => {
  const t = useT();
  const plansRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusPlans) return;
    plansRef.current?.scrollIntoView?.({ block: "start" });
    onFocusPlansHandled?.();
  }, [focusPlans, onFocusPlansHandled]);
  const { language } = useLanguage();
  const { signOut, session, isWorking: isSigningOut } = useAuthSession();
  const { confirm, showToast } = useFeedback();
  const { subscription, isLoading: isSubscriptionLoading, fetchError: subscriptionFetchError, startCheckout, openBillingPortal } = useSubscription();

  const handleDeleteAllData = async () => {
    const confirmed = await confirm({
      title: t("settings.confirm.title"),
      description: t("settings.confirm.body"),
      confirmLabel: t("settings.confirm.confirm"),
      cancelLabel: t("common.cancel"),
      tone: "danger",
    });
    if (!confirmed) return;

    // Clear local storage first so data is gone even if the API call fails.
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(TEMPLATE_STORAGE_KEY);
    localStorage.removeItem(SYNC_SETTINGS_STORAGE_KEY);
    localStorage.removeItem(SYNC_RESTORE_POINTS_STORAGE_KEY);
    localStorage.removeItem(PLANS_STORAGE_KEY);
    localStorage.removeItem(ACTIVE_PLAN_STORAGE_KEY);

    // Delete server-side data and the auth account.
    // Sign out locally regardless of whether the API call succeeds.
    if (session?.accessToken) {
      try {
        const response = await fetch("/api/delete-account", {
          method: "DELETE",
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({})) as { error?: string };
          throw new Error(body.error ?? t("settings.serverDeletionFailed"));
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : t("settings.unknownError");
        showToast({
          tone: "error",
          title: t("settings.deleteFailed"),
          description: t("settings.deleteFailedBody", { message }),
        });
      }
    }

    await signOut();
  };

  return (
    <main className="max-w-4xl mx-auto p-4 md:p-6 space-y-5 sm:space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="hidden md:inline-flex items-center gap-2 text-sm text-labelSecondary hover:text-label transition-colors"
      >
        <ArrowLeft size={16} />
        {t("settings.back")}
      </button>

      <Card title={t("settings.appearance")}>
        <ThemeSelector />
      </Card>

      <Card title={t("settings.language")}>
        <LanguageSelector />
      </Card>

      <Card title={t("settings.restTime")}>
        <RestTimeSelector />
      </Card>

      {/* The mobile header no longer carries a menu, so signing out lives here. */}
      <Button variant="secondary" className="w-full gap-2 md:hidden" onClick={() => void signOut()} disabled={isSigningOut}>
        <LogOut size={16} aria-hidden="true" />
        {t("header.signOut")}
      </Button>

      <TemplateEditor
        templates={templates}
        sessionOptions={sessionOptions}
        saveError={templateSaveError}
        onSaveSection={onSaveSectionTemplate}
        onSaveVideoUrl={onSaveTemplateVideoUrl}
        onUndoSection={onUndoSectionTemplate}
        onResetSection={onResetSectionTemplate}
        onCreateSessionType={onCreateSessionType}
        onDeleteSessionType={onDeleteSessionType}
        onRenameSessionType={onRenameSessionType}
        exerciseLibrary={exerciseLibrary}
      />

      {/* Plans */}
      <div ref={plansRef} className="scroll-mt-4">
      <Card title={t("settings.plans")}>
        <div className="text-xs text-labelTertiary mb-3">
          {t("settings.plansHelp")}
        </div>
        <PlansEditor
          plans={plans}
          activePlanId={activePlanId}
          sessionOptions={sessionOptions}
          onCreatePlan={onCreatePlan}
          onUpdatePlan={onUpdatePlan}
          onDeletePlan={onDeletePlan}
          onSetActivePlan={onSetActivePlan}
        />
      </Card>
      </div>

      {/* Subscription */}
      <Card title={t("settings.subscription")}>
        {isSubscriptionLoading ? (
          <div className="text-sm text-labelSecondary">{t("settings.loading")}</div>
        ) : subscriptionFetchError ? (
          <div className="text-sm text-labelSecondary">{t("settings.subscriptionError")}</div>
        ) : subscription.plan === "pro" ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-label">{t("settings.pro")}</div>
                {subscription.currentPeriodEnd && (
                  <div className="text-xs text-labelSecondary mt-0.5">
                    {t("settings.renews", { date: new Date(subscription.currentPeriodEnd).toLocaleDateString(language === "pt" ? "pt-BR" : undefined) })}
                  </div>
                )}
              </div>
              {subscription.source === "apple" || subscription.source === "google" ? (
                <div className="text-xs text-labelSecondary text-right max-w-[11rem]">
                  {subscription.source === "apple" ? t("settings.billedApple") : t("settings.billedGoogle")}
                </div>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => void openBillingPortal().catch(() => showToast({ tone: "error", title: t("settings.billingPortalError") }))}>
                  {t("settings.manageSubscription")}
                </Button>
              )}
            </div>
            <p className="text-xs text-labelTertiary">{billingCopy(t).whenProEnds}</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-sm text-labelSecondary">
              {t("settings.freePlanBefore")}<span className="font-semibold text-label">{t("settings.freePlanName")}</span>. {billingCopy(t).freeSummary}
            </div>
            <Button variant="primary" size="sm" className="gap-2" onClick={() => void startCheckout().catch(() => showToast({ tone: "error", title: t("settings.checkoutError") }))}>
              {t("settings.upgradePro")}
            </Button>
          </div>
        )}
      </Card>

      <SyncSettingsPanel
        lastSyncedAt={lastSyncedAt}
        lastError={lastSyncError}
        syncMessage={syncMessage}
        conflicts={conflicts}
        restorePoints={restorePoints}
        isSyncing={isSyncing}
        allowance={syncAllowance}
        onUpgrade={onUpgrade}
        onSyncNow={onSyncNow}
        onRollback={onRollback}
        onPruneRestorePoints={onPruneRestorePoints}
      />

      {/* AI Plan */}
      <Card title={t("settings.aiPlan")}>
        <AiProviderSelector />
        {planMeta && (
          <div className="space-y-2 mb-3">
            <div className="text-xs font-semibold text-labelSecondary">{planMeta.split}</div>
            <div className="text-xs text-labelSecondary leading-relaxed">{planMeta.progression}</div>
            {planMeta.notes && (
              <div className="text-xs text-labelTertiary italic">{planMeta.notes}</div>
            )}
          </div>
        )}
        {planParams && (
          <div className="text-xs text-labelTertiary mb-3">
            {[
              planParams.goal.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()),
              planParams.experience.replace(/^./, (c) => c.toUpperCase()),
              t("settings.daysPerWeek", { n: planParams.daysPerWeek }),
              planParams.equipment.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()),
              t("settings.minutes", { n: planParams.duration }),
              ...(planParams.bodyFocus.length > 0
                ? [planParams.bodyFocus.map((f) => f.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())).join(", ")]
                : []),
            ].join(" · ")}
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm text-labelSecondary">{t("settings.regenerateTitle")}</div>
            <div className="text-xs text-labelTertiary mt-0.5">{t("settings.regenerateBody")}</div>
          </div>
          <Button variant="secondary" size="sm" className="gap-2 shrink-0" onClick={onRegeneratePlan}>
            <Sparkles size={14} />
            {t("settings.regenerate")}
          </Button>
        </div>
      </Card>

      {/* Data */}
      <Card title={t("settings.data")}>
        <div className="space-y-3">
          <div>
            <Button
              variant="danger"
              size="sm"
              className="w-full gap-2 justify-center"
              onClick={() => void handleDeleteAllData()}
            >
              <Trash2 size={14} />
              {t("settings.deleteAll")}
            </Button>
            <p className="mt-2 text-xs text-labelTertiary text-center">
              {t("settings.deleteAllHint")}
            </p>
          </div>
        </div>
      </Card>

      <p className="text-center text-xs text-labelTertiary">
        <a href="/terms" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">{t("settings.terms")}</a>
        {" · "}
        <a href="/privacy" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">{t("settings.privacy")}</a>
      </p>

    </main>
  );
};
