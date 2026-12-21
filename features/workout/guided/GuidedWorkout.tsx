import React, { useRef, useState } from "react";
import { Check, ListChecks, Youtube } from "lucide-react";
import { DayData, WorkoutItem } from "../../../types";
import { getRestSeconds } from "../../../application/workout/restSetting";
import { SetValues, defaultsFor, findLastSets, isSuperset, plannedSets } from "../../../application/workout/sets/setRules";
import { MAX_KG, MAX_REPS } from "../../../application/workout/sets/setLimits";
import { cn } from "../../../utils";
import { useLanguage, useT } from "../../i18n/useI18n";
import { Stepper } from "./Stepper";
import { currentExerciseIndex, nextSetIndex } from "./guidedModel";
import { useRestTimer } from "./useRestTimer";
import { useWorkoutClock } from "./useWorkoutClock";

interface GuidedWorkoutProps {
  day: DayData;
  allData: Record<string, DayData>;
  onLogSet: (id: string, index: number, values: SetValues) => void;
  onClearSet: (id: string, index: number) => void;
  /** Ticks or unticks a warm-up item. */
  onToggleWarmup: (id: string, done: boolean) => void;
  onSkip: (id: string) => void;
  onShowChecklist: () => void;
  onFinish: () => void;
  /** Called with the total workout time so it is saved on the day (mainTimerMs). */
  onUpdateTimer: (ms: number) => void;
  /** Open on this exercise (tapped on Today) instead of the next one still to do, until it is finished or skipped. */
  focusItemId?: string | null;
}

/** A second tap on Complete set this soon after the first is an accident (the next set's button appears under the finger). */
const DOUBLE_TAP_MS = 400;

const formatClock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const formatElapsed = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const rest = seconds % 3600;
  return hours > 0 ? `${hours}:${String(Math.floor(rest / 60)).padStart(2, "0")}:${String(rest % 60).padStart(2, "0")}` : formatClock(seconds);
};

interface SetEntryProps {
  initial: SetValues;
  /** Editing an already logged set: "Update set" plus a way to undo it. */
  editing: boolean;
  /** `at` is the tap's event time (ms), used to ignore an accidental double tap. */
  onComplete: (values: SetValues, at: number) => void;
  onClear: () => void;
}

/** Keyed by exercise and set so the steppers start from fresh defaults for every set. */
const SetEntry: React.FC<SetEntryProps> = ({ initial, editing, onComplete, onClear }) => {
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
        onClick={(event) => onComplete({ kg, reps }, event.timeStamp)}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-bold text-onPrimary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
      >
        <Check size={20} aria-hidden="true" />
        {editing ? t("guided.updateSet") : t("guided.completeSet")}
      </button>
      {editing && (
        <button
          type="button"
          onClick={onClear}
          className="min-h-11 w-full rounded-xl text-sm font-semibold text-dangerText focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          {t("guided.clearSet")}
        </button>
      )}
    </div>
  );
};

