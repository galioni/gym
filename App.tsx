import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Header } from "./components/Header";
import { StickyFooter } from "./components/StickyFooter";
import { AppPage, TabBar } from "./components/TabBar";
import { X } from "lucide-react";
import { scheduledSessionFor } from "./application/plans/weekRules";
import { useLanguage, useT } from "./features/i18n/useI18n";
import { useWorkoutOverlay } from "./features/app-shell/useWorkoutOverlay";
import { shouldShowStickyFooter } from "./features/app-shell/shellRules";
import { TodayScreen } from "./features/today/TodayScreen";
import { applyGeneratedPlan, planFromGenerated } from "./application/plans/generatedPlan";
import { GuidedWorkout } from "./features/workout/guided/GuidedWorkout";
import { PlanScreen } from "./features/plan/PlanScreen";
import { buildTodayModel } from "./features/today/todayModel";
import { useMediaQuery } from "./features/app-shell/useMediaQuery";
import { useWorkoutTracker } from "./features/workout/state/useWorkoutTracker";
import { QASmokePanel } from "./features/qa/components/QASmokePanel/QASmokePanel";
import { useTemplates } from "./features/templates/state/useTemplates";
import { GeneratedPlanMeta, PlanParams, SessionType } from "./types";
import { toLocalDateKey, getProgress } from "./utils";
import { createWorkoutServices } from "./infrastructure/workout/factory/createWorkoutServices";
import { useSyncSettings } from "./features/sync/state/useSyncSettings";
import { useAutoSync, useCrossTabReload } from "./features/sync/state/useAutoSync";
import { useSyncAllowance } from "./features/sync/state/useSyncAllowance";
import { isAllowanceLimited } from "./application/sync/syncAllowance";
import { switchSyncOwner } from "./infrastructure/sync/syncOwner";
import { useSyncOwnerPrompt } from "./features/sync/state/useSyncOwnerPrompt";
import { useOnlineStatus } from "./features/sync/hooks/useOnlineStatus";
import { deriveSyncStatus } from "./application/sync/syncStatus";
import { localizeSyncStatus } from "./features/sync/syncStatusText";
import { useWorkoutKeyboardShortcuts } from "./features/app-shell/hooks/useWorkoutKeyboardShortcuts";
import { useModalFocus } from "./features/app-shell/hooks/useModalFocus";
import { useCreateFirstSession } from "./features/app-shell/hooks/useCreateFirstSession";
import { isPlanWizardProtected, shouldMarkOnboardedOnReload } from "./features/app-shell/planWizardGuard";
import { DashboardContent } from "./features/app-shell/components/DashboardContent/DashboardContent";
import { OfflineBanner } from "./components/OfflineBanner";
import { UpdateBanner } from "./components/UpdateBanner";
import { usePwaUpdate } from "./features/app-shell/pwa/usePwaUpdate";
import { registerServiceWorker } from "./features/app-shell/pwa/registerServiceWorker";
import { useFeedback } from "./features/feedback/hooks/useFeedback";
import { getSessionLabel, getSessionOptions } from "./application/workout/sessionTypes/sessionTypeRules";
import { usePlans } from "./features/plans/state/usePlans";
import { ONBOARDING_STORAGE_KEY, PLAN_META_STORAGE_KEY, PLAN_PARAMS_STORAGE_KEY, STORAGE_KEY, TEMPLATE_STORAGE_KEY } from "./constants";
import { buildExerciseLibrary } from "./application/workout/exerciseLibrary";
import { useAuthSession } from "./features/auth/hooks/useAuthSession";
import { useSubscription } from "./features/billing/hooks/useSubscription";

const SettingsPage = React.lazy(() =>
  import("./features/settings/components/SettingsPage/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);
const HistoryPage = React.lazy(() =>
  import("./features/history/components/HistoryPage/HistoryPage").then((m) => ({ default: m.HistoryPage }))
);
const ProgressScreen = React.lazy(() =>
  import("./features/progress/ProgressScreen").then((m) => ({ default: m.ProgressScreen }))
);
const OnboardingWizard = React.lazy(() =>
  import("./features/onboarding/components/OnboardingWizard/OnboardingWizard").then((m) => ({ default: m.OnboardingWizard }))
);

/** Parses a JSON object stored under `key`, or null when missing or corrupt. */
function readStoredObject<T>(key: string): T | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as T) : null;
  } catch {
    return null;
  }
}

