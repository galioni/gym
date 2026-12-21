import { useEffect, useRef, useState } from "react";

const TICK_MS = 1000;
/** A longer gap between ticks (phone asleep, tab frozen, app left open) counts as at most this much. */
const MAX_GAP_MS = 5 * 60 * 1000;

/**
 * Workout stopwatch for the guided view: starts from the saved time and counts only while `running`. The total is reported
 * through `onSave` when the app goes to the background and when the view closes, never on a timer (every save is a data
 * change that syncs) and never while `shouldSave` is false: merely looking at a day must not write a record for it.
 */
export function useWorkoutClock(baseMs: number, running: boolean, shouldSave: boolean, onSave: (ms: number) => void): number {
  const [total, setTotal] = useState(baseMs);
  const totalRef = useRef(baseMs);
  const savedRef = useRef(baseMs);
  const lastTickRef = useRef(0);
  const saveRef = useRef(onSave);
  const shouldSaveRef = useRef(shouldSave);

  useEffect(() => {
    saveRef.current = onSave;
    shouldSaveRef.current = shouldSave;
  });

  useEffect(() => {
    if (!running) return;
    lastTickRef.current = Date.now();

    const flush = () => {
      if (!shouldSaveRef.current || totalRef.current === savedRef.current) return;
      savedRef.current = totalRef.current;
      saveRef.current(totalRef.current);
    };
    const tick = () => {
      const now = Date.now();
      const gap = Math.min(MAX_GAP_MS, Math.max(0, now - lastTickRef.current));
      lastTickRef.current = now;
      totalRef.current += gap;
      setTotal(totalRef.current);
    };
    const onVisibility = () => {
      tick();
      if (document.visibilityState === "hidden") flush();
    };

    const id = window.setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
      tick();
      flush();
    };
  }, [running]);

  return total;
}
