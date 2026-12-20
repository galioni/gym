import React from "react";
import { Youtube } from "lucide-react";
import { DayData, Plan, SessionOption } from "../../../../types";
import { CreateSessionTypeResult } from "../../../../application/workout/sessionTypes/sessionTypeRules";
import { DashboardWorkoutGrid } from "./DashboardWorkoutGrid";
import { MobileSessionControls } from "./MobileSessionControls";
import { NoSessionsEmptyState } from "./NoSessionsEmptyState";
import { WeekPlanBar } from "./WeekPlanBar";
import { useT } from "../../../i18n/useI18n";

interface DashboardContentProps {
  currentDay: DayData;
  timerRunning?: { warmup: boolean; main: boolean };
  onTimerRunningChange?: (section: "warmup" | "main", isRunning: boolean) => void;
  onToggleItem: (section: "warmup" | "main", id: string, done: boolean) => void;
  onDeleteItem: (section: "warmup" | "main", id: string) => Promise<boolean>;
  onUpdateDay: (updates: Partial<DayData>) => void;
  onUpdateDayDebounced: (updates: Partial<DayData>) => void;
  onActiveTimerChange?: (info: { section: "warmup" | "main"; scrollTo: () => void } | null) => void;
  // mobile session controls
  currentDate: string;
  onDateChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  sessionOptions: SessionOption[];
  onSessionTypeChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  onJumpToday: () => void;
  sessionVideoUrl?: string;
  activePlan?: Plan | null;
  allData?: Record<string, DayData>;
  onSelectSessionType?: (sessionType: string) => void;
  hasSessions: boolean;
  onCreateFirstSession: (label: string) => Promise<CreateSessionTypeResult>;
  onGenerateWithAi: () => void;
}

export const DashboardContent: React.FC<DashboardContentProps> = ({
  currentDay,
  timerRunning,
  onTimerRunningChange,
  onToggleItem,
  onDeleteItem,
  onUpdateDay,
  onUpdateDayDebounced,
  onActiveTimerChange,
  currentDate,
  onDateChange,
  sessionOptions,
  onSessionTypeChange,
  onJumpToday,
  sessionVideoUrl,
  activePlan,
  allData,
  onSelectSessionType,
  hasSessions,
  onCreateFirstSession,
  onGenerateWithAi,
}) => {
  const t = useT();
  const activeOption = sessionOptions.find((o) => o.value === currentDay.sessionType);
  const sessionLabel = activeOption?.label ?? currentDay.sessionType;
  const sessionFocus = activeOption?.focus;
  const isAiSession = activeOption?.source === "ai";

  if (!hasSessions) {
    return (
      <main
        className="max-w-5xl mx-auto p-4 md:p-6 space-y-5 sm:space-y-6"
        style={{ paddingBottom: "calc(var(--sticky-footer-height, 0px) + 1rem)" }}
      >
        <NoSessionsEmptyState onCreate={onCreateFirstSession} onGenerateWithAi={onGenerateWithAi} />
      </main>
    );
  }

  return (
    <main
      className="max-w-5xl mx-auto p-4 md:p-6 space-y-5 sm:space-y-6"
      style={{ paddingBottom: "calc(var(--sticky-footer-height, 0px) + 1rem)" }}
    >
      <MobileSessionControls
        currentDate={currentDate}
        onDateChange={onDateChange}
        sessionType={currentDay.sessionType}
        sessionOptions={sessionOptions}
        onSessionTypeChange={onSessionTypeChange}
        onJumpToday={onJumpToday}
      />

      <div>
        <div className="flex items-center gap-2">
          <h1 className="display-title text-2xl sm:text-3xl text-label leading-tight">
            {sessionLabel}
          </h1>
          {isAiSession && (
            <span className="text-[10px] font-semibold tracking-wider text-primary border border-primary/30 bg-primary/10 px-1.5 py-0.5 rounded self-center">
              {t("dash.ai")}
            </span>
          )}
          {sessionVideoUrl && (
            <a
              href={sessionVideoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 self-center px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/20 text-dangerText hover:bg-red-500/20 hover:text-dangerText transition-colors text-xs font-medium"
            >
              <Youtube size={13} />
              {t("dash.watch")}
            </a>
          )}
        </div>
        {sessionFocus && (
          <p className="text-sm text-labelSecondary mt-0.5">{sessionFocus}</p>
        )}
        {activePlan && allData && (
          <div className="mt-2">
            <WeekPlanBar
              plan={activePlan}
              allData={allData}
              sessionOptions={sessionOptions}
              currentDate={currentDate}
              currentSessionType={currentDay.sessionType}
              onSelectSession={onSelectSessionType}
            />
          </div>
        )}
      </div>

      <DashboardWorkoutGrid
        currentDay={currentDay}
        timerRunning={timerRunning}
        onTimerRunningChange={onTimerRunningChange}
        onToggleItem={onToggleItem}
        onDeleteItem={onDeleteItem}
        onUpdateDay={onUpdateDay}
        onUpdateDayDebounced={onUpdateDayDebounced}
        onActiveTimerChange={onActiveTimerChange}
      />
    </main>
  );
};
