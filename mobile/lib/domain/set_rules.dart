/// Port of the web app's per-set logging rules (`application/workout/sets/setRules.ts` and `setLimits.ts`).
/// Pure functions over [WorkoutItem]; an item that never had sets keeps serialising without a `sets` key.
library;

import 'models.dart';

const _defaultSets = 3;
const _defaultReps = 8;

/// Values of one set as shown in the steppers.
typedef SetValues = ({double kg, int reps});

final _plannedRe = RegExp('^\\s*(\\d+)\\s*[x\u00d7]', caseSensitive: false);
final _repsRe = RegExp('[x\u00d7]\\s*(\\d+)', caseSensitive: false);

// Larger than any limit; stands in for digit runs too long for an int.
const _huge = 1 << 52;

int _digits(String s) => int.tryParse(s) ?? _huge;

/// Planned sets from a target such as "3x8-12" or "4 x 6". Anything else ("30 s", "AMRAP", empty) counts as 3.
int parsePlannedSets(String? target) {
  final m = _plannedRe.firstMatch(target ?? '');
  final sets = m != null ? _digits(m.group(1)!) : _defaultSets;
  return sets > 0 ? sets : _defaultSets;
}

/// Lower rep bound of "3x8-12" (8); 8 when the target has no reps part.
int repsFromTarget(String? target) {
  final m = _repsRe.firstMatch(target ?? '');
  final reps = m != null ? _digits(m.group(1)!) : _defaultReps;
  return reps > 0 && reps <= maxReps ? reps : _defaultReps;
}

// Latin letters with diacritics mapped to their plain letter (what NFD + stripping combining marks does on the web).
const _stripPairs = <String, String>{
  'a': '\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5\u0101\u0103\u0105',
  'c': '\u00e7\u0107\u010d',
  'd': '\u010f',
  'e': '\u00e8\u00e9\u00ea\u00eb\u0113\u0119\u011b',
  'i': '\u00ec\u00ed\u00ee\u00ef\u012b',
  'l': '\u0142',
  'n': '\u00f1\u0144\u0148',
  'o': '\u00f2\u00f3\u00f4\u00f5\u00f6\u014d\u0151',
  'r': '\u0159',
  's': '\u015b\u0161',
  't': '\u0165',
  'u': '\u00f9\u00fa\u00fb\u00fc\u016b\u016f\u0171',
  'y': '\u00fd\u00ff',
  'z': '\u017a\u017c\u017e',
};

final Map<String, String> _stripMap = {
  for (final e in _stripPairs.entries)
    for (final ch in e.value.split('')) ch: e.key,
};

/// Lowercase, trimmed, single-spaced and without diacritics, so "Supino  Reto" and "supino reto" match.
String normalizeExerciseKey(String text) {
  final b = StringBuffer();
  for (final r in text.runes) {
    if (r >= 0x300 && r <= 0x36f) continue; // already-decomposed combining mark
    final lower = String.fromCharCode(r).toLowerCase();
    b.write(_stripMap[lower] ?? lower);
  }
  return b.toString().trim().replaceAll(RegExp(r'\s+'), ' ');
}

SetLog _emptySet() => const SetLog(kg: 0, reps: 0, done: false);

int _plannedCount(WorkoutItem item) =>
    parsePlannedSets(item.target).clamp(0, maxSetsPerItem);

/// The item's sets padded with empty ones up to the planned count (never shrinks).
List<SetLog> plannedSets(WorkoutItem item) {
  final sets = [...?item.sets];
  final planned = _plannedCount(item);
  while (sets.length < planned) {
    sets.add(_emptySet());
  }
  return sets;
}

/// Done sets of the most recent day strictly before [beforeDate] that logged any for this exercise.
List<SetLog>? findLastSets(
  Map<String, DayData> allData,
  String beforeDate,
  String text,
) {
  final key = normalizeExerciseKey(text);
  final dates = allData.keys.where((d) => d.compareTo(beforeDate) < 0).toList()
    ..sort((a, b) => b.compareTo(a));
  for (final date in dates) {
    final day = allData[date]!;
    for (final entry in [...day.main, ...day.warmup]) {
      if (normalizeExerciseKey(entry.text) != key) continue;
      final done = (entry.sets ?? const <SetLog>[])
          .where((s) => s.done)
          .toList();
      if (done.isNotEmpty) return done;
    }
  }
  return null;
}

/// Starting stepper values for a set: the set's own values when already logged, else the last set done today (so a
/// heavier first set carries over), else last time's same set, last time's last set, then the target.
SetValues defaultsFor(WorkoutItem item, List<SetLog>? last, int setIndex) {
  SetValues? pick(SetLog? s) => s == null ? null : (kg: s.kg, reps: s.reps);
  SetLog? at(List<SetLog>? l, int i) =>
      l != null && i >= 0 && i < l.length ? l[i] : null;
  final sets = item.sets;
  final logged = [...?sets?.where((s) => s.done)];
  final own = at(sets, setIndex);
  return (own != null && own.done ? pick(own) : null) ??
      pick(logged.isEmpty ? null : logged.last) ??
      pick(at(last, setIndex)) ??
      pick(at(last, (last?.length ?? 0) - 1)) ??
      (kg: 0.0, reps: repsFromTarget(item.target));
}

double _clampKg(double v) =>
    v.isNaN ? 0 : (v.clamp(0, maxKg.toDouble()) * 10).round() / 10;

int _clampReps(num v) => v.isNaN ? 0 : v.clamp(0, maxReps).round();

/// Records one set as done; the item turns done once every planned set is. An index outside 0..19 changes nothing.
WorkoutItem logSet(WorkoutItem item, int index, double kg, num reps) {
  if (index < 0 || index >= maxSetsPerItem) return item;
  final sets = plannedSets(item);
  while (sets.length <= index) {
    sets.add(_emptySet());
  }
  sets[index] = SetLog(kg: _clampKg(kg), reps: _clampReps(reps), done: true);
  final allDone = sets.take(_plannedCount(item)).every((s) => s.done);
  return item.copyWith(sets: sets, done: item.done || allDone);
}

/// Undoes one logged set and reopens the item; the set keeps its numbers. An index that does not exist changes nothing.
WorkoutItem clearSet(WorkoutItem item, int index) {
  final sets = item.sets;
  if (sets == null || index < 0 || index >= sets.length) return item;
  final next = [...sets];
  next[index] = SetLog(kg: next[index].kg, reps: next[index].reps, done: false);
  return item.copyWith(sets: next, done: false);
}

/// Skipping finishes the item without touching what was logged.
WorkoutItem skipItem(WorkoutItem item) => item.copyWith(done: true);
