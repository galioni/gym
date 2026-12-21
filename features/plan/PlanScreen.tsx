import React from "react";
import { Check } from "lucide-react";
import type { DayData, Plan, SessionOption } from "../../types";
import { getWeekDates, isDayDone } from "../../application/plans/weekRules";
import { cn, fromLocalDateKey } from "../../utils";
import { useLanguage, useT } from "../i18n/useI18n";

interface PlanScreenProps {
  plan?: Plan;
  currentDate: string;
  sessionOptions: SessionOption[];
  allData: Record<string, DayData>;
  onSelectDay: (date: string) => void;
  onManagePlans: () => void;
}

export const PlanScreen: React.FC<PlanScreenProps> = ({
  plan,
  currentDate,
  sessionOptions,
  allData,
  onSelectDay,
  onManagePlans,
}) => {
  const t = useT();
  const { language } = useLanguage();
  const locale = language === "pt" ? "pt-BR" : "en-GB";

  if (!plan) {
    return (
      <main className="mx-auto max-w-xl space-y-4 p-4">
        <section className="rounded-3xl bg-surface p-6 text-center">
          <h1 className="display-title text-2xl">{t("plan.empty.title")}</h1>
          <p className="mt-2 text-sm text-labelSecondary">{t("plan.empty.body")}</p>
          <button
            type="button"
            onClick={onManagePlans}
            className="mt-4 min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-onPrimary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            {t("plan.manage")}
          </button>
        </section>
      </main>
    );
  }

  const todayKey = new Date().toLocaleDateString("en-CA");
  const labelFor = (sessionType: string) => sessionOptions.find((o) => o.value === sessionType)?.label ?? sessionType;
  const hasSchedule = plan.schedule != null && Object.keys(plan.schedule).length > 0;
  const week = getWeekDates(currentDate);

  if (!hasSchedule) {
    // No day schedule: the plan is an ordered list of sessions; a session is ticked if it was trained this week.
    return (
      <main className="mx-auto max-w-xl space-y-3 p-4">
        <h1 className="display-title text-3xl">{plan.label}</h1>
        <ul className="flex flex-col gap-1.5">
          {plan.sessionIds.map((sessionType) => {
            const done = week.some((d) => allData[d]?.sessionType === sessionType && isDayDone(allData[d]));
            return (
              <li key={sessionType} className="flex min-h-14 items-center gap-3 rounded-2xl bg-surface px-4">
                <span className="flex-1 text-base font-semibold">{labelFor(sessionType)}</span>
                {done && <Check size={18} className="text-accentText" aria-label={t("plan.done")} />}
              </li>
            );
          })}
        </ul>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl space-y-3 p-4">
      <h1 className="display-title text-3xl">{plan.label}</h1>
      <p className="text-xs font-bold uppercase tracking-wider text-labelSecondary">{t("plan.thisWeek")}</p>
      <div className="flex flex-col gap-1.5">
        {week.map((date, weekday) => {
          const sessionType = plan.schedule?.[weekday as keyof NonNullable<Plan["schedule"]>];
          const entry = allData[date];
          const done = entry != null && (sessionType == null || entry.sessionType === sessionType) && isDayDone(entry);
          const isToday = date === todayKey;
          const d = fromLocalDateKey(date);
          return (
            <button
              key={date}
              type="button"
              onClick={() => onSelectDay(date)}
              aria-current={isToday ? "date" : undefined}
              className={cn(
                "flex min-h-14 items-center gap-3 rounded-2xl px-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                isToday ? "bg-primary/15 ring-1 ring-primary/60" : "bg-surface"
              )}
            >
              <span className="flex w-10 flex-col items-center leading-tight">
                <span className="text-xs font-bold uppercase text-labelSecondary">
                  {d.toLocaleDateString(locale, { weekday: "short" })}
                </span>
                <span className="text-lg font-extrabold">{d.getDate()}</span>
              </span>
              <span className={cn("flex-1 text-base font-semibold", sessionType == null && "text-labelSecondary")}>
                {sessionType != null ? labelFor(sessionType) : t("plan.rest")}
              </span>
              {done && <Check size={18} className="text-accentText" aria-label={t("plan.done")} />}
            </button>
          );
        })}
      </div>
    </main>
  );
};
