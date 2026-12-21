import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { ExerciseProgress } from "../../application/progress/progressModel";
import { fromLocalDateKey } from "../../utils";
import { cn } from "../../utils";
import { useLanguage, useT } from "../i18n/useI18n";
import { Sparkline } from "./Sparkline";

const RECENT_SESSIONS = 5;

export const ExerciseCard: React.FC<{ progress: ExerciseProgress }> = ({ progress }) => {
  const t = useT();
  const { language } = useLanguage();
  const locale = language === "pt" ? "pt-BR" : "en-GB";
  const [open, setOpen] = useState(false);
  const number = (value: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
  const describeSet = (set: { kg: number; reps: number }) => t("guided.loggedSet", { kg: number(set.kg), reps: set.reps });
  const formatDate = (date: string) => fromLocalDateKey(date).toLocaleDateString(locale, { day: "numeric", month: "short" });
  const count = progress.sessions.length;
  const recent = [...progress.sessions].reverse().slice(0, RECENT_SESSIONS);

  return (
    <li className="rounded-2xl bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-16 w-full items-center gap-3 rounded-2xl p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold">{progress.name}</span>
          <span className="block text-sm text-accentText">
            {t("progress.best", { kg: number(progress.best.kg), reps: progress.best.reps })} · {formatDate(progress.best.date)}
          </span>
          <span className="block text-xs text-labelSecondary">{t(count === 1 ? "progress.sessionsCountOne" : "progress.sessionsCount", { n: count })}</span>
        </span>
        <Sparkline values={progress.sessions.map((session) => session.topKg)} label={t("progress.trend", { name: progress.name })} />
        <ChevronDown size={18} aria-hidden="true" className={cn("shrink-0 text-labelSecondary transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ul className="space-y-1 px-4 pb-4">
          {recent.map((session) => (
            <li key={session.date} className="flex items-start justify-between gap-3 text-sm">
              <span className="w-16 shrink-0 font-semibold text-labelSecondary">{formatDate(session.date)}</span>
              <span className="flex-1">{session.sets.map(describeSet).join(", ")}</span>
              {session.date === progress.best.date && (
                <span className="rounded-full bg-primary/15 px-2 text-xs font-bold text-accentText">{t("progress.pr")}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};
