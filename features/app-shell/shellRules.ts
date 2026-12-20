import type { AppPage } from "../../components/TabBar";

/** The progress bar and Clear Day: on the desktop dashboard, and inside the full-screen workout on mobile. */
export function shouldShowStickyFooter(input: {
  page: AppPage;
  hasSessions: boolean;
  isMobile: boolean;
  inWorkout: boolean;
}): boolean {
  return input.page === "dashboard" && input.hasSessions && (!input.isMobile || input.inWorkout);
}
