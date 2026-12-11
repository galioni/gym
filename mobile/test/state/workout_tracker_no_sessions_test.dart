import 'package:daily_grind/data/local_database.dart';
import 'package:daily_grind/data/sqlite_repositories.dart';
import 'package:daily_grind/domain/templates.dart';
import 'package:daily_grind/state/workout_tracker.dart';
import 'package:flutter_test/flutter_test.dart';

final now = DateTime(2026, 10, 3, 12);

void main() {
  late LocalDatabase db;
  late SqliteWorkoutDataRepository repo;
  var templates = <String, TemplateData>{};

  setUp(() {
    db = LocalDatabase.inMemory();
    repo = SqliteWorkoutDataRepository(db);
  });
  tearDown(() => db.close());

  Future<WorkoutTracker> loaded() async {
    final t = WorkoutTracker(store: repo, templates: () => templates, now: () => now);
    await t.load();
    return t;
  }

  test('with no sessions the unstored day is an unassigned placeholder', () async {
    templates = {};
    final t = await loaded();
    expect(t.currentDay.sessionType, 'unassigned');
    expect(t.currentDay.warmup, isEmpty);
    expect(t.currentDay.main, isEmpty);
    t.dispose();
  });

  test('with sessions the unstored day uses the first option by label', () async {
    templates = {
      'yoga': const TemplateData(label: 'Yoga flow', main: [TemplateRow(id: 'y', text: 'Flow')]),
      'run': const TemplateData(label: 'Easy run', main: [TemplateRow(id: 'r', text: 'Run 5k')]),
    };
    final t = await loaded();
    expect(t.currentDay.sessionType, 'run');
    expect(t.currentDay.main.single.text, 'Run 5k');
    t.dispose();
  });

  test('an edit on an unassigned placeholder day is not stored', () async {
    templates = {};
    final t = await loaded();
    t.updateDay((d) => d.copyWith(weight: '80'));
    await t.flush();
    expect(t.allData, isEmpty);
    expect(t.hasUnsavedChanges, isFalse);
    expect(await repo.readAll(), isEmpty);
    t.dispose();
  });

  test('a plan schedule does nothing while there are no sessions', () async {
    templates = {};
    final t = await loaded();
    // 2026-10-03 is a Saturday: index 5.
    t.applyScheduledSession(const Plan(id: 'p', label: 'P', sessionIds: [], schedule: {'5': 'ghost'}));
    await t.flush();
    expect(t.hasUnsavedChanges, isFalse);
    expect(t.allData, isEmpty);
    expect(await repo.readAll(), isEmpty);
    t.dispose();
  });

  test('choosing a session on the placeholder day stores it', () async {
    templates = {'run': const TemplateData(label: 'Easy run', main: [TemplateRow(id: 'r', text: 'Run 5k')])};
    final t = await loaded();
    t.changeSessionType('run');
    await t.flush();
    expect((await repo.readAll()).values.single.sessionType, 'run');
    t.dispose();
  });
}
