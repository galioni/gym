import 'package:daily_grind/domain/session_types.dart';
import 'package:daily_grind/ui/dashboard/no_sessions_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Future<void> pump(
  WidgetTester tester, {
  Future<SessionTypeResult> Function(String label)? onCreate,
  VoidCallback? onGenerateWithAi,
}) =>
    tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: NoSessionsCard(
          onCreate: onCreate ?? (_) async => const SessionTypeResult(RuleStatus.success, 'ok'),
          onGenerateWithAi: onGenerateWithAi ?? () {},
        ),
      ),
    ));

void main() {
  testWidgets('shows the invitation copy', (tester) async {
    await pump(tester);
    expect(find.text('Create your first session'), findsOneWidget);
    expect(find.text('e.g. Workout A, Run, Legs'), findsOneWidget);
    expect(find.text('Create session'), findsOneWidget);
    expect(find.text('or generate a plan with AI'), findsOneWidget);
  });

  testWidgets('the button is disabled until a name is typed', (tester) async {
    await pump(tester);
    expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Create session')).onPressed, isNull);
    await tester.enterText(find.byType(TextField), '   ');
    await tester.pump();
    expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Create session')).onPressed, isNull);
  });

  testWidgets('creates with the trimmed name', (tester) async {
    final created = <String>[];
    await pump(tester, onCreate: (label) async {
      created.add(label);
      return const SessionTypeResult(RuleStatus.success, 'ok');
    });
    await tester.enterText(find.byType(TextField), '  Workout A  ');
    await tester.pump();
    await tester.tap(find.text('Create session'));
    await tester.pumpAndSettle();
    expect(created, ['Workout A']);
  });

  testWidgets('shows the error inside the card and clears it when typing again', (tester) async {
    await pump(tester, onCreate: (_) async => const SessionTypeResult(RuleStatus.error, 'Session type "Run" already exists.'));
    await tester.enterText(find.byType(TextField), 'Run');
    await tester.pump();
    await tester.tap(find.text('Create session'));
    await tester.pumpAndSettle();
    expect(find.text('Session type "Run" already exists.'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'Run 2');
    await tester.pump();
    expect(find.text('Session type "Run" already exists.'), findsNothing);
  });

  testWidgets('the AI link calls back', (tester) async {
    var called = 0;
    await pump(tester, onGenerateWithAi: () => called++);
    await tester.tap(find.text('or generate a plan with AI'));
    expect(called, 1);
  });
}
