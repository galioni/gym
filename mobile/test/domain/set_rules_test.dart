import 'package:daily_grind/domain/models.dart';
import 'package:daily_grind/domain/set_rules.dart';
import 'package:daily_grind/domain/workout_transitions.dart';
import 'package:flutter_test/flutter_test.dart';

WorkoutItem item({
  String? target = '3x8-12',
  List<SetLog>? sets,
  bool done = false,
  String text = 'Bench press',
}) => WorkoutItem(id: 'a', text: text, target: target, sets: sets, done: done);

const done60x8 = SetLog(kg: 60, reps: 8, done: true);

void main() {
  group('parsePlannedSets / repsFromTarget', () {
    test('reads the set count before the x, case and spacing free', () {
      expect(parsePlannedSets('3x8-12'), 3);
      expect(parsePlannedSets('4 x 6'), 4);
      expect(parsePlannedSets('5X5'), 5);
      expect(parsePlannedSets('  2\u00d710'), 2);
    });

    test('anything else counts as 3', () {
      for (final t in [null, '', '30 s', 'AMRAP', '0x8', 'x8']) {
        expect(parsePlannedSets(t), 3, reason: '$t');
      }
      expect(parsePlannedSets('99999999999999999999999x8'), greaterThan(20));
    });

    test('reps is the lower bound, 8 when missing or out of range', () {
      expect(repsFromTarget('3x8-12'), 8);
      expect(repsFromTarget('4 x 6'), 6);
      expect(repsFromTarget('3x15'), 15);
      for (final t in [null, '', '30 s', '3x0', '3x100']) {
        expect(repsFromTarget(t), 8, reason: '$t');
      }
    });
  });

  test(
    'normalizeExerciseKey lowercases, trims, collapses spaces and strips diacritics',
    () {
      expect(normalizeExerciseKey('  Supino   RETO '), 'supino reto');
      expect(
        normalizeExerciseKey('Agachamento Excêntrico'),
        'agachamento excentrico',
      );
      expect(normalizeExerciseKey('Pull\u00e7\u00e3o'), 'pullcao');
      expect(normalizeExerciseKey('e\u0301'), 'e', reason: 'decomposed accent');
    },
  );

  group('plannedSets', () {
    test('pads with empty sets up to the plan, never shrinks', () {
      expect(
        plannedSets(item()),
        List.filled(3, const SetLog(kg: 0, reps: 0, done: false)),
      );
      expect(plannedSets(item(sets: [done60x8])), [
        done60x8,
        const SetLog(kg: 0, reps: 0, done: false),
        const SetLog(kg: 0, reps: 0, done: false),
      ]);
      expect(
        plannedSets(
          item(target: '2x8', sets: [done60x8, done60x8, done60x8]),
        ).length,
        3,
      );
    });

    test('caps the plan at 20', () {
      expect(plannedSets(item(target: '50x5')).length, 20);
    });
  });

  group('findLastSets', () {
    DayData dayWith(
      String date,
      List<WorkoutItem> main, [
      List<WorkoutItem> warmup = const [],
    ]) => DayData(date: date, sessionType: 's', main: main, warmup: warmup);

    test(
      'is the most recent earlier day with done sets for the exercise, matched by normalised name',
      () {
        final data = {
          '2026-10-01': dayWith('2026-10-01', [
            item(
              text: 'bench press',
              sets: [const SetLog(kg: 50, reps: 10, done: true)],
            ),
          ]),
          '2026-10-05': dayWith('2026-10-05', [
            item(
              text: ' Bench  Press',
              sets: [done60x8, const SetLog(kg: 0, reps: 0, done: false)],
            ),
          ]),
          '2026-10-06': dayWith('2026-10-06', [item(text: 'Bench press')]),
          '2026-10-09': dayWith('2026-10-09', [
            item(
              text: 'Bench press',
              sets: [const SetLog(kg: 99, reps: 1, done: true)],
            ),
          ]),
        };
        expect(
          findLastSets(data, '2026-10-09', 'Bench press'),
          [done60x8],
          reason: 'strictly before, skips days without done sets',
        );
        expect(findLastSets(data, '2026-10-01', 'Bench press'), isNull);
        expect(findLastSets(data, '2026-10-09', 'Squat'), isNull);
      },
    );

    test('also looks in the warm-up', () {
      final data = {
        '2026-10-01': dayWith('2026-10-01', const [], [
          item(text: 'Bench press', sets: [done60x8]),
        ]),
      };
      expect(findLastSets(data, '2026-10-02', 'bench press'), [done60x8]);
    });
  });

  group('defaultsFor', () {
    const last = [
      SetLog(kg: 60, reps: 8, done: true),
      SetLog(kg: 62.5, reps: 6, done: true),
    ];

    test('own logged values first', () {
      final it = item(sets: [const SetLog(kg: 70, reps: 5, done: true)]);
      expect(defaultsFor(it, last, 0), (kg: 70.0, reps: 5));
    });

    test(
      'then last set today, last time same set, last time last set, then the target',
      () {
        expect(defaultsFor(item(), last, 1), (kg: 62.5, reps: 6));
        expect(defaultsFor(item(), last, 2), (kg: 62.5, reps: 6));
        expect(defaultsFor(item(sets: [done60x8]), null, 1), (
          kg: 60.0,
          reps: 8,
        ));
        expect(defaultsFor(item(target: '3x12'), null, 0), (kg: 0.0, reps: 12));
        expect(defaultsFor(item(), const [], 0), (kg: 0.0, reps: 8));
      },
    );

    test('a set logged earlier today beats last time, so a heavier first set carries over', () {
      final today = item(
        sets: [
          const SetLog(kg: 65, reps: 8, done: true),
          const SetLog(kg: 0, reps: 0, done: false),
          const SetLog(kg: 0, reps: 0, done: false),
        ],
      );
      const lastTime = [
        SetLog(kg: 60, reps: 8, done: true),
        SetLog(kg: 60, reps: 8, done: true),
        SetLog(kg: 60, reps: 8, done: true),
      ];
      expect(defaultsFor(today, lastTime, 1), (kg: 65.0, reps: 8));
      expect(defaultsFor(item(), lastTime, 0), (kg: 60.0, reps: 8));
    });

    test('a set that is not done ignores its own values', () {
      final it = item(sets: [const SetLog(kg: 70, reps: 5, done: false)]);
      expect(defaultsFor(it, null, 0), (kg: 0.0, reps: 8));
    });
  });

  group('normalizeExerciseKey', () {
    test('matches the web (NFD, strip combining marks, lowercase) for the same inputs', () {
      expect(normalizeExerciseKey('\u0141\u00f3d\u017a'), '\u0142odz');
      expect(normalizeExerciseKey('\u0130stanbul'), 'istanbul');
      expect(normalizeExerciseKey('\u015ei\u015fli \u011e\u00dc'), 'sisli gu');
      expect(normalizeExerciseKey('\u01farbol'), 'arbol');
      expect(normalizeExerciseKey('Supino  Reto'), 'supino reto');
      expect(normalizeExerciseKey('P\u00e3o de A\u00e7\u00facar'), 'pao de acucar');
      expect(normalizeExerciseKey('\u0110\u00e0n'), '\u0111an');
      expect(normalizeExerciseKey('\u1ee8ng'), 'ung');
      expect(normalizeExerciseKey('\u1e7c'), 'v');
      expect(normalizeExerciseKey('\u01c5'), '\u01c6');
      expect(normalizeExerciseKey('\u00d8'), '\u00f8');
      expect(normalizeExerciseKey('\u00df'), '\u00df');
      expect(normalizeExerciseKey('\u00f1and\u00fa'), 'nandu');
      expect(normalizeExerciseKey('\u00c1\u00c9\u00cd\u00d3\u00da'), 'aeiou');
    });
  });

  group('clearSet', () {
    test('undoes one set and reopens the item, keeping the numbers and the other sets', () {
      final logged = item(
        done: true,
        sets: [done60x8, done60x8, const SetLog(kg: 60, reps: 7, done: true)],
      );
      final cleared = clearSet(logged, 2);
      expect(cleared.done, isFalse);
      expect(cleared.sets, [
        done60x8,
        done60x8,
        const SetLog(kg: 60, reps: 7, done: false),
      ]);
    });

    test('ignores an index that does not exist and an item without sets', () {
      final logged = item(sets: [done60x8]);
      expect(identical(clearSet(logged, 5), logged), isTrue);
      final bare = item();
      expect(identical(clearSet(bare, 0), bare), isTrue);
    });
  });

  group('logSet', () {
    test(
      'marks that set done and the item done only after every planned set',
      () {
        var it = logSet(item(), 0, 60, 8);
        expect(it.sets![0], done60x8);
        expect(it.done, isFalse);
        it = logSet(it, 2, 60, 8);
        expect(it.done, isFalse);
        it = logSet(it, 1, 60, 8);
        expect(it.done, isTrue);
        expect(it.sets!.length, 3);
      },
    );

    test('clamps kg to 0..999 at 0.1 and reps to 0..99', () {
      expect(
        logSet(item(), 0, 1234, 500).sets![0],
        const SetLog(kg: 999, reps: 99, done: true),
      );
      expect(
        logSet(item(), 0, -5, -1).sets![0],
        const SetLog(kg: 0, reps: 0, done: true),
      );
      expect(
        logSet(item(), 0, 62.54, 8.4).sets![0],
        const SetLog(kg: 62.5, reps: 8, done: true),
      );
      expect(
        logSet(item(), 0, double.nan, double.nan).sets![0],
        const SetLog(kg: 0, reps: 0, done: true),
      );
    });

    test('an index outside 0..19 changes nothing', () {
      final it = item();
      expect(identical(logSet(it, -1, 60, 8), it), isTrue);
      expect(identical(logSet(it, 20, 60, 8), it), isTrue);
      expect(logSet(item(target: '50x5'), 19, 60, 8).sets!.length, 20);
    });

    test('an item already done stays done', () {
      expect(logSet(item(done: true), 0, 60, 8).done, isTrue);
    });
  });

  test('skipItem finishes the item and keeps its sets', () {
    final skipped = skipItem(item(sets: [done60x8]));
    expect(skipped.done, isTrue);
    expect(skipped.sets, [done60x8]);
  });

  group('serialisation', () {
    test(
      'an item without sets never gets a sets key, before or after toggling',
      () {
        final it = item();
        expect(it.toJson().containsKey('sets'), isFalse);
        expect(skipItem(it).toJson().containsKey('sets'), isFalse);
        expect(logSet(it, 0, 60, 8).toJson()['sets'], [
          done60x8.toJson(),
          ...List.filled(2, const SetLog(kg: 0, reps: 0, done: false).toJson()),
        ]);
      },
    );
  });

  group('transitions', () {
    final day = DayData(
      date: '2026-10-09',
      sessionType: 's',
      main: [item()],
      warmup: [WorkoutItem(id: 'w', text: 'Cat-cow')],
    );

    test('logSetInSection changes only the targeted item of the section', () {
      final out = logSetInSection(day, WorkoutSection.main, 'a', 0, 60, 8);
      expect(out.main.single.sets![0], done60x8);
      expect(out.warmup, day.warmup);
      expect(
        logSetInSection(
          day,
          WorkoutSection.main,
          'nope',
          0,
          60,
          8,
        ).main.single.sets,
        isNull,
      );
    });

    test('skipItemInSection marks done', () {
      expect(
        skipItemInSection(day, WorkoutSection.main, 'a').main.single.done,
        isTrue,
      );
      expect(
        skipItemInSection(day, WorkoutSection.warmup, 'w').warmup.single.done,
        isTrue,
      );
      expect(
        skipItemInSection(day, WorkoutSection.warmup, 'w').main.single.done,
        isFalse,
      );
    });
  });
}
