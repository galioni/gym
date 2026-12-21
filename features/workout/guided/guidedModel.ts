import { WorkoutItem } from "../../../types";
import { plannedSets } from "../../../application/workout/sets/setRules";

/** Index of the first item not done; the length when every item is (or the list is empty: 0). */
export function currentExerciseIndex(items: WorkoutItem[]): number {
  const index = items.findIndex((item) => !item.done);
  return index === -1 ? items.length : index;
}

/**
 * First planned set not done. When every set is done (an exercise unticked to correct it) it is the last set, so one
 * "Complete set" re-confirms or edits that set and finishes the item instead of overwriting set 1 and moving on.
 */
export function nextSetIndex(item: WorkoutItem): number {
  const sets = plannedSets(item);
  const index = sets.findIndex((set) => !set.done);
  return index === -1 ? sets.length - 1 : index;
}
