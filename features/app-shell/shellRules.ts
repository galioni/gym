import type { AppPage } from "../../components/TabBar";

/** The progress bar and Clear Day: on the desktop dashboard, and inside the full-screen checklist workout on mobile. */
export function shouldShowStickyFooter(input: {
  page: AppPage;
  hasSessions: boolean;
  isMobile: boolean;
  inWorkout: boolean;
  mode?: "guided" | "checklist";
}): boolean {
  return (
    input.page === "dashboard" && input.hasSessions && (!input.isMobile || (input.inWorkout && input.mode === "checklist"))
  );
}
