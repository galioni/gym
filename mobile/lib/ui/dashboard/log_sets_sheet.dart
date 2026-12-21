import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../domain/models.dart';
import '../../domain/set_rules.dart';
import '../../domain/workout_transitions.dart';
import '../../state/workout_tracker.dart';

const _kgStep = 2.5;

/// "60", "62.5": no trailing ".0".
String formatKg(double kg) =>
    kg == kg.roundToDouble() ? kg.toStringAsFixed(0) : kg.toStringAsFixed(1);

/// "60 kg x 8, 62.5 kg x 6" for the "Last time" hint.
String describeSets(List<SetLog> sets) =>
    sets.map((s) => '${formatKg(s.kg)} kg x ${s.reps}').join(', ');

/// Opens the "Log sets" bottom sheet for one main-session item. It reads the item from [tracker] while open, so a logged
/// set shows as done at once.
Future<void> showLogSetsSheet(
  BuildContext context, {
  required WorkoutTracker tracker,
  required WorkoutSection section,
  required String itemId,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (_) =>
        LogSetsSheet(tracker: tracker, section: section, itemId: itemId),
  );
}

class LogSetsSheet extends StatefulWidget {
  const LogSetsSheet({
    super.key,
    required this.tracker,
    required this.section,
    required this.itemId,
  });

  final WorkoutTracker tracker;
  final WorkoutSection section;
  final String itemId;

  @override
  State<LogSetsSheet> createState() => _LogSetsSheetState();
}

class _LogSetsSheetState extends State<LogSetsSheet> {
  /// Values the user changed with the steppers; anything else shows [defaultsFor].
  final _edits = <int, SetValues>{};

  WorkoutItem? _find() {
    final day = widget.tracker.currentDay;
    final items = widget.section == WorkoutSection.warmup
        ? day.warmup
        : day.main;
    return items.where((i) => i.id == widget.itemId).firstOrNull;
  }

  void _log(int index, SetValues v) {
    HapticFeedback.lightImpact();
    widget.tracker.logSet(widget.section, widget.itemId, index, v.kg, v.reps);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.tracker,
      builder: (context, _) {
        final item = _find();
        if (item == null) return const SizedBox.shrink();
        final theme = Theme.of(context);
        final scheme = theme.colorScheme;
        final tracker = widget.tracker;
        final last = findLastSets(
          tracker.allData,
          tracker.currentDate,
          item.text,
        );
        final sets = plannedSets(item);
        return SafeArea(
          child: SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(
              20,
              0,
              20,
              16 + MediaQuery.of(context).viewInsets.bottom,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Log sets',
                  style: theme.textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  [
                    item.text,
                    if (item.target != null && item.target!.isNotEmpty)
                      item.target!,
                  ].join(' - '),
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
                ),
                if (last != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      'Last time: ${describeSets(last)}',
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: scheme.tertiary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                const SizedBox(height: 12),
                for (var i = 0; i < sets.length; i++)
                  _SetRow(
                    key: ValueKey('set-row-$i'),
                    index: i,
                    done: sets[i].done,
                    values: _edits[i] ?? defaultsFor(item, last, i),
                    onChanged: (v) => setState(() => _edits[i] = v),
                    onLog: (v) => _log(i, v),
                    onClear: () {
                      widget.tracker.clearSet(widget.section, widget.itemId, i);
                      setState(() => _edits.remove(i));
                    },
                  ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    TextButton(
                      onPressed: item.done
                          ? null
                          : () {
                              tracker.skipItem(widget.section, widget.itemId);
                              Navigator.of(context).maybePop();
                            },
                      child: const Text('Skip exercise'),
                    ),
                    const Spacer(),
                    FilledButton(
                      onPressed: () => Navigator.of(context).maybePop(),
                      child: const Text('Close'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _SetRow extends StatelessWidget {
  const _SetRow({
    super.key,
    required this.index,
    required this.done,
    required this.values,
    required this.onChanged,
    required this.onLog,
    required this.onClear,
  });

  final int index;
  final bool done;
  final SetValues values;
  final ValueChanged<SetValues> onChanged;
  final ValueChanged<SetValues> onLog;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final n = index + 1;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          SizedBox(
            width: 28,
            child: Text(
              '$n',
              style: TextStyle(
                fontWeight: FontWeight.w700,
                color: scheme.onSurfaceVariant,
              ),
            ),
          ),
          Expanded(
            child: _Stepper(
              label: 'kg',
              semanticName: 'Set $n kg',
              text: formatKg(values.kg),
              onMinus: () => onChanged((
                kg: (values.kg - _kgStep).clamp(0, maxKg.toDouble()).toDouble(),
                reps: values.reps,
              )),
              onPlus: () => onChanged((
                kg: (values.kg + _kgStep).clamp(0, maxKg.toDouble()).toDouble(),
                reps: values.reps,
              )),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: _Stepper(
              label: 'reps',
              semanticName: 'Set $n reps',
              text: '${values.reps}',
              onMinus: () => onChanged((
                kg: values.kg,
                reps: (values.reps - 1).clamp(0, maxReps),
              )),
              onPlus: () => onChanged((
                kg: values.kg,
                reps: (values.reps + 1).clamp(0, maxReps),
              )),
            ),
          ),
          if (done)
            IconButton(
              tooltip: 'Clear set $n',
              visualDensity: VisualDensity.compact,
              iconSize: 20,
              icon: const Icon(Icons.undo),
              onPressed: onClear,
            ),
          IconButton(
            tooltip: 'Done set $n',
            visualDensity: VisualDensity.compact,
            isSelected: done,
            icon: const Icon(Icons.check_circle_outline),
            selectedIcon: Icon(Icons.check_circle, color: scheme.primary),
            onPressed: () => onLog(values),
          ),
        ],
      ),
    );
  }
}

class _Stepper extends StatelessWidget {
  const _Stepper({
    required this.label,
    required this.semanticName,
    required this.text,
    required this.onMinus,
    required this.onPlus,
  });

  final String label;
  final String semanticName;
  final String text;
  final VoidCallback onMinus;
  final VoidCallback onPlus;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        IconButton(
          tooltip: 'Decrease $semanticName',
          visualDensity: VisualDensity.compact,
          icon: const Icon(Icons.remove),
          onPressed: onMinus,
        ),
        Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              text,
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            Text(
              label,
              style: theme.textTheme.labelSmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
        IconButton(
          tooltip: 'Increase $semanticName',
          visualDensity: VisualDensity.compact,
          icon: const Icon(Icons.add),
          onPressed: onPlus,
        ),
      ],
    );
  }
}
