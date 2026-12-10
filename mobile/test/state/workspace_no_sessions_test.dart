import 'package:daily_grind/data/local_database.dart';
import 'package:daily_grind/data/sqlite_repositories.dart';
import 'package:daily_grind/state/workspace.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('nothing stored: the workspace has no sessions, and creating the first one works', () async {
    final db = LocalDatabase.inMemory();
    final ws = Workspace(templates: SqliteTemplateRepository(db), plans: SqlitePlansRepository(db));
    expect(ws.templates, isEmpty);
    await ws.load();
    expect(ws.isLoaded, isTrue);
    expect(ws.templates, isEmpty);
    expect(ws.allSessionOptions, isEmpty);
    final result = await ws.addSessionType('Workout A');
    expect(result.ok, isTrue);
    expect(ws.allSessionOptions.map((o) => o.label), ['Workout A']);
    ws.dispose();
    db.close();
  });
}
