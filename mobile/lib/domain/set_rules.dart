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

// Letters that Unicode decomposes into a base letter plus combining marks (Latin-1, Latin Extended-A/B and Latin
// Extended Additional), mapped to the base letter: what NFD + stripping combining marks does on the web. Letters
// without a decomposition (ł, đ, ø, ß, ...) stay as they are on the web too. Generated from the JS engine's NFD.
const _stripMap = <String, String>{
  '\u00c0': 'A',
  '\u00c1': 'A',
  '\u00c2': 'A',
  '\u00c3': 'A',
  '\u00c4': 'A',
  '\u00c5': 'A',
  '\u00c7': 'C',
  '\u00c8': 'E',
  '\u00c9': 'E',
  '\u00ca': 'E',
  '\u00cb': 'E',
  '\u00cc': 'I',
  '\u00cd': 'I',
  '\u00ce': 'I',
  '\u00cf': 'I',
  '\u00d1': 'N',
  '\u00d2': 'O',
  '\u00d3': 'O',
  '\u00d4': 'O',
  '\u00d5': 'O',
  '\u00d6': 'O',
  '\u00d9': 'U',
  '\u00da': 'U',
  '\u00db': 'U',
  '\u00dc': 'U',
  '\u00dd': 'Y',
  '\u00e0': 'a',
  '\u00e1': 'a',
  '\u00e2': 'a',
  '\u00e3': 'a',
  '\u00e4': 'a',
  '\u00e5': 'a',
  '\u00e7': 'c',
  '\u00e8': 'e',
  '\u00e9': 'e',
  '\u00ea': 'e',
  '\u00eb': 'e',
  '\u00ec': 'i',
  '\u00ed': 'i',
  '\u00ee': 'i',
  '\u00ef': 'i',
  '\u00f1': 'n',
  '\u00f2': 'o',
  '\u00f3': 'o',
  '\u00f4': 'o',
  '\u00f5': 'o',
  '\u00f6': 'o',
  '\u00f9': 'u',
  '\u00fa': 'u',
  '\u00fb': 'u',
  '\u00fc': 'u',
  '\u00fd': 'y',
  '\u00ff': 'y',
  '\u0100': 'A',
  '\u0101': 'a',
  '\u0102': 'A',
  '\u0103': 'a',
  '\u0104': 'A',
  '\u0105': 'a',
  '\u0106': 'C',
  '\u0107': 'c',
  '\u0108': 'C',
  '\u0109': 'c',
  '\u010a': 'C',
  '\u010b': 'c',
  '\u010c': 'C',
  '\u010d': 'c',
  '\u010e': 'D',
  '\u010f': 'd',
  '\u0112': 'E',
  '\u0113': 'e',
  '\u0114': 'E',
  '\u0115': 'e',
  '\u0116': 'E',
  '\u0117': 'e',
  '\u0118': 'E',
  '\u0119': 'e',
  '\u011a': 'E',
  '\u011b': 'e',
  '\u011c': 'G',
  '\u011d': 'g',
  '\u011e': 'G',
  '\u011f': 'g',
  '\u0120': 'G',
  '\u0121': 'g',
  '\u0122': 'G',
  '\u0123': 'g',
  '\u0124': 'H',
  '\u0125': 'h',
  '\u0128': 'I',
  '\u0129': 'i',
  '\u012a': 'I',
  '\u012b': 'i',
  '\u012c': 'I',
  '\u012d': 'i',
  '\u012e': 'I',
  '\u012f': 'i',
  '\u0130': 'I',
  '\u0134': 'J',
  '\u0135': 'j',
  '\u0136': 'K',
  '\u0137': 'k',
  '\u0139': 'L',
  '\u013a': 'l',
  '\u013b': 'L',
  '\u013c': 'l',
  '\u013d': 'L',
  '\u013e': 'l',
  '\u0143': 'N',
  '\u0144': 'n',
  '\u0145': 'N',
  '\u0146': 'n',
  '\u0147': 'N',
  '\u0148': 'n',
  '\u014c': 'O',
  '\u014d': 'o',
  '\u014e': 'O',
  '\u014f': 'o',
  '\u0150': 'O',
  '\u0151': 'o',
  '\u0154': 'R',
  '\u0155': 'r',
  '\u0156': 'R',
  '\u0157': 'r',
  '\u0158': 'R',
  '\u0159': 'r',
  '\u015a': 'S',
  '\u015b': 's',
  '\u015c': 'S',
  '\u015d': 's',
  '\u015e': 'S',
  '\u015f': 's',
  '\u0160': 'S',
  '\u0161': 's',
  '\u0162': 'T',
  '\u0163': 't',
  '\u0164': 'T',
  '\u0165': 't',
  '\u0168': 'U',
  '\u0169': 'u',
  '\u016a': 'U',
  '\u016b': 'u',
  '\u016c': 'U',
  '\u016d': 'u',
  '\u016e': 'U',
  '\u016f': 'u',
  '\u0170': 'U',
  '\u0171': 'u',
  '\u0172': 'U',
  '\u0173': 'u',
  '\u0174': 'W',
  '\u0175': 'w',
  '\u0176': 'Y',
  '\u0177': 'y',
  '\u0178': 'Y',
  '\u0179': 'Z',
  '\u017a': 'z',
  '\u017b': 'Z',
  '\u017c': 'z',
  '\u017d': 'Z',
  '\u017e': 'z',
  '\u01a0': 'O',
  '\u01a1': 'o',
  '\u01af': 'U',
  '\u01b0': 'u',
  '\u01cd': 'A',
  '\u01ce': 'a',
  '\u01cf': 'I',
  '\u01d0': 'i',
  '\u01d1': 'O',
  '\u01d2': 'o',
  '\u01d3': 'U',
  '\u01d4': 'u',
  '\u01d5': 'U',
  '\u01d6': 'u',
  '\u01d7': 'U',
  '\u01d8': 'u',
  '\u01d9': 'U',
  '\u01da': 'u',
  '\u01db': 'U',
  '\u01dc': 'u',
  '\u01de': 'A',
  '\u01df': 'a',
  '\u01e0': 'A',
  '\u01e1': 'a',
  '\u01e2': 'Æ',
  '\u01e3': 'æ',
  '\u01e6': 'G',
  '\u01e7': 'g',
  '\u01e8': 'K',
  '\u01e9': 'k',
  '\u01ea': 'O',
  '\u01eb': 'o',
  '\u01ec': 'O',
  '\u01ed': 'o',
  '\u01ee': 'Ʒ',
  '\u01ef': 'ʒ',
  '\u01f0': 'j',
  '\u01f4': 'G',
  '\u01f5': 'g',
  '\u01f8': 'N',
  '\u01f9': 'n',
  '\u01fa': 'A',
  '\u01fb': 'a',
  '\u01fc': 'Æ',
  '\u01fd': 'æ',
  '\u01fe': 'Ø',
  '\u01ff': 'ø',
  '\u0200': 'A',
  '\u0201': 'a',
  '\u0202': 'A',
  '\u0203': 'a',
  '\u0204': 'E',
  '\u0205': 'e',
  '\u0206': 'E',
  '\u0207': 'e',
  '\u0208': 'I',
  '\u0209': 'i',
  '\u020a': 'I',
  '\u020b': 'i',
  '\u020c': 'O',
  '\u020d': 'o',
  '\u020e': 'O',
  '\u020f': 'o',
  '\u0210': 'R',
  '\u0211': 'r',
  '\u0212': 'R',
  '\u0213': 'r',
  '\u0214': 'U',
  '\u0215': 'u',
  '\u0216': 'U',
  '\u0217': 'u',
  '\u0218': 'S',
  '\u0219': 's',
  '\u021a': 'T',
  '\u021b': 't',
  '\u021e': 'H',
  '\u021f': 'h',
  '\u0226': 'A',
  '\u0227': 'a',
  '\u0228': 'E',
  '\u0229': 'e',
  '\u022a': 'O',
  '\u022b': 'o',
  '\u022c': 'O',
  '\u022d': 'o',
  '\u022e': 'O',
  '\u022f': 'o',
  '\u0230': 'O',
  '\u0231': 'o',
  '\u0232': 'Y',
  '\u0233': 'y',
  '\u1e00': 'A',
  '\u1e01': 'a',
  '\u1e02': 'B',
  '\u1e03': 'b',
  '\u1e04': 'B',
  '\u1e05': 'b',
  '\u1e06': 'B',
  '\u1e07': 'b',
  '\u1e08': 'C',
  '\u1e09': 'c',
  '\u1e0a': 'D',
  '\u1e0b': 'd',
  '\u1e0c': 'D',
  '\u1e0d': 'd',
  '\u1e0e': 'D',
  '\u1e0f': 'd',
  '\u1e10': 'D',
  '\u1e11': 'd',
  '\u1e12': 'D',
  '\u1e13': 'd',
  '\u1e14': 'E',
  '\u1e15': 'e',
  '\u1e16': 'E',
  '\u1e17': 'e',
  '\u1e18': 'E',
  '\u1e19': 'e',
  '\u1e1a': 'E',
  '\u1e1b': 'e',
  '\u1e1c': 'E',
  '\u1e1d': 'e',
  '\u1e1e': 'F',
  '\u1e1f': 'f',
  '\u1e20': 'G',
  '\u1e21': 'g',
  '\u1e22': 'H',
  '\u1e23': 'h',
  '\u1e24': 'H',
  '\u1e25': 'h',
  '\u1e26': 'H',
  '\u1e27': 'h',
  '\u1e28': 'H',
  '\u1e29': 'h',
  '\u1e2a': 'H',
  '\u1e2b': 'h',
  '\u1e2c': 'I',
  '\u1e2d': 'i',
  '\u1e2e': 'I',
  '\u1e2f': 'i',
  '\u1e30': 'K',
  '\u1e31': 'k',
  '\u1e32': 'K',
  '\u1e33': 'k',
  '\u1e34': 'K',
  '\u1e35': 'k',
  '\u1e36': 'L',
  '\u1e37': 'l',
  '\u1e38': 'L',
  '\u1e39': 'l',
  '\u1e3a': 'L',
  '\u1e3b': 'l',
  '\u1e3c': 'L',
  '\u1e3d': 'l',
  '\u1e3e': 'M',
  '\u1e3f': 'm',
  '\u1e40': 'M',
  '\u1e41': 'm',
  '\u1e42': 'M',
  '\u1e43': 'm',
  '\u1e44': 'N',
  '\u1e45': 'n',
  '\u1e46': 'N',
  '\u1e47': 'n',
  '\u1e48': 'N',
  '\u1e49': 'n',
  '\u1e4a': 'N',
  '\u1e4b': 'n',
  '\u1e4c': 'O',
  '\u1e4d': 'o',
  '\u1e4e': 'O',
  '\u1e4f': 'o',
  '\u1e50': 'O',
  '\u1e51': 'o',
  '\u1e52': 'O',
  '\u1e53': 'o',
  '\u1e54': 'P',
  '\u1e55': 'p',
  '\u1e56': 'P',
  '\u1e57': 'p',
  '\u1e58': 'R',
  '\u1e59': 'r',
  '\u1e5a': 'R',
  '\u1e5b': 'r',
  '\u1e5c': 'R',
  '\u1e5d': 'r',
  '\u1e5e': 'R',
  '\u1e5f': 'r',
  '\u1e60': 'S',
  '\u1e61': 's',
  '\u1e62': 'S',
  '\u1e63': 's',
  '\u1e64': 'S',
  '\u1e65': 's',
  '\u1e66': 'S',
  '\u1e67': 's',
  '\u1e68': 'S',
  '\u1e69': 's',
  '\u1e6a': 'T',
  '\u1e6b': 't',
  '\u1e6c': 'T',
  '\u1e6d': 't',
  '\u1e6e': 'T',
  '\u1e6f': 't',
  '\u1e70': 'T',
  '\u1e71': 't',
  '\u1e72': 'U',
  '\u1e73': 'u',
  '\u1e74': 'U',
  '\u1e75': 'u',
  '\u1e76': 'U',
  '\u1e77': 'u',
  '\u1e78': 'U',
  '\u1e79': 'u',
  '\u1e7a': 'U',
  '\u1e7b': 'u',
  '\u1e7c': 'V',
  '\u1e7d': 'v',
  '\u1e7e': 'V',
  '\u1e7f': 'v',
  '\u1e80': 'W',
  '\u1e81': 'w',
  '\u1e82': 'W',
  '\u1e83': 'w',
  '\u1e84': 'W',
  '\u1e85': 'w',
  '\u1e86': 'W',
  '\u1e87': 'w',
  '\u1e88': 'W',
  '\u1e89': 'w',
  '\u1e8a': 'X',
  '\u1e8b': 'x',
  '\u1e8c': 'X',
  '\u1e8d': 'x',
  '\u1e8e': 'Y',
  '\u1e8f': 'y',
  '\u1e90': 'Z',
  '\u1e91': 'z',
  '\u1e92': 'Z',
  '\u1e93': 'z',
  '\u1e94': 'Z',
  '\u1e95': 'z',
  '\u1e96': 'h',
  '\u1e97': 't',
  '\u1e98': 'w',
  '\u1e99': 'y',
  '\u1e9b': 'ſ',
  '\u1ea0': 'A',
  '\u1ea1': 'a',
  '\u1ea2': 'A',
  '\u1ea3': 'a',
  '\u1ea4': 'A',
  '\u1ea5': 'a',
  '\u1ea6': 'A',
  '\u1ea7': 'a',
  '\u1ea8': 'A',
  '\u1ea9': 'a',
  '\u1eaa': 'A',
  '\u1eab': 'a',
  '\u1eac': 'A',
  '\u1ead': 'a',
  '\u1eae': 'A',
  '\u1eaf': 'a',
  '\u1eb0': 'A',
  '\u1eb1': 'a',
  '\u1eb2': 'A',
  '\u1eb3': 'a',
  '\u1eb4': 'A',
  '\u1eb5': 'a',
  '\u1eb6': 'A',
  '\u1eb7': 'a',
  '\u1eb8': 'E',
  '\u1eb9': 'e',
  '\u1eba': 'E',
  '\u1ebb': 'e',
  '\u1ebc': 'E',
  '\u1ebd': 'e',
  '\u1ebe': 'E',
  '\u1ebf': 'e',
  '\u1ec0': 'E',
  '\u1ec1': 'e',
  '\u1ec2': 'E',
  '\u1ec3': 'e',
  '\u1ec4': 'E',
  '\u1ec5': 'e',
  '\u1ec6': 'E',
  '\u1ec7': 'e',
  '\u1ec8': 'I',
  '\u1ec9': 'i',
  '\u1eca': 'I',
  '\u1ecb': 'i',
  '\u1ecc': 'O',
  '\u1ecd': 'o',
  '\u1ece': 'O',
  '\u1ecf': 'o',
  '\u1ed0': 'O',
  '\u1ed1': 'o',
  '\u1ed2': 'O',
  '\u1ed3': 'o',
  '\u1ed4': 'O',
  '\u1ed5': 'o',
  '\u1ed6': 'O',
  '\u1ed7': 'o',
  '\u1ed8': 'O',
  '\u1ed9': 'o',
  '\u1eda': 'O',
  '\u1edb': 'o',
  '\u1edc': 'O',
  '\u1edd': 'o',
  '\u1ede': 'O',
  '\u1edf': 'o',
  '\u1ee0': 'O',
  '\u1ee1': 'o',
  '\u1ee2': 'O',
  '\u1ee3': 'o',
  '\u1ee4': 'U',
  '\u1ee5': 'u',
  '\u1ee6': 'U',
  '\u1ee7': 'u',
  '\u1ee8': 'U',
  '\u1ee9': 'u',
  '\u1eea': 'U',
  '\u1eeb': 'u',
  '\u1eec': 'U',
  '\u1eed': 'u',
  '\u1eee': 'U',
  '\u1eef': 'u',
  '\u1ef0': 'U',
  '\u1ef1': 'u',
  '\u1ef2': 'Y',
  '\u1ef3': 'y',
  '\u1ef4': 'Y',
  '\u1ef5': 'y',
  '\u1ef6': 'Y',
  '\u1ef7': 'y',
  '\u1ef8': 'Y',
  '\u1ef9': 'y',
};

/// Lowercase, trimmed, single-spaced and without diacritics, so "Supino  Reto" and "supino reto" match.
String normalizeExerciseKey(String text) {
  final b = StringBuffer();
  for (final r in text.runes) {
    if (r >= 0x300 && r <= 0x36f) continue; // already-decomposed combining mark
    final ch = String.fromCharCode(r);
    b.write((_stripMap[ch] ?? ch).toLowerCase());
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
