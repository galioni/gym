import { WorkoutItem } from "../../../types";
import { plannedSets } from "../../../application/workout/sets/setRules";

/** Index of the first item not done; the length when every item is (or the list is empty: 0). */
export function currentExerciseIndex(items: WorkoutItem[]): number {
  const index = items.findIndex((item) => !item.done);
  return index === -1 ? items.length : index;
}

/** First planned set not done; 0 when all are (the item was ticked by hand or is being redone). */
export function nextSetIndex(item: WorkoutItem): number {
  const index = plannedSets(item).findIndex((set) => !set.done);
  return index === -1 ? 0 : index;
}
