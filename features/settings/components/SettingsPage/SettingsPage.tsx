import React from "react";
import { ArrowLeft, Sparkles, Trash2 } from "lucide-react";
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
import { useT } from "../../../i18n/useI18n";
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
import { WHEN_PRO_ENDS, freePlanSummary } from "../../../../application/plans/planCatalog";

interface SettingsPageProps {
  onBack: () => void;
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
  const { signOut, session } = useAuthSession();
  const { confirm, showToast } = useFeedback();
  const { subscription, isLoading: isSubscriptionLoading, fetchError: subscriptionFetchError, startCheckout, openBillingPortal } = useSubscription();

  const handleDeleteAllData = async () => {
    const confirmed = await confirm({
      title: "Delete account and all data?",
      description:
        "This permanently removes your account, all workout history, templates, and cloud sync data. You will be signed out. This cannot be undone.",
      confirmLabel: "Delete everything",
      cancelLabel: "Cancel",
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
          throw new Error(body.error ?? "Server deletion failed");
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        showToast({
          tone: "error",
          title: "Server data deletion failed",
          description: `Local data cleared. Server error: ${message}. Contact support if cloud data persists.`,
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
        className="inline-flex items-center gap-2 text-sm text-labelSecondary hover:text-label transition-colors"
      >
        <ArrowLeft size={16} />
        Back
      </button>

      <Card title="Appearance">
        <ThemeSelector />
      </Card>

      <Card title={t("settings.language")}>
        <LanguageSelector />
      </Card>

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
      <Card title="Plans">
        <div className="text-xs text-labelTertiary mb-3">
          Group sessions into named plans. Activate a plan to filter the session dropdown in the header.
          Sessions are shared — the same session can belong to multiple plans.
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

      {/* Subscription */}
      <Card title="Subscription">
        {isSubscriptionLoading ? (
          <div className="text-sm text-labelSecondary">Loading...</div>
        ) : subscriptionFetchError ? (
          <div className="text-sm text-labelSecondary">Could not load subscription status. Please refresh and try again.</div>
        ) : subscription.plan === "pro" ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-label">Pro</div>
                {subscription.currentPeriodEnd && (
                  <div className="text-xs text-labelSecondary mt-0.5">
                    Renews {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
                  </div>
                )}
              </div>
              {subscription.source === "apple" || subscription.source === "google" ? (
                <div className="text-xs text-labelSecondary text-right max-w-[11rem]">
                  Billed through {subscription.source === "apple" ? "the App Store" : "Google Play"}. Manage it in your {subscription.source === "apple" ? "Apple ID" : "Play Store"} subscription settings.
                </div>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => void openBillingPortal().catch(() => showToast({ tone: "error", title: "Could not open billing portal. Try again." }))}>
                  Manage subscription
                </Button>
              )}
            </div>
            <p className="text-xs text-labelTertiary">{WHEN_PRO_ENDS}</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-sm text-labelSecondary">
              You're on the <span className="font-semibold text-label">free plan</span>. {freePlanSummary()}
            </div>
            <Button variant="primary" size="sm" className="gap-2" onClick={() => void startCheckout().catch(() => showToast({ tone: "error", title: "Could not start checkout. Try again." }))}>
              Upgrade to Pro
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
      <Card title="AI Plan">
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
              `${planParams.daysPerWeek} days/week`,
              planParams.equipment.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()),
              `${planParams.duration} min`,
              ...(planParams.bodyFocus.length > 0
                ? [planParams.bodyFocus.map((f) => f.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())).join(", ")]
                : []),
            ].join(" · ")}
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm text-labelSecondary">Regenerate your AI workout plan</div>
            <div className="text-xs text-labelTertiary mt-0.5">Answer a few questions and Claude will build a personalised set of session templates from scratch. This replaces your existing templates.</div>
          </div>
          <Button variant="secondary" size="sm" className="gap-2 shrink-0" onClick={onRegeneratePlan}>
            <Sparkles size={14} />
            Regenerate
          </Button>
        </div>
      </Card>

      {/* Data */}
      <Card title="Data">
        <div className="space-y-3">
          <div>
            <Button
              variant="danger"
              size="sm"
              className="w-full gap-2 justify-center"
              onClick={() => void handleDeleteAllData()}
            >
              <Trash2 size={14} />
              Delete account and all data
            </Button>
            <p className="mt-2 text-xs text-labelTertiary text-center">
              Permanently deletes your account, all workout history, templates, and cloud data. Cannot be undone.
            </p>
          </div>
        </div>
      </Card>

      <p className="text-center text-xs text-labelTertiary">
        <a href="/terms" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">Terms of Use</a>
        {" · "}
        <a href="/privacy" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">Privacy Policy</a>
      </p>

    </main>
  );
};
