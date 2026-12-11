import 'package:daily_grind/domain/defaults.dart';
import 'package:daily_grind/domain/rules.dart';
import 'package:daily_grind/domain/session_types.dart';
import 'package:daily_grind/domain/templates.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('no built-in sessions', () {
    test('a blank or missing session type is unassigned', () {
      expect(getValidSessionType('  '), 'unassigned');
      expect(getValidSessionType(null), unassignedSessionType);
      expect(getValidSessionType(' gym '), 'gym');
    });

    test('there are no templates by default', () {
      expect(noTemplates, isEmpty);
      expect(getSessionOptions(noTemplates), isEmpty);
    });

    test('options are sorted by label only; the label derives from the id', () {
      final options = getSessionOptions({
        'yoga': const TemplateData(label: 'Yoga flow'),
        'tennis': const TemplateData(),
        'gym': const TemplateData(),
        'rest': const TemplateData(label: 'Rest / Recovery'),
      });
      expect(options.map((o) => o.value), ['gym', 'rest', 'tennis', 'yoga']);
      expect(options.map((o) => o.label), ['Gym', 'Rest / Recovery', 'Tennis', 'Yoga flow']);
    });

    test('an empty day for a former built-in id has no rows', () {
      final d = createEmptyDay('2026-10-02', 'tennis');
      expect(d.warmup, isEmpty);
      expect(d.main, isEmpty);
    });

    test('the reserved id "unassigned" cannot be created or renamed to', () {
      final created = createSessionType(noTemplates, 'Unassigned');
      expect(created.ok, isFalse);
      expect(created.templates, isNull);

      final renamed = renameSessionType({'gym': const TemplateData()}, 'gym', ' Unassigned ');
      expect(renamed.ok, isFalse);
      expect(renamed.templates, isNull);
    });

    test('former built-in sections are not refilled when templates are sanitised', () {
      final t = sanitizeTemplates({'gym': {'warmup': [], 'main': []}});
      expect(t['gym']!.warmup, isEmpty);
      expect(t['gym']!.main, isEmpty);
    });
  });
}
