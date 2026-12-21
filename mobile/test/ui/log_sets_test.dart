import 'package:daily_grind/app/app_services.dart';
import 'package:daily_grind/domain/models.dart';
import 'package:daily_grind/domain/templates.dart';
import 'package:daily_grind/ui/dashboard/log_sets_sheet.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/app_harness.dart';

const today = '2026-10-03';

DayData day(String date, List<WorkoutItem> main) =>
    DayData(date: date, sessionType: 'gym', main: main);

Future<void> seed(AppServices s, List<DayData> days) async {
  await s.templateRepo.writeTemplates({
    'gym': const TemplateData(
      label: 'Gym',
      main: [TemplateRow(id: 'm', text: 'Bench press', target: '2x8-12')],
    ),
  });
  for (final d in days) {
    await s.workoutRepo.saveDay(d);
  }
}

void main() {
  uiTest(
    'logging every planned set in the sheet turns the item done and is stored',
    (tester) async {
      final h = await pumpDashboard(
        tester,
        seed: (s) => seed(s, [
          day(today, [
            const WorkoutItem(id: 'b', text: 'Bench press', target: '2x8-12'),
          ]),
        ]),
      );

      expect(find.text('Log sets  0/2'), findsOneWidget);
      await openSheet(tester);
      await tester.pumpAndSettle();
      expect(
        find
            .text('Last time:', skipOffstage: false, findRichText: false)
            .evaluate(),
        isEmpty,
      );

      // Set 1: 2 x 2.5 kg and 1 rep more, then done.
      await tester.tap(find.byTooltip('Increase Set 1 kg'));
      await tester.pump();
      await tester.tap(find.byTooltip('Increase Set 1 kg'));
      await tester.pump();
      await tester.tap(find.byTooltip('Increase Set 1 reps'));
      await tester.pump();
      await tester.tap(find.byTooltip('Done set 1'));
      await tester.pump();
      var item = h.services.tracker.currentDay.main.single;
      expect(item.sets![0], const SetLog(kg: 5, reps: 9, done: true));
      expect(item.done, isFalse);

      // Set 2 starts from the set before it.
      expect(find.text('9'), findsNWidgets(2));
      await tester.tap(find.byTooltip('Done set 2'));
      await tester.pump();
      item = h.services.tracker.currentDay.main.single;
      expect(item.sets![1], const SetLog(kg: 5, reps: 9, done: true));
      expect(item.done, isTrue);

      await tester.pump(const Duration(seconds: 1));
      final stored = (await h.stored())[today]!.main.single;
      expect(stored.done, isTrue);
      expect(stored.sets!.length, 2);
    },
  );

  uiTest('a logged set can be cleared again from the sheet', (tester) async {
    final h = await pumpDashboard(
      tester,
      seed: (s) => seed(s, [
        day(today, [
          const WorkoutItem(
            id: 'b',
            text: 'Bench press',
            target: '2x8-12',
            sets: [SetLog(kg: 40, reps: 8, done: true)],
          ),
        ]),
      ]),
    );
    final button = find.text('Log sets  1/2');
    await tester.scrollUntilVisible(
      button,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pumpAndSettle();
    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(find.byTooltip('Clear set 2'), findsNothing);
    await tester.tap(find.byTooltip('Clear set 1'));
    await tester.pump();
    final item = h.services.tracker.currentDay.main.single;
    expect(item.sets![0].done, isFalse);
    expect(find.byTooltip('Clear set 1'), findsNothing);
  });

  uiTest('shows what was done last time and starts from it', (tester) async {
    final h = await pumpDashboard(
      tester,
      seed: (s) => seed(s, [
        day('2026-09-26', [
          const WorkoutItem(
            id: 'p',
            text: 'bench  press',
            sets: [
              SetLog(kg: 60, reps: 8, done: true),
              SetLog(kg: 62.5, reps: 6, done: true),
            ],
            done: true,
          ),
        ]),
        day(today, [
          const WorkoutItem(id: 'b', text: 'Bench press', target: '2x8-12'),
        ]),
      ]),
    );

    await openSheet(tester);
    await tester.pumpAndSettle();
    expect(find.text('Last time: 60 kg x 8, 62.5 kg x 6'), findsOneWidget);
    expect(
      find.text('62.5'),
      findsOneWidget,
      reason: 'set 2 starts from last time set 2',
    );

    await tester.tap(find.byTooltip('Done set 1'));
    await tester.pump();
    expect(
      h.services.tracker.currentDay.main.single.sets![0],
      const SetLog(kg: 60, reps: 8, done: true),
    );
    await tester.pump(const Duration(seconds: 1));
  });

  uiTest(
    'skipping from the sheet finishes the item; the checkbox still toggles it',
    (tester) async {
      final h = await pumpDashboard(
        tester,
        seed: (s) => seed(s, [
          day(today, [
            const WorkoutItem(id: 'b', text: 'Bench press', target: '2x8-12'),
          ]),
        ]),
      );

      await tester.tap(find.text('Bench press'));
      await tester.pump();
      expect(h.services.tracker.currentDay.main.single.done, isTrue);
      await tester.tap(find.text('Bench press'));
      await tester.pump();
      expect(h.services.tracker.currentDay.main.single.done, isFalse);
      expect(h.services.tracker.currentDay.main.single.sets, isNull);

      await openSheet(tester);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Skip exercise'));
      await tester.pumpAndSettle();
      expect(h.services.tracker.currentDay.main.single.done, isTrue);
      expect(find.text('Log sets'), findsNothing, reason: 'sheet closed');
      await tester.pump(const Duration(seconds: 1));
    },
  );

  test('formatKg drops a trailing .0', () {
    expect(formatKg(60), '60');
    expect(formatKg(62.5), '62.5');
  });
}

Future<void> openSheet(WidgetTester tester) async {
  final button = find.text('Log sets  0/2');
  await tester.scrollUntilVisible(
    button,
    200,
    scrollable: find.byType(Scrollable).first,
  );
  await tester.pumpAndSettle();
  await tester.tap(button);
  await tester.pumpAndSettle();
}
