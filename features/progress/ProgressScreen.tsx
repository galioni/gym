import React, { useEffect, useMemo } from "react";
import { DayData, Plan } from "../../types";
import { exerciseProgress, weeklyConsistency } from "../../application/progress/progressModel";
import { fromLocalDateKey } from "../../utils";
import { WeightChart } from "../history/components/WeightChart/WeightChart";
import { useLanguage, useT } from "../i18n/useI18n";
import { ExerciseCard } from "./ExerciseCard";

interface ProgressScreenProps {
  allData: Record<string, DayData>;
  plan?: Plan;
  today: string;
  onShowDays: () => void;
}

export const ProgressScreen: React.FC<ProgressScreenProps> = ({ allData, plan, today, onShowDays }) => {
  const t = useT();
  const { language } = useLanguage();
  const locale = language === "pt" ? "pt-BR" : "en-GB";
  // Coming back from "All days" must not keep that list's scroll offset.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const weeks = useMemo(() => weeklyConsistency(allData, plan, today), [allData, plan, today]);
  const exercises = useMemo(() => exerciseProgress(allData), [allData]);
  const hasWeight = useMemo(() => Object.values(allData).some((day) => day.weight.trim().length > 0), [allData]);

  const current = weeks[weeks.length - 1];
  const thisWeekText =
    current.scheduled !== null
      ? t("progress.sessionsOf", { done: current.completed, total: current.scheduled })
      : t(current.completed === 1 ? "progress.sessionsDoneOne" : "progress.sessionsDone", { n: current.completed });
  const maxCompleted = Math.max(1, ...weeks.map((week) => week.completed));
  const barHeight = (week: (typeof weeks)[number]) =>
    Math.max(6, week.percent !== null ? week.percent : Math.round((week.completed / maxCompleted) * 100));
  const barValue = (week: (typeof weeks)[number]) =>
    week.scheduled !== null ? t("progress.sessionsOf", { done: week.completed, total: week.scheduled }) : String(week.completed);

  return (
    <main className="mx-auto max-w-xl space-y-5 p-4">
      <h1 className="display-title text-4xl leading-none">{t("progress.title")}</h1>

      <section className="space-y-4 rounded-3xl bg-surface p-5" aria-label={t("progress.thisWeek")}>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-labelSecondary">{t("progress.thisWeek")}</p>
          <p className="mt-1 text-2xl font-bold">{thisWeekText}</p>
        </div>
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-labelSecondary">{t("progress.lastWeeks")}</p>
          <ul className="flex h-20 items-end gap-1.5">
            {weeks.map((week) => (
              <li key={week.weekStart} className="flex h-full flex-1 items-end">
                <span
                  role="img"
                  aria-label={t("progress.weekBar", {
                    date: fromLocalDateKey(week.weekStart).toLocaleDateString(locale, { day: "numeric", month: "short" }),
                    value: barValue(week),
                  })}
                  className="w-full rounded-md"
                  style={{
                    height: `${barHeight(week)}%`,
                    background: week.completed > 0 ? "rgb(var(--color-primary))" : "rgb(var(--color-surface-highlight))",
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {hasWeight && (
        <section className="space-y-1 rounded-3xl bg-surface p-5">
          <p className="mb-3 text-xs font-bold uppercase tracking-wider text-labelSecondary">{t("progress.bodyWeight")}</p>
          <WeightChart allData={allData} />
        </section>
      )}

      <section aria-label={t("progress.strength")}>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-labelSecondary">{t("progress.strength")}</h2>
        {exercises.length === 0 ? (
          <p className="rounded-2xl bg-surface p-4 text-sm text-labelSecondary">{t("progress.strengthEmpty")}</p>
        ) : (
          <ul className="space-y-2">
            {exercises.map((exercise) => (
              <ExerciseCard key={exercise.key} progress={exercise} />
            ))}
          </ul>
        )}
      </section>

      <button
        type="button"
        onClick={onShowDays}
        className="min-h-12 w-full rounded-2xl bg-surfaceHighlight text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        {t("progress.allDays")}
      </button>
    </main>
  );
};
