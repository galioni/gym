import { useEffect, useRef, useState } from "react";

const TICK_MS = 1000;
const SAVE_EVERY_MS = 30_000;
/** A longer gap between ticks (phone asleep, tab frozen, app left open) counts as at most this much. */
const MAX_GAP_MS = 5 * 60 * 1000;

/**
 * Workout stopwatch for the guided view: starts from the saved time, counts only while `running`, and reports the total
 * through `onSave` every 30 s, when the app goes to the background and when it closes.
 */
export function useWorkoutClock(baseMs: number, running: boolean, onSave: (ms: number) => void): number {
  const [total, setTotal] = useState(baseMs);
  const totalRef = useRef(baseMs);
  const savedRef = useRef(baseMs);
  const lastTickRef = useRef(0);
  const saveRef = useRef(onSave);

  useEffect(() => {
    saveRef.current = onSave;
  });

  useEffect(() => {
    if (!running) return;
    lastTickRef.current = Date.now();

    const flush = () => {
      if (totalRef.current === savedRef.current) return;
      savedRef.current = totalRef.current;
      saveRef.current(totalRef.current);
    };
    const tick = () => {
      const now = Date.now();
      const gap = Math.min(MAX_GAP_MS, Math.max(0, now - lastTickRef.current));
      lastTickRef.current = now;
      totalRef.current += gap;
      setTotal(totalRef.current);
      if (totalRef.current - savedRef.current >= SAVE_EVERY_MS) flush();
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
