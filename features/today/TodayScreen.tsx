import React from "react";
import { CalendarDays, Check, Play } from "lucide-react";
import type { SessionOption, SessionType } from "../../types";
import type { CreateSessionTypeResult } from "../../application/workout/sessionTypes/sessionTypeRules";
import { cn, fromLocalDateKey } from "../../utils";
import { useLanguage, useT } from "../i18n/useI18n";
import { NoSessionsEmptyState } from "../app-shell/components/DashboardContent/NoSessionsEmptyState";
import type { PlannedExercise, TodayModel } from "./todayModel";

interface ExerciseListProps {
  label: string;
  items: PlannedExercise[];
  showSets: boolean;
  onOpen: (itemId: string) => void;
}

const ExerciseList: React.FC<ExerciseListProps> = ({ label, items, showSets, onOpen }) => {
  const t = useT();
  return (
    <ul aria-label={label} className="flex flex-col gap-1.5">
      {items.map((item) => {
        const skipped = item.done && item.doneSets === 0;
        const detail = [
          item.target,
          showSets && !skipped ? t(item.plannedSets === 1 ? "today.setsProgressOne" : "today.setsProgress", { done: item.doneSets, total: item.plannedSets }) : null,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onOpen(item.id)}
              className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-surface px-4 py-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                  item.done ? "border-primary bg-primary text-onPrimary" : "border-labelTertiary"
                )}
              >
                {item.done && <Check size={14} strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-base font-semibold", item.done && "text-labelTertiary line-through")}>{item.text}</span>
                {detail && <span className="block truncate text-sm text-labelSecondary">{detail}</span>}
                {item.done && <span className="sr-only">{t("today.exerciseDone")}</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
};

interface TodayScreenProps {
  model: TodayModel;
  currentDate: string;
  sessionType: SessionType;
  sessionOptions: SessionOption[];
  /** 0-100: share of ticked items in the day's checklist. */
  progress: number;
  hasSessions: boolean;
  /** An active plan exists; without one Today offers to set it up. */
  hasPlan: boolean;
  onSetupPlan: () => void;
  /** Opens the workout; with an id it opens on that exercise, without one on the next exercise still to do. */
  onStart: (itemId?: string) => void;
  onDateChange: (date: string) => void;
  onSessionChange: (sessionType: SessionType) => void;
  onJumpToday: () => void;
  onSelectUpcoming: (date: string) => void;
  onCreateFirstSession: (label: string) => Promise<CreateSessionTypeResult>;
  onGenerateWithAi: () => void;
}

export const TodayScreen: React.FC<TodayScreenProps> = ({
  model,
  currentDate,
  sessionType,
  sessionOptions,
  progress,
  hasSessions,
  hasPlan,
  onSetupPlan,
  onStart,
  onDateChange,
  onSessionChange,
  onJumpToday,
  onSelectUpcoming,
  onCreateFirstSession,
  onGenerateWithAi,
}) => {
  const t = useT();
  const { language } = useLanguage();
  const locale = language === "pt" ? "pt-BR" : "en-GB";
  const todayKey = new Date().toLocaleDateString("en-CA");
  const isToday = currentDate === todayKey;
  const dateLabel = fromLocalDateKey(currentDate).toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "short",
  });

  if (!hasSessions) {
    return (
      <main className="mx-auto max-w-xl space-y-5 p-4">
        <NoSessionsEmptyState onCreate={onCreateFirstSession} onGenerateWithAi={onGenerateWithAi} />
      </main>
    );
  }

  const startLabel = model.isRestDay
    ? t("today.trainAnyway")
    : progress >= 100
      ? t("today.review")
      : progress > 0
        ? t("today.continue")
        : t("today.start");
  const nextUp = model.upcoming.find((d) => !d.done) ?? model.upcoming[0];

  return (
    <main className="mx-auto max-w-xl space-y-5 p-4">
      <div className="flex items-end justify-between gap-3">
        <p className="text-sm font-semibold text-labelSecondary first-letter:uppercase">{dateLabel}</p>
        {!isToday && (
          <button
            type="button"
            onClick={onJumpToday}
            className="min-h-11 rounded-xl px-3 text-sm font-semibold text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            {t("today.backToToday")}
          </button>
        )}
      </div>

      <section className="rounded-3xl bg-primary p-5 text-onPrimary">
        {model.dayNumber != null && model.dayCount != null && (
          <p className="text-xs font-bold uppercase tracking-wider">
            {t("today.dayOf", { n: model.dayNumber, total: model.dayCount })}
          </p>
        )}
        <h1 className="display-title mt-1 text-5xl leading-none">
          {model.isRestDay ? t("today.restDay") : model.label}
        </h1>
        {model.isRestDay ? (
          nextUp && <p className="mt-2 text-base font-medium">{t("today.nextUp", { label: nextUp.label })}</p>
        ) : (
          <>
            {model.focus && <p className="mt-2 text-base font-medium">{model.focus}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                t(model.exerciseCount === 1 ? "today.exercise" : "today.exercises", { n: model.exerciseCount }),
                t(model.setCount === 1 ? "today.set" : "today.sets", { n: model.setCount }),
                t("today.minutes", { n: model.estimatedMinutes }),
              ].map((chip) => (
                <span key={chip} className="inline-flex h-8 items-center rounded-full bg-onPrimary/15 px-3 text-sm font-semibold">
                  {chip}
                </span>
              ))}
            </div>
          </>
        )}
        <button
          type="button"
          onClick={() => onStart()}
          className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-onPrimary text-lg font-bold text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-onPrimary/60"
        >
          <Play size={20} aria-hidden="true" fill="currentColor" />
          {startLabel}
        </button>
      </section>

      {model.exercises.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-labelSecondary">{t("today.exercisesTitle")}</h2>
          <ExerciseList label={t("today.exercisesTitle")} items={model.exercises} showSets onOpen={onStart} />
          {model.warmup.length > 0 && (
            <div className="space-y-2 pt-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-labelSecondary">{t("today.warmupTitle")}</h2>
              <ExerciseList label={t("today.warmupTitle")} items={model.warmup} showSets={false} onOpen={onStart} />
            </div>
          )}
        </section>
      )}

      {!hasPlan && (
        <section className="space-y-2 rounded-2xl border border-border bg-surface p-4">
          <h2 className="text-base font-bold">{t("today.noPlanTitle")}</h2>
          <p className="text-sm text-labelSecondary">{t("today.noPlanBody")}</p>
          <button
            type="button"
            onClick={onSetupPlan}
            className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-onPrimary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          >
            {t("today.noPlanAction")}
          </button>
        </section>
      )}

      {model.upcoming.length > 0 && (
        <section aria-label={t("today.comingUp")}>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-labelSecondary">{t("today.comingUp")}</h2>
          <div className="flex flex-col gap-1.5">
            {model.upcoming.map((day) => (
              <button
                key={day.date}
                type="button"
                onClick={() => onSelectUpcoming(day.date)}
                className="flex min-h-11 items-center gap-3 rounded-2xl bg-surface px-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <span className="w-10 text-sm font-bold text-labelSecondary first-letter:uppercase">
                  {fromLocalDateKey(day.date).toLocaleDateString(locale, { weekday: "short" })}
                </span>
                <span className="flex-1 text-base font-semibold">{day.label}</span>
                {day.done && <Check size={16} className="text-accentText" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 gap-2 rounded-2xl bg-surface p-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-semibold text-labelSecondary">
          <span className="flex items-center gap-1.5">
            <CalendarDays size={12} aria-hidden="true" />
            {t("today.date")}
          </span>
          <input
            type="date"
            value={currentDate}
            onChange={(event) => onDateChange(event.target.value)}
            className="min-h-11 rounded-xl border border-border bg-background px-3 text-base text-label focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-labelSecondary">
          <span>{t("today.changeSession")}</span>
          <select
            value={sessionType}
            onChange={(event) => onSessionChange(event.target.value as SessionType)}
            className={cn(
              "min-h-11 rounded-xl border border-border bg-background px-3 text-base text-label",
              "focus:outline-none focus:ring-2 focus:ring-primary/50"
            )}
          >
            {sessionOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </section>
    </main>
  );
};
