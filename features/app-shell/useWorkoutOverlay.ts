import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Full-screen workout view on mobile. Opening pushes one history entry so the browser or PWA back gesture
 * closes the view instead of leaving the app. The open state lives in memory only: a reload lands on Today.
 */
export type WorkoutMode = "guided" | "checklist";

export function useWorkoutOverlay(): {
  open: boolean;
  mode: WorkoutMode;
  setMode: (mode: WorkoutMode) => void;
  openWorkout: () => void;
  closeWorkout: () => void;
} {
  const [open, setOpen] = useState(false);
  // Every opening starts guided; the choice is not kept in history, so back still closes the whole view.
  const [mode, setMode] = useState<WorkoutMode>("guided");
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
    setMode("guided");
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

  return { open, mode, setMode, openWorkout, closeWorkout };
}