const noop = () => {};

function App() {
  const { session, signOut, isWorking: isSigningOut } = useAuthSession();
  const { subscription, isLoading: isLoadingSubscription, startCheckout } = useSubscription();
  const { confirm, showToast } = useFeedback();
  const { updateAvailable, applyUpdate } = usePwaUpdate(registerServiceWorker);
  // Bumped when storage changed underneath the in-memory state (a sync or another tab); hooks re-read it.
  const [dataRevision, setDataRevision] = useState(0);
  const services = useMemo(() => createWorkoutServices(), []);
  const isQAMode = useMemo(() => {
    if (typeof window === "undefined") {
      return false;
    }
    return new URLSearchParams(window.location.search).get("qa") === "1";
  }, []);
  const {
    templates,
    isLoaded: areTemplatesLoaded,
    lastError: templateSaveError,
    saveSectionTemplate,
    saveTemplateVideoUrl,
    undoSectionTemplate,
    resetSectionTemplate,
    replaceTemplates,
    addSessionType,
    removeSessionType,
    renameSessionType,
  } = useTemplates(services.templateService, dataRevision);

  const {
    currentDate,
    isLoaded,
    isSaving,
    currentDay,
    allData,
    usedSessionTypes,
    setCurrentDate,
    updateDay,
    updateDayDebounced,
    toggleItem,
    deleteItem,
    logSet,
    clearSet,
    skipItem,
    changeSessionType,
    deleteDay,
    clearCurrentDay,
    jumpToToday,
    duplicatePreviousDayNotesAndWeight,
  } = useWorkoutTracker(services.workoutDataService, templates, dataRevision);
  const {
    settings: syncSettings,
    isSyncing,
    conflicts,
    restorePoints,
    syncMessage,
    syncNow,
    rollbackToRestorePoint,
    pruneRestorePoints,
  } = useSyncSettings(services.syncService);

  const [focusPlans, setFocusPlans] = useState(false);
  const clearFocusPlans = useCallback(() => setFocusPlans(false), []);
  const [focusItemId, setFocusItemId] = useState<string | null>(null);
  const { plans, activePlanId, isLoaded: plansLoaded, createPlan, updatePlan, deletePlan, setActivePlan } = usePlans(services.planService, dataRevision);

  const exerciseLibrary = useMemo(() => buildExerciseLibrary(allData), [allData]);
  const allSessionOptions = useMemo(() => getSessionOptions(templates), [templates]);
  const hasSessions = allSessionOptions.length > 0;
  const activePlan = useMemo(
    () => plans.find((p) => p.id === activePlanId) ?? null,
    [plans, activePlanId]
  );
  // Auto-set session type from plan schedule when starting a fresh day (today only)
  useEffect(() => {
    if (!activePlan?.schedule || !isLoaded) return;
    if (allSessionOptions.length === 0) return; // nothing to schedule
    if (allData[currentDate] !== undefined) return; // day already has data — respect user's choice
    const today = toLocalDateKey(new Date());
    if (currentDate !== today) return; // only today: viewing another day must not write a record
    const scheduled = scheduledSessionFor(activePlan, currentDate);
    if (!scheduled) return;
    changeSessionType(scheduled);
  }, [currentDate, activePlan, allData, isLoaded, changeSessionType, allSessionOptions]);

  const sessionOptions = useMemo(() => {
    if (!activePlan || activePlan.sessionIds.length === 0) return allSessionOptions;
    return allSessionOptions.filter((o) => activePlan.sessionIds.includes(o.value));
  }, [allSessionOptions, activePlan]);

  const todayModel = useMemo(
    () => buildTodayModel({ currentDate, currentDay, plan: activePlan ?? undefined, templates, sessionOptions, allData }),
    [currentDate, currentDay, activePlan, templates, sessionOptions, allData]
  );
  const [stickyFooterHeight, setStickyFooterHeight] = useState(124);
  const [page, setPage] = useState<AppPage>("dashboard");
  // Mobile Progress tab: the overview, or the list of all days behind its "All days" button.
  const [showDays, setShowDays] = useState(false);
  // The day list opens at its top (Progress scrolls itself to the top when it returns).
  useEffect(() => {
    if (showDays) window.scrollTo(0, 0);
  }, [showDays]);
  const selectPage = useCallback((next: AppPage) => {
    setShowDays(false);
    setPage(next);
  }, []);
  const isMobile = useMediaQuery("(max-width: 767px)");
  const t = useT();
  const { language } = useLanguage();
  const overlay = useWorkoutOverlay();
  const inWorkout = isMobile && page === "dashboard" && overlay.open;
  const [activeTimer, setActiveTimer] = useState<{ section: "warmup" | "main"; scrollTo: () => void } | null>(null);
  const [timerRunning, setTimerRunning] = useState({ warmup: false, main: false });
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);

  // Reset timer running state when the date changes (timers don't carry across days)
  const [prevDate, setPrevDate] = useState(currentDate);
  if (prevDate !== currentDate) {
    setPrevDate(currentDate);
    setTimerRunning({ warmup: false, main: false });
  }

  const handleTimerRunningChange = useCallback((section: "warmup" | "main", isRunning: boolean) => {
    setTimerRunning((prev) => ({ ...prev, [section]: isRunning }));
  }, []);
  const [hasOnboarded, setHasOnboarded] = useState(
    () => localStorage.getItem(ONBOARDING_STORAGE_KEY) === "true"
  );
  const [savedPlanParams, setSavedPlanParams] = useState<PlanParams | null>(() => {
    try {
      const raw = localStorage.getItem(PLAN_PARAMS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as PlanParams) : null;
    } catch {
      return null;
    }
  });
  const [savedPlanMeta, setSavedPlanMeta] = useState<GeneratedPlanMeta | null>(() => {
    try {
      const raw = localStorage.getItem(PLAN_META_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as GeneratedPlanMeta) : null;
    } catch {
      return null;
    }
  });

  // ---- Automatic sync and stale-state protection --------------------------------
  const userId = session?.user.id ?? null;
  // The wizard is open for an account that is regenerating its plan ("Rebuild your plan"). It must not be
  // dismissed just because data arrived from the cloud.
  const isRebuildingPlanRef = useRef(false);
  // Same protection for a wizard the user opened with no saved plan params: "generate with AI" from the empty state,
  // or Regenerate in Settings for a plan that was built by hand.
  const isWizardOpenedByUserRef = useRef(false);
  useEffect(() => {
    isRebuildingPlanRef.current = isPlanWizardProtected({
      hasOnboarded,
      hasSavedPlanParams: savedPlanParams !== null,
      openedByUser: isWizardOpenedByUserRef.current,
    });
  });
  const reloadFromStorage = useCallback(() => {
    // Templates or workouts arriving from the cloud mean this account is already set up: skip onboarding.
    const hasStoredData = Boolean(localStorage.getItem(TEMPLATE_STORAGE_KEY) || localStorage.getItem(STORAGE_KEY));
    if (shouldMarkOnboardedOnReload({ isWizardProtected: isRebuildingPlanRef.current, hasStoredData })) {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
      setHasOnboarded(true);
    }
    // Plan details may have just arrived from the cloud too; keep the old object when nothing changed.
    const keepIfSame = <T,>(next: T | null) => (previous: T | null) =>
      JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
    setSavedPlanParams(keepIfSame(readStoredObject<PlanParams>(PLAN_PARAMS_STORAGE_KEY)));
    setSavedPlanMeta(keepIfSame(readStoredObject<GeneratedPlanMeta>(PLAN_META_STORAGE_KEY)));
    setDataRevision((revision) => revision + 1);
  }, []);
  const changeSignal = useMemo(
    () => ({ allData, templates, plans, activePlanId, savedPlanParams, savedPlanMeta }),
    [allData, templates, plans, activePlanId, savedPlanParams, savedPlanMeta]
  );
  const handleSyncConflicts = useCallback(() => {
    showToast({
      tone: "info",
      title: t("app.sync.title"),
      description: t("app.sync.body"),
      durationMs: 10000,
      action: { label: t("app.sync.review"), onClick: () => setPage("settings") },
    });
  }, [showToast, t]);
  const handleStorageLimit = useCallback(
    (message: string) => {
      const onFreePlan = !isLoadingSubscription && subscription.plan === "free";
      showToast({
        tone: "error",
        title: t("app.limit.title"),
        description: onFreePlan ? t("app.limit.proRaises", { message }) : message,
        durationMs: 15000,
        ...(onFreePlan ? { action: { label: t("settings.upgradePro"), onClick: () => void startCheckout().catch(() => undefined) } } : {}),
      });
    },
    [showToast, isLoadingSubscription, subscription.plan, startCheckout, t]
  );
  // Two places can notice the mismatch (at sign-in, and the automatic sync); only one question may be open.
  const ownerPromptOpenRef = useRef(false);
  const handleOwnerMismatch = useCallback(async () => {
    if (ownerPromptOpenRef.current) return;
    ownerPromptOpenRef.current = true;
    const switchAccount = await confirm({
      title: t("app.owner.title"),
      description: t("app.owner.body"),
      confirmLabel: t("app.owner.switch"),
      cancelLabel: t("app.owner.signOut"),
      tone: "danger",
    });
    ownerPromptOpenRef.current = false;
    if (switchAccount && userId) {
      switchSyncOwner(userId);
      window.location.reload();
    } else {
      await signOut();
    }
  }, [confirm, signOut, userId, t]);
  useSyncOwnerPrompt(userId, () => void handleOwnerMismatch());

  // The Free plan syncs once every 30 days, by hand. Read again after every sync so the screen shows the next date.
  const { status: allowanceStatus, loaded: allowanceLoaded } = useSyncAllowance(
    services.syncAllowance,
    userId,
    `${syncSettings.lastSyncedAt ?? ""}|${isSyncing}`
  );
  const allowanceLimited = isAllowanceLimited(allowanceStatus);

  const isOnline = useOnlineStatus();
  const syncStatus = useMemo(() => {
    const input = {
      isSyncing,
      isOnline,
      conflictCount: conflicts.length,
      lastError: syncSettings.lastError,
      lastSyncedAt: syncSettings.lastSyncedAt,
      allowance: allowanceLimited ? { nextAvailableAt: allowanceStatus?.nextAvailableAt ?? null } : null,
    };
    return localizeSyncStatus(t, language === "pt" ? "pt-BR" : "en-GB", deriveSyncStatus(input), input);
  }, [t, language, isSyncing, isOnline, conflicts.length, syncSettings.lastError, syncSettings.lastSyncedAt, allowanceLimited, allowanceStatus?.nextAvailableAt]);

  useCrossTabReload(reloadFromStorage);
  useAutoSync({
    // A Free account uploads by hand, once a month. Apart from that it gets one automatic sync on a device that has never
    // synced, and that one only DOWNLOADS (so a new device restores right away without spending the month). Everyone else
    // syncs automatically. Wait for the plan before deciding.
    ready: isLoaded && areTemplatesLoaded && allowanceLoaded && (!allowanceLimited || syncSettings.lastSyncedAt === null),
    userId,
    syncNow,
    downloadOnly: allowanceLimited,
    signal: services.syncSignal,
    changeSignal,
    onLocalDataChanged: reloadFromStorage,
    onConflicts: handleSyncConflicts,
    onStorageLimit: handleStorageLimit,
    onOwnerMismatch: handleOwnerMismatch,
  });

  const appShellStyle = useMemo(
    () =>
      ({
        "--sticky-footer-height": `${stickyFooterHeight}px`,
        // Room for the fixed bottom tab bar (mobile only) and the iPhone home indicator.
        paddingBottom: isMobile && !inWorkout ? "calc(env(safe-area-inset-bottom) + 4.5rem)" : undefined,
      }) as React.CSSProperties,
    [stickyFooterHeight, isMobile, inWorkout]
  );

  const handleClearDay = useCallback(async () => {
    const confirmed = await confirm({
      title: t("app.clear.title"),
      description: t("app.clear.body"),
      confirmLabel: t("app.clear.confirm"),
      cancelLabel: t("common.cancel"),
      tone: "danger",
    });
    if (!confirmed) {
      return;
    }
    clearCurrentDay();
    showToast({ tone: "success", title: t("app.clear.done") });
  }, [clearCurrentDay, confirm, showToast, t]);

  const handleDuplicatePreviousDayNotesAndWeight = useCallback(() => {
    const duplicated = duplicatePreviousDayNotesAndWeight();
    if (!duplicated) {
      showToast({
        tone: "info",
        title: t("app.dup.nothing"),
        description: t("app.dup.nothingBody"),
      });
      return;
    }
    showToast({ tone: "success", title: t("app.dup.done") });
  }, [duplicatePreviousDayNotesAndWeight, showToast, t]);

  const handleDeleteItem = useCallback(
    async (section: "warmup" | "main", id: string) => {
      const confirmed = await confirm({
        title: t("app.item.title"),
        description: t("app.item.body"),
        confirmLabel: t("common.delete"),
        cancelLabel: t("common.cancel"),
        tone: "danger",
      });
      if (!confirmed) {
        return false;
      }
      deleteItem(section, id);
      showToast({ tone: "info", title: t("app.item.removed") });
      return true;
    },
    [confirm, deleteItem, showToast, t]
  );

  // Warn before unload if a debounced save is still in flight
  React.useEffect(() => {
    if (!isSaving) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isSaving]);

  const handleDeleteSessionType = useCallback(
    async (sessionType: SessionType) => {
      const isInUse = usedSessionTypes.has(sessionType);
      const label = getSessionLabel(sessionType);
      const confirmed = await confirm({
        title: isInUse ? t("app.session.inUse", { label }) : t("app.session.delete", { label }),
        description: isInUse ? t("app.session.inUseBody") : t("app.session.deleteBody"),
        confirmLabel: t("common.delete"),
        cancelLabel: t("common.cancel"),
        tone: "danger",
      });
      if (!confirmed) {
        return { status: "error" as const, message: t("app.cancelled") };
      }
      return removeSessionType(sessionType);
    },
    [confirm, removeSessionType, usedSessionTypes, t]
  );

  const closeShortcutsModal = useCallback(() => setShowShortcutsModal(false), []);
  const shortcutsDialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocus(showShortcutsModal, shortcutsDialogRef, closeShortcutsModal);

  // With no sessions the day is only a placeholder: the "D" shortcut must not write notes/weight into it.
  useWorkoutKeyboardShortcuts({
    onJumpToday: jumpToToday,
    onDuplicatePreviousDayNotesAndWeight: hasSessions ? handleDuplicatePreviousDayNotesAndWeight : noop,
    onShowShortcuts: () => setShowShortcutsModal(true),
  });

  const handleRegeneratePlan = useCallback(async () => {
    const confirmed = await confirm({
      title: t("app.regen.title"),
      description: t("app.regen.body"),
      confirmLabel: t("common.continue"),
      cancelLabel: t("common.cancel"),
      tone: "danger",
    });
    if (!confirmed) return;
    // Protect the wizard now, before state settles (see handleGenerateWithAi).
    isWizardOpenedByUserRef.current = true;
    isRebuildingPlanRef.current = true;
    localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    setHasOnboarded(false);
    setPage("dashboard");
  }, [confirm, t]);

  const handleCreateFirstSession = useCreateFirstSession({ addSessionType, setCurrentDate });

  // No confirm: with zero sessions there is no plan to lose.
  const handleGenerateWithAi = useCallback(() => {
    // Mark the wizard as open before state settles, so a reload/sync cannot dismiss it mid-flow.
    // The render effect would only protect it after the next render, so protect it now too.
    isWizardOpenedByUserRef.current = true;
    isRebuildingPlanRef.current = true;
    localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    setHasOnboarded(false);
  }, []);

  if (!isLoaded || !areTemplatesLoaded) {
    return null;
  }

  if (!hasOnboarded) {
    return (
      <React.Suspense fallback={null}>
        <OnboardingWizard
          initialValues={savedPlanParams ?? undefined}
          onComplete={async (generatedTemplates, params, meta) => {
            await replaceTemplates(generatedTemplates);
            // The generated week becomes the active plan, so Today, Plan and Progress work for a new user straight away.
            const draft = planFromGenerated(generatedTemplates, meta, t("plans.aiDefaultLabel"));
            if (draft) await applyGeneratedPlan(draft, activePlanId, { createPlan, updatePlan, setActivePlan });
            localStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
            localStorage.setItem(PLAN_PARAMS_STORAGE_KEY, JSON.stringify(params));
            setSavedPlanParams(params);
            if (meta) {
              localStorage.setItem(PLAN_META_STORAGE_KEY, JSON.stringify(meta));
              setSavedPlanMeta(meta);
            }
            isWizardOpenedByUserRef.current = false;
            setHasOnboarded(true);
          }}
          onSkip={() => {
            localStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
            isWizardOpenedByUserRef.current = false;
            setHasOnboarded(true);
          }}
        />
      </React.Suspense>
    );
  }

  const dashboardContent = (
    <DashboardContent
      currentDay={currentDay}
      timerRunning={timerRunning}
      onTimerRunningChange={handleTimerRunningChange}
      onToggleItem={toggleItem}
      onDeleteItem={handleDeleteItem}
      onUpdateDay={updateDay}
      onUpdateDayDebounced={updateDayDebounced}
      onActiveTimerChange={setActiveTimer}
      currentDate={currentDate}
      sessionOptions={sessionOptions}
      sessionVideoUrl={templates[currentDay.sessionType]?.videoUrl}
      activePlan={activePlan}
      allData={allData}
      onSelectSessionType={changeSessionType}
      hasSessions={hasSessions}
      onCreateFirstSession={handleCreateFirstSession}
      onGenerateWithAi={handleGenerateWithAi}
    />
  );

  return (
    <div className="min-h-screen bg-background text-label" style={appShellStyle}>
      {!inWorkout && <Header
        currentDate={currentDate}
        onDateChange={(event) => setCurrentDate(event.target.value)}
        sessionType={currentDay.sessionType}
        sessionOptions={sessionOptions}
        onSessionTypeChange={(event) => changeSessionType(event.target.value as SessionType)}
        onJumpToday={jumpToToday}
        onNavigateHistory={() => setPage("history")}
        onNavigateSettings={() => setPage("settings")}
        userEmail={session?.user.email ?? undefined}
        onSignOut={signOut}
        isSigningOut={isSigningOut}
        onUpgrade={!isLoadingSubscription && subscription.plan === "free" ? () => void startCheckout() : undefined}
        syncStatus={syncStatus}
        hasSessions={hasSessions}
      />}
      <OfflineBanner />
      <UpdateBanner visible={updateAvailable} onUpdate={applyUpdate} />

      {page === "dashboard" && !isMobile && dashboardContent}

      {page === "dashboard" && isMobile && !overlay.open && (
        <TodayScreen
          model={todayModel}
          currentDate={currentDate}
          sessionType={currentDay.sessionType}
          sessionOptions={sessionOptions}
          progress={getProgress(currentDay)}
          hasSessions={hasSessions}
          hasPlan={activePlan !== null || !plansLoaded}
          onSetupPlan={() => {
            setFocusPlans(true);
            setPage("settings");
          }}
          onStart={(itemId) => {
            setFocusItemId(itemId ?? null);
            overlay.openWorkout();
          }}
          onDateChange={setCurrentDate}
          onSessionChange={changeSessionType}
          onJumpToday={jumpToToday}
          onSelectUpcoming={setCurrentDate}
          onCreateFirstSession={handleCreateFirstSession}
          onGenerateWithAi={handleGenerateWithAi}
        />
      )}

      {inWorkout && (
        <>
          <div className="sticky top-0 z-40 flex items-center gap-2 border-b border-border bg-background/95 px-3 pt-[env(safe-area-inset-top)] backdrop-blur">
            <button
              type="button"
              onClick={overlay.closeWorkout}
              aria-label={t("common.close")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-labelSecondary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <X size={22} aria-hidden="true" />
            </button>
            <p className="truncate text-base font-bold">{todayModel.label}</p>
          </div>
          {overlay.mode === "guided" ? (
            <GuidedWorkout
              key={currentDay.date}
              focusItemId={focusItemId}
              day={currentDay}
              allData={allData}
              onLogSet={(id, index, values) => logSet("main", id, index, values)}
              onClearSet={(id, index) => clearSet("main", id, index)}
              onToggleWarmup={(id, done) => toggleItem("warmup", id, done)}
              onUpdateTimer={(ms) => updateDay({ mainTimerMs: ms })}
              onSkip={(id) => skipItem("main", id)}
              onShowChecklist={() => overlay.setMode("checklist")}
              onFinish={overlay.closeWorkout}
            />
          ) : (
            dashboardContent
          )}
        </>
      )}

      {page === "plan" && (
        <PlanScreen
          plan={activePlan ?? undefined}
          currentDate={currentDate}
          sessionOptions={sessionOptions}
          allData={allData}
          onSelectDay={(date) => {
            setCurrentDate(date);
            setPage("dashboard");
          }}
          onManagePlans={() => setPage("settings")}
        />
      )}

      {page === "history" && isMobile && !showDays && (
        <React.Suspense fallback={null}>
          <ProgressScreen
            allData={allData}
            plan={activePlan ?? undefined}
            today={toLocalDateKey(new Date())}
            onShowDays={() => setShowDays(true)}
          />
        </React.Suspense>
      )}

      {page === "history" && (!isMobile || showDays) && (
        <React.Suspense fallback={null}>
          <HistoryPage
            hideWeightChart={isMobile}
            allData={allData}
            onSelectDay={(dateKey) => { setCurrentDate(dateKey); setPage("dashboard"); }}
            onDeleteDay={(dateKey) => {
              deleteDay(dateKey);
              showToast({ tone: "info", title: t("app.history.removed") });
            }}
            onBack={() => (isMobile ? setShowDays(false) : setPage("dashboard"))}
          />
        </React.Suspense>
      )}

      {page === "settings" && (
        <React.Suspense fallback={null}>
          <SettingsPage
            focusPlans={focusPlans}
            onFocusPlansHandled={clearFocusPlans}
            onBack={() => setPage("dashboard")}
            templates={templates}
            sessionOptions={sessionOptions}
            templateSaveError={templateSaveError}
            lastSyncedAt={syncSettings.lastSyncedAt}
            lastSyncError={syncSettings.lastError}
            syncMessage={syncMessage}
            conflicts={conflicts}
            restorePoints={restorePoints}
            isSyncing={isSyncing}
            onSaveSectionTemplate={saveSectionTemplate}
            onSaveTemplateVideoUrl={saveTemplateVideoUrl}
            onUndoSectionTemplate={undoSectionTemplate}
            onResetSectionTemplate={resetSectionTemplate}
            onCreateSessionType={addSessionType}
            onDeleteSessionType={handleDeleteSessionType}
            onRenameSessionType={renameSessionType}
            syncAllowance={allowanceStatus}
            onUpgrade={() => void startCheckout()}
            onSyncNow={syncNow}
            onRollback={rollbackToRestorePoint}
            onPruneRestorePoints={pruneRestorePoints}
            plans={plans}
            activePlanId={activePlanId}
            onCreatePlan={createPlan}
            onUpdatePlan={updatePlan}
            onDeletePlan={deletePlan}
            onSetActivePlan={setActivePlan}
            planParams={savedPlanParams ?? undefined}
            planMeta={savedPlanMeta ?? undefined}
            exerciseLibrary={exerciseLibrary}
            onRegeneratePlan={() => void handleRegeneratePlan()}
          />
        </React.Suspense>
      )}

      {shouldShowStickyFooter({ page, hasSessions, isMobile, inWorkout, mode: overlay.mode }) && (
        <StickyFooter
          day={currentDay}
          isSaving={isSaving}
          onClear={() => void handleClearDay()}
          onHeightChange={setStickyFooterHeight}
          activeTimer={activeTimer}
        />
      )}

      {isMobile && !inWorkout && <TabBar active={page} onSelect={selectPage} />}

      {isQAMode && <QASmokePanel />}

      {showShortcutsModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-scrim backdrop-blur-sm px-4"
          role="dialog"
          aria-modal="true"
          aria-label={t("shortcuts.label")}
          onClick={() => setShowShortcutsModal(false)}
        >
          <div
            ref={shortcutsDialogRef}
            tabIndex={-1}
            className="bg-surface rounded-2xl border border-borderStrong p-6 w-full max-w-sm shadow-pop outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-label">{t("shortcuts.title")}</h2>
              <button
                type="button"
                onClick={() => setShowShortcutsModal(false)}
                className="text-labelSecondary hover:text-label transition-colors text-xs"
                aria-label={t("common.close")}
              >
                ✕
              </button>
            </div>
            <div className="space-y-2">
              {([
                ["T", t("shortcuts.today")],
                ["D", t("shortcuts.copy")],
                ["?", t("shortcuts.help")],
              ] as [string, string][]).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between gap-4">
                  <span className="text-sm text-labelSecondary">{label}</span>
                  <kbd className="text-xs font-mono bg-fill/10 border border-borderStrong rounded px-2 py-0.5 text-labelSecondary shrink-0">{key}</kbd>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[11px] text-labelTertiary">{t("shortcuts.note")}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;