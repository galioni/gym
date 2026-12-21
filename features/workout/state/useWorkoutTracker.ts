import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WorkoutDataService } from "../../../application/workout/WorkoutDataService";
import { DayData, SessionType, Templates } from "../../../types";
import { UNASSIGNED_SESSION_TYPE } from "../../../constants";
import { getSessionOptions } from "../../../application/workout/sessionTypes/sessionTypeRules";
import type { SetValues } from "../../../application/workout/sets/setRules";
import { createEmptyDay, fromLocalDateKey, toLocalDateKey } from "../../../utils";
import {
  applyDayUpdates,
  clearDayKeepingSession,
  clearSetInSection,
  deleteItemInSection,
  logSetInSection,
  resetSectionsFromTemplate,
  skipItemInSection,
  toggleItemInSection,
} from "../../../application/workout/transitions/WorkoutStateTransitions";

export type WorkoutSectionKey = "warmup" | "main";

interface UseWorkoutTrackerResult {
  currentDate: string;
  isLoaded: boolean;
  isSaving: boolean;
  currentDay: DayData;
  allData: Record<string, DayData>;
  usedSessionTypes: Set<SessionType>;
  setCurrentDate: (date: string) => void;
  updateDay: (updates: Partial<DayData>) => void;
  updateDayDebounced: (updates: Partial<DayData>) => void;
  toggleItem: (section: WorkoutSectionKey, id: string, done: boolean) => void;
  deleteItem: (section: WorkoutSectionKey, id: string) => void;
  logSet: (section: WorkoutSectionKey, id: string, index: number, values: SetValues) => void;
  clearSet: (section: WorkoutSectionKey, id: string, index: number) => void;
  skipItem: (section: WorkoutSectionKey, id: string) => void;
  changeSessionType: (sessionType: SessionType) => void;
  deleteDay: (dateKey: string) => void;
  clearCurrentDay: () => void;
  jumpToToday: () => void;
  duplicatePreviousDayNotesAndWeight: () => boolean;
}

/**
 * UI-focused state coordinator for the daily tracker.
 * Persistence details are delegated to the application/infrastructure layers.
 */
