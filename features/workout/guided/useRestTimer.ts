import { useCallback, useEffect, useState } from "react";
import { extend, remainingSeconds } from "./restTimer";

export interface RestTimer {
  /** Seconds left, or null when not resting. */
  remaining: number | null;
  start: (seconds: number) => void;
  add: (seconds: number) => void;
  stop: () => void;
}

export function useRestTimer(): RestTimer {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= endsAt) setEndsAt(null);
    };
    const id = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [endsAt]);

  const start = useCallback((seconds: number) => {
    const current = Date.now();
    setNow(current);
    setEndsAt(current + seconds * 1000);
  }, []);
  const add = useCallback((seconds: number) => setEndsAt((value) => (value === null ? value : extend(value, seconds))), []);
  const stop = useCallback(() => setEndsAt(null), []);

  return { remaining: endsAt === null ? null : remainingSeconds(endsAt, now), start, add, stop };
}
