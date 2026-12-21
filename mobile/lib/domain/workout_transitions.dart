/// Pure changes to a day (port of `WorkoutStateTransitions.ts`). Each returns a new [DayData]; nothing is mutated.
library;

import 'defaults.dart';
import 'models.dart';
import 'rules.dart';
import 'set_rules.dart';
import 'templates.dart';

enum WorkoutSection { warmup, main }

DayData toggleItemInSection(DayData day, WorkoutSection section, String id, bool done) {
  List<WorkoutItem> toggle(List<WorkoutItem> items) => [for (final i in items) i.id == id ? i.copyWith(done: done) : i];
  return section == WorkoutSection.warmup ? day.copyWith(warmup: toggle(day.warmup)) : day.copyWith(main: toggle(day.main));
}

/// Logs one set of an item (see [logSet]); the item turns done once every planned set is.
DayData logSetInSection(DayData day, WorkoutSection section, String id, int index, double kg, num reps) {
  List<WorkoutItem> log(List<WorkoutItem> items) => [for (final i in items) i.id == id ? logSet(i, index, kg, reps) : i];
  return section == WorkoutSection.warmup ? day.copyWith(warmup: log(day.warmup)) : day.copyWith(main: log(day.main));
}

/// Undoes one logged set of an item (see [clearSet]).
DayData clearSetInSection(DayData day, WorkoutSection section, String id, int index) {
  List<WorkoutItem> clear(List<WorkoutItem> items) => [for (final i in items) i.id == id ? clearSet(i, index) : i];
  return section == WorkoutSection.warmup ? day.copyWith(warmup: clear(day.warmup)) : day.copyWith(main: clear(day.main));
}

/// Marks an item done without touching its sets (see [skipItem]).
DayData skipItemInSection(DayData day, WorkoutSection section, String id) {
  List<WorkoutItem> skip(List<WorkoutItem> items) => [for (final i in items) i.id == id ? skipItem(i) : i];
  return section == WorkoutSection.warmup ? day.copyWith(warmup: skip(day.warmup)) : day.copyWith(main: skip(day.main));
}

DayData deleteItemInSection(DayData day, WorkoutSection section, String id) {
  List<WorkoutItem> without(List<WorkoutItem> items) => [for (final i in items) if (i.id != id) i];
  return section == WorkoutSection.warmup ? day.copyWith(warmup: without(day.warmup)) : day.copyWith(main: without(day.main));
}

/// Switches the session and refills both sections from its template, keeping notes, weight and the check-in.
/// Timers restart, because they time the sections that were just replaced.
DayData resetSectionsFromTemplate(
  String date,
  String sessionType,
  DayData day, {
  Templates templates = noTemplates,
  IdGenerator idGen = generateId,
}) {
  final fresh = createEmptyDay(date, sessionType, templates: templates, idGen: idGen);
  return day.copyWith(
    sessionType: sessionType,
    warmup: fresh.warmup,
    main: fresh.main,
    warmupTimerMs: 0,
    mainTimerMs: 0,
  );
}

/// A blank day for [sessionType] (everything cleared except which session it is).
DayData clearDayKeepingSession(
  String date,
  String sessionType, {
  Templates templates = noTemplates,
  IdGenerator idGen = generateId,
}) =>
    createEmptyDay(date, sessionType, templates: templates, idGen: idGen);
