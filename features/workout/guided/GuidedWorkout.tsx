import React, { useState } from "react";
import { Check, ListChecks, Youtube } from "lucide-react";
import { DayData, WorkoutItem } from "../../../types";
import { getRestSeconds } from "../../../application/workout/restSetting";
import { SetValues, defaultsFor, findLastSets, plannedSets } from "../../../application/workout/sets/setRules";
import { MAX_KG, MAX_REPS } from "../../../application/workout/sets/setLimits";
import { cn } from "../../../utils";
import { useT } from "../../i18n/useI18n";
import { Stepper } from "./Stepper";
import { currentExerciseIndex, nextSetIndex } from "./guidedModel";
import { useRestTimer } from "./useRestTimer";

interface GuidedWorkoutProps {
  day: DayData;
  allData: Record<string, DayData>;
  onLogSet: (id: string, index: number, values: SetValues) => void;
  onSkip: (id: string) => void;
  onShowChecklist: () => void;
  onFinish: () => void;
}

const formatClock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

interface SetEntryProps {
  initial: SetValues;
  onComplete: (values: SetValues) => void;
}

/** Keyed by exercise and set so the steppers start from fresh defaults for every set. */
const SetEntry: React.FC<SetEntryProps> = ({ initial, onComplete }) => {
  const t = useT();
  const [kg, setKg] = useState(initial.kg);
  const [reps, setReps] = useState(initial.reps);
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4">
        <Stepper value={kg} step={2.5} min={0} max={MAX_KG} decimals={1} label={t("guided.weight")} unit={t("guided.kg")} onChange={setKg} />
        <Stepper value={reps} step={1} min={0} max={MAX_REPS} decimals={0} label={t("guided.reps")} onChange={setReps} />
      </div>
      <button
        type="button"
        onClick={() => onComplete({ kg, reps })}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-bold text-onPrimary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
      >
        <Check size={20} aria-hidden="true" />
        {t("guided.completeSet")}
      </button>
    </div>
  );
};

export const GuidedWorkout: React.FC<GuidedWorkoutProps> = ({ day, allData, onLogSet, onSkip, onShowChecklist, onFinish }) => {
  const t = useT();
  const rest = useRestTimer();
  const items = day.main;
  const index = currentExerciseIndex(items);
  const item = items[index] as WorkoutItem | undefined;

  const checklistButton = (
    <button
      type="button"
      onClick={onShowChecklist}
      className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
    >
      <ListChecks size={16} aria-hidden="true" />
      {t("guided.checklist")}
    </button>
  );

  if (items.length === 0) {
    return (
      <main className="mx-auto flex max-w-xl flex-col items-center gap-4 p-6 text-center">
        <p className="text-base text-labelSecondary">{t("guided.empty")}</p>
        {checklistButton}
      </main>
    );
  }

  if (!item) {
    return (
      <main className="mx-auto flex max-w-xl flex-col items-center gap-4 p-6 text-center">
        <h1 className="display-title text-4xl">{t("guided.complete")}</h1>
        <p className="text-base text-labelSecondary">{t("guided.completeBody", { n: items.length })}</p>
        {checklistButton}
        <button
          type="button"
          onClick={onFinish}
          className="min-h-14 w-full rounded-2xl bg-primary text-lg font-bold text-onPrimary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
        >
          {t("guided.finish")}
        </button>
      </main>
    );
  }

  const sets = plannedSets(item);
  const setIndex = nextSetIndex(item);
  const last = findLastSets(allData, day.date, item.text);
  const describeSet = (set: { kg: number; reps: number }) => t("guided.loggedSet", { kg: set.kg, reps: set.reps });
  const loggedSets = (item.sets ?? []).filter((set) => set.done);

  const handleComplete = (values: SetValues) => {
    onLogSet(item.id, setIndex, values);
    rest.start(getRestSeconds());
  };
  const handleSkip = () => {
    rest.stop();
    onSkip(item.id);
  };

  return (
    <main className="mx-auto max-w-xl space-y-5 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-labelSecondary">{t("guided.exerciseOf", { n: index + 1, total: items.length })}</p>
        {checklistButton}
      </div>

      <div role="progressbar" aria-label={t("guided.progressLabel")} aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={index} className="flex gap-1.5">
        {items.map((entry, position) => (
          <span key={entry.id} className={cn("h-1.5 flex-1 rounded-full", entry.done ? "bg-primary" : position === index ? "bg-primary/50" : "bg-surfaceHighlight")} />
        ))}
      </div>

      <section className="space-y-3 rounded-3xl bg-surface p-5">
        <h1 className="display-title text-4xl leading-tight">{item.text}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-labelSecondary">
          {item.target && <span>{item.target}</span>}
          <span>{t("guided.setOf", { n: setIndex + 1, total: sets.length })}</span>
        </div>
        {item.videoUrl && (
          <a
            href={item.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-surfaceHighlight px-3 text-sm font-semibold text-label focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <Youtube size={16} aria-hidden="true" />
            {t("guided.watchVideo")}
          </a>
        )}
        {loggedSets.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {loggedSets.map((set, position) => (
              <li key={position} className="rounded-full bg-primary/15 px-3 py-1 text-sm font-semibold text-accentText">
                {describeSet(set)}
              </li>
            ))}
          </ul>
        )}
        {last && <p className="text-sm text-labelSecondary">{t("guided.lastTime", { sets: last.map(describeSet).join(", ") })}</p>}
      </section>

      {rest.remaining !== null && (
        <section aria-label={t("guided.rest")} className="flex items-center justify-between gap-3 rounded-3xl bg-surface p-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-labelSecondary">{t("guided.rest")}</p>
            <p className="text-4xl font-bold tabular-nums">{formatClock(rest.remaining)}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => rest.add(15)} className="min-h-11 rounded-xl bg-surfaceHighlight px-3 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
              {t("guided.add15")}
            </button>
            <button type="button" onClick={rest.stop} className="min-h-11 rounded-xl bg-surfaceHighlight px-3 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
              {t("guided.skipRest")}
            </button>
          </div>
        </section>
      )}

      <SetEntry key={`${item.id}-${setIndex}`} initial={defaultsFor(item, last, setIndex)} onComplete={handleComplete} />

      <button
        type="button"
        onClick={handleSkip}
        className="min-h-11 w-full rounded-xl text-sm font-semibold text-labelSecondary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        {t("guided.skipExercise")}
      </button>
    </main>
  );
};
