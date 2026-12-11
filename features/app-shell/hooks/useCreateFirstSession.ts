import { useCallback } from "react";
import { CreateSessionTypeResult } from "../../../application/workout/sessionTypes/sessionTypeRules";
import { toLocalDateKey } from "../../../utils";

interface UseCreateFirstSessionArgs {
  addSessionType: (label: string) => Promise<CreateSessionTypeResult>;
  setCurrentDate: (date: string) => void;
}

/**
 * Creates the account's first session and moves to today. It deliberately does not assign the new session to the
 * selected day: that day may already be stored (for example an orphan day opened from History) and must not be
 * overwritten. With one session, an unstored day resolves to it on its own.
 */
export function useCreateFirstSession({ addSessionType, setCurrentDate }: UseCreateFirstSessionArgs) {
  return useCallback(
    async (label: string): Promise<CreateSessionTypeResult> => {
      const result = await addSessionType(label);
      if (result.status === "success") setCurrentDate(toLocalDateKey(new Date()));
      return result;
    },
    [addSessionType, setCurrentDate]
  );
}
