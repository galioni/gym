import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Full-screen workout view on mobile. Opening pushes one history entry so the browser or PWA back gesture
 * closes the view instead of leaving the app. The open state lives in memory only: a reload lands on Today.
 */
export function useWorkoutOverlay(): { open: boolean; openWorkout: () => void; closeWorkout: () => void } {
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      if (!openRef.current) return;
      openRef.current = false;
      setOpen(false);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const openWorkout = useCallback(() => {
    if (openRef.current) return;
    window.history.pushState({ dgWorkout: true }, "");
    openRef.current = true;
    setOpen(true);
  }, []);

  const closeWorkout = useCallback(() => {
    if (!openRef.current) return;
    const state = window.history.state as { dgWorkout?: boolean } | null;
    if (state?.dgWorkout) {
      window.history.back(); // popstate closes it
      return;
    }
    openRef.current = false;
    setOpen(false);
  }, []);

  return { open, openWorkout, closeWorkout };
}