export const GuidedWorkout: React.FC<GuidedWorkoutProps> = ({ day, allData, onLogSet, onClearSet, onToggleWarmup, onSkip, onShowChecklist, onFinish, onUpdateTimer, focusItemId = null }) => {
  const t = useT();
  const { language } = useLanguage();
  const rest = useRestTimer();
  const lastCompleteAt = useRef(-Infinity);
  const [editing, setEditing] = useState<{ id: string; index: number } | null>(null);
  const [focusId, setFocusId] = useState<string | null>(focusItemId);
  // The workout opens on the warm-up when there is one left to do, unless it is already under way or was opened on a
  // tapped exercise.
  const [inWarmup, setInWarmup] = useState(
    () =>
      focusItemId === null &&
      day.warmup.some((entry) => !entry.done) &&
      !day.main.some((entry) => entry.done || (entry.sets ?? []).some((set) => set.done))
  );
  const items = day.main;
  const focusedIndex = focusId ? items.findIndex((entry) => entry.id === focusId) : -1;
  const index = focusedIndex >= 0 ? focusedIndex : currentExerciseIndex(items);
  const item = items[index] as WorkoutItem | undefined;
  const hasProgress = items.some((entry) => entry.done || (entry.sets ?? []).some((set) => set.done));
  // The stopwatch runs while there is an exercise left to do and stops, saved, on the completion screen.
  const elapsed = useWorkoutClock(day.mainTimerMs, item !== undefined, hasProgress, onUpdateTimer);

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

  if (inWarmup) {
    const allTicked = day.warmup.every((entry) => entry.done);
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-label">{t("today.warmupTitle")}</h1>
          {checklistButton}
        </div>
        <p className="text-sm text-labelSecondary">{t("guided.warmupHint")}</p>
        <ul className="flex flex-col gap-2">
          {day.warmup.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={entry.done}
                onClick={() => onToggleWarmup(entry.id, !entry.done)}
                className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-surface px-4 py-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                    entry.done ? "border-primary bg-primary text-onPrimary" : "border-labelTertiary"
                  )}
                >
                  {entry.done && <Check size={14} strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-base font-semibold", entry.done && "text-labelTertiary line-through")}>{entry.text}</span>
                  {entry.target && <span className="block text-sm text-labelSecondary">{entry.target}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setInWarmup(false)}
          className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-primary text-lg font-bold text-onPrimary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
        >
          {allTicked ? t("guided.startExercises") : t("guided.skipWarmup")}
        </button>
      </main>
    );
  }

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
        <p className="text-base text-labelSecondary">{t(items.length === 1 ? "guided.completeBodyOne" : "guided.completeBody", { n: items.length })}</p>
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
  const editIndex = editing && editing.id === item.id ? editing.index : null;
  const setIndex = editIndex ?? nextSetIndex(item);
  const last = findLastSets(allData, day.date, item.text);
  const formatKg = (kg: number) => (language === "pt" ? String(kg).replace(".", ",") : String(kg));
  const describeSet = (set: { kg: number; reps: number }) => t("guided.loggedSet", { kg: formatKg(set.kg), reps: set.reps });

  const handleComplete = (values: SetValues, at: number) => {
    if (at - lastCompleteAt.current < DOUBLE_TAP_MS) return;
    lastCompleteAt.current = at;
    onLogSet(item.id, setIndex, values);
    // Finishing the exercise that was opened from Today hands over to the next one still to do.
    if (focusId && editIndex === null && sets.every((_, position) => position === setIndex || sets[position].done)) setFocusId(null);
    if (editIndex !== null) {
      setEditing(null);
      return;
    }
    rest.start(getRestSeconds());
  };
  const handleClear = () => {
    onClearSet(item.id, setIndex);
    setEditing(null);
  };
  const handleSkip = () => {
    rest.stop();
    setEditing(null);
    setFocusId(null);
    onSkip(item.id);
  };

  return (
    <main className="mx-auto max-w-xl space-y-5 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-labelSecondary">
          {t("guided.exerciseOf", { n: index + 1, total: items.length })}
          <span role="timer" aria-label={t("guided.clock")} className="ml-3 tabular-nums text-label">
            {formatElapsed(elapsed)}
          </span>
        </p>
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
        {isSuperset(item) && <p className="rounded-xl bg-primary/10 px-3 py-2 text-sm font-semibold text-accentText">{t("guided.supersetHint")}</p>}
        {(item.sets ?? []).some((set) => set.done) && (
          <ul className="flex flex-wrap gap-2">
            {(item.sets ?? []).map((set, position) =>
              set.done ? (
                <li key={position}>
                  <button
                    type="button"
                    aria-label={t("guided.editSet", { n: position + 1, set: describeSet(set) })}
                    aria-pressed={editIndex === position}
                    onClick={() => setEditing({ id: item.id, index: position })}
                    className={cn(
                      "min-h-9 rounded-full px-3 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                      editIndex === position ? "bg-primary text-onPrimary" : "bg-primary/15 text-accentText"
                    )}
                  >
                    {describeSet(set)}
                  </button>
                </li>
              ) : null
            )}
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

      <SetEntry
        key={`${item.id}-${setIndex}-${editIndex === null ? "new" : "edit"}`}
        initial={defaultsFor(item, last, setIndex)}
        editing={editIndex !== null}
        onComplete={handleComplete}
        onClear={handleClear}
      />

      {editIndex === null && (
        <button
          type="button"
          onClick={handleSkip}
          className="min-h-11 w-full rounded-xl text-sm font-semibold text-labelSecondary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          {t("guided.skipExercise")}
        </button>
      )}
    </main>
  );
};
