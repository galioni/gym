import 'package:flutter/material.dart';

import '../../domain/session_types.dart';

/// Shown instead of the day when the account has no sessions yet: asks for the first one (mirror of the web's
/// `NoSessionsEmptyState`). [onCreate] gets the trimmed name; an error result is shown inside the card.
class NoSessionsCard extends StatefulWidget {
  const NoSessionsCard({super.key, required this.onCreate, required this.onGenerateWithAi});

  final Future<SessionTypeResult> Function(String label) onCreate;
  final VoidCallback onGenerateWithAi;

  @override
  State<NoSessionsCard> createState() => _NoSessionsCardState();
}

class _NoSessionsCardState extends State<NoSessionsCard> {
  final _controller = TextEditingController();
  String? _error;
  bool _submitting = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final label = _controller.text.trim();
    if (label.isEmpty || _submitting) return;
    setState(() => _submitting = true);
    try {
      final result = await widget.onCreate(label);
      if (mounted) setState(() => _error = result.ok ? null : result.message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final canSubmit = _controller.text.trim().isNotEmpty && !_submitting;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Create your first session', style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text(
              'A session is a workout you repeat, like a training day. Name it, then add its exercises.',
              style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _controller,
              textInputAction: TextInputAction.done,
              decoration: const InputDecoration(labelText: 'Session name', hintText: 'e.g. Workout A, Run, Legs'),
              onChanged: (_) => setState(() => _error = null),
              onSubmitted: (_) => _submit(),
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Semantics(
                  liveRegion: true,
                  child: Text(_error!, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.error)),
                ),
              ),
            const SizedBox(height: 16),
            FilledButton(onPressed: canSubmit ? _submit : null, child: const Text('Create session')),
            const SizedBox(height: 4),
            TextButton(onPressed: widget.onGenerateWithAi, child: const Text('or generate a plan with AI')),
          ],
        ),
      ),
    );
  }
}