export function useWorkoutTracker(
  service: WorkoutDataService,
  templates: Templates,
  /** Increment to re-read storage (a sync or another tab changed it). */
  reloadToken = 0
): UseWorkoutTrackerResult {
  const [currentDate, setCurrentDate] = useState<string>(() => {
    return toLocalDateKey(new Date());
  });
  const [allData, setAllData] = useState<Record<string, DayData>>({});
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const pendingPersistRef = useRef<Record<string, DayData> | null>(null);
  // Counts the person's edits, and holds the save that is running, so a re-read can tell it has been overtaken (see reload).
  const editRevisionRef = useRef(0);
  const saveInFlightRef = useRef<Promise<void> | null>(null);
  const persistTimerRef = useRef<number | null>(null);
  const savingIndicatorTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let isCancelled = false;

    const load = async () => {
      try {
        const loadedData = await service.loadAllData();
        if (!isCancelled) {
          setAllData(loadedData);
        }
      } catch (error) {
        console.error("Failed to load workout data", error);
      } finally {
        if (!isCancelled) {
          setIsLoaded(true);
        }
      }
    };

    void load();
    return () => {
      isCancelled = true;
    };
  }, [service]);

  useEffect(() => {
    return () => {
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
      }
      if (savingIndicatorTimerRef.current) {
        clearTimeout(savingIndicatorTimerRef.current);
      }
    };
  }, []);

  // An unstored day shows the first session by label; only with no sessions at all is it the in-memory "unassigned" placeholder.
  const placeholderSessionType = useMemo(
    () => getSessionOptions(templates)[0]?.value ?? UNASSIGNED_SESSION_TYPE,
    [templates]
  );

  const currentDay = useMemo(
    () => allData[currentDate] || createEmptyDay(currentDate, placeholderSessionType, templates),
    [allData, currentDate, placeholderSessionType, templates]
  );

  const usedSessionTypes = useMemo(
    () => new Set(Object.values(allData).map((day) => day.sessionType)),
    [allData]
  );

  const flushPersist = useCallback(async () => {
    const dataToSave = pendingPersistRef.current;
    if (!dataToSave) {
      return;
    }

    pendingPersistRef.current = null;
    setIsSaving(true);
    const save = (async () => {
      try {
        await service.saveAllData(dataToSave);
        if (savingIndicatorTimerRef.current) {
          clearTimeout(savingIndicatorTimerRef.current);
        }
        savingIndicatorTimerRef.current = window.setTimeout(() => setIsSaving(false), 300);
      } catch (error) {
        console.error("Failed to save workout data", error);
        setIsSaving(false);
      }
    })();
    saveInFlightRef.current = save;
    try {
      await save;
    } finally {
      if (saveInFlightRef.current === save) saveInFlightRef.current = null;
    }
  }, [service]);

  // Storage changed underneath us: re-read it. Pending edits are saved first. If the person edits while we read, what was
  // read is already out of date, so it is thrown away and read again once that edit is saved: an edit is never replaced by
  // older data. (Checking only for an unsaved edit is not enough: one that saves the instant it is made, like ticking an
  // item, has already left the queue by the time the read finishes.)
  useEffect(() => {
    if (reloadToken === 0) return;
    let cancelled = false;
    const reload = async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        await flushPersist();
        await saveInFlightRef.current;
        const revision = editRevisionRef.current;
        const loaded = await service.loadAllData();
        if (cancelled) return;
        if (revision !== editRevisionRef.current || pendingPersistRef.current) continue;
        setAllData(loaded);
        return;
      }
      // Still being edited after three tries: the next change signal reads again.
    };
    void reload().catch((error) => console.error("Failed to reload workout data", error));
    return () => {
      cancelled = true;
    };
  }, [reloadToken, flushPersist, service]);

  const schedulePersist = useCallback(
    (newData: Record<string, DayData>, debounceMs = 0) => {
      editRevisionRef.current++;
      pendingPersistRef.current = newData;

      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
      }

      if (debounceMs > 0) {
        persistTimerRef.current = window.setTimeout(() => {
          void flushPersist();
        }, debounceMs);
      } else {
        void flushPersist();
      }
    },
    [flushPersist]
  );

  const updateDay = useCallback(
    (updates: Partial<DayData>, debounceMs = 0) => {
      setAllData((previousData) => {
        const existingDay = previousData[currentDate] || createEmptyDay(currentDate, placeholderSessionType, templates);
        const updatedDay = applyDayUpdates(existingDay, updates);
        // An unassigned placeholder day is in-memory only: it is stored once a real session is chosen.
        if (!previousData[currentDate] && updatedDay.sessionType === UNASSIGNED_SESSION_TYPE) return previousData;
        const nextData = { ...previousData, [currentDate]: updatedDay };
        schedulePersist(nextData, debounceMs);
        return nextData;
      });
    },
    [currentDate, placeholderSessionType, schedulePersist, templates]
  );

  const updateDayDebounced = useCallback(
    (updates: Partial<DayData>) => {
      updateDay(updates, 350);
    },
    [updateDay]
  );

  const toggleItem = useCallback(
    (section: WorkoutSectionKey, id: string, done: boolean) => {
      const nextDay = toggleItemInSection(currentDay, section, id, done);
      updateDay(nextDay, 0);
    },
    [currentDay, updateDay]
  );

  const logSet = useCallback(
    (section: WorkoutSectionKey, id: string, index: number, values: SetValues) => {
      updateDay(logSetInSection(currentDay, section, id, index, values), 0);
    },
    [currentDay, updateDay]
  );

  const clearSet = useCallback(
    (section: WorkoutSectionKey, id: string, index: number) => {
      updateDay(clearSetInSection(currentDay, section, id, index), 0);
    },
    [currentDay, updateDay]
  );

  const skipItem = useCallback(
    (section: WorkoutSectionKey, id: string) => {
      updateDay(skipItemInSection(currentDay, section, id), 0);
    },
    [currentDay, updateDay]
  );

  const deleteItem = useCallback(
    (section: WorkoutSectionKey, id: string) => {
      const nextDay = deleteItemInSection(currentDay, section, id);
      updateDay(nextDay, 0);
    },
    [currentDay, updateDay]
  );

  const changeSessionType = useCallback(
    (sessionType: SessionType) => {
      const nextDay = resetSectionsFromTemplate(currentDate, sessionType, currentDay, templates);
      updateDay(nextDay, 0);
    },
    [currentDate, currentDay, templates, updateDay]
  );

  const deleteDay = useCallback(
    (dateKey: string) => {
      setAllData((previousData) => {
        const { [dateKey]: removed, ...nextData } = previousData;
        // Tombstone first so sync deletes the day everywhere instead of restoring it from the cloud.
        if (removed) void service.recordDeletion(dateKey, removed);
        schedulePersist(nextData, 0);
        return nextData;
      });
    },
    [schedulePersist, service]
  );

  const clearCurrentDay = useCallback(() => {
    const freshDay = clearDayKeepingSession(currentDate, currentDay.sessionType, templates);
    updateDay({ ...freshDay, sessionType: currentDay.sessionType }, 0);
  }, [currentDate, currentDay.sessionType, updateDay, templates]);

  const handleSetCurrentDate = useCallback(
    (date: string) => {
      // Flush any pending debounced save before switching days to prevent data loss
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
        void flushPersist();
      }
      setCurrentDate(date);
    },
    [flushPersist]
  );

  const jumpToToday = useCallback(() => {
    handleSetCurrentDate(toLocalDateKey(new Date()));
  }, [handleSetCurrentDate]);

  const duplicatePreviousDayNotesAndWeight = useCallback(() => {
    const current = fromLocalDateKey(currentDate);
    current.setDate(current.getDate() - 1);
    const previousDateKey = toLocalDateKey(current);
    const previousDay = allData[previousDateKey];
    if (!previousDay) {
      return false;
    }

    updateDay(
      {
        warmupNotes: previousDay.warmupNotes,
        mainNotes: previousDay.mainNotes,
        checkNotes: previousDay.checkNotes,
        weight: previousDay.weight,
      },
      0
    );
    return true;
  }, [allData, currentDate, updateDay]);

  return {
    currentDate,
    isLoaded,
    isSaving,
    currentDay,
    allData,
    usedSessionTypes,
    setCurrentDate: handleSetCurrentDate,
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
  };
}
