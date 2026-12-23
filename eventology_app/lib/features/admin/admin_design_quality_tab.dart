import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/theme/app_colors.dart';
import '../../services/design_api_service.dart';
import 'admin_widgets.dart';

/// Admin dashboard for Space Planner quality: deterministic golden-set
/// evaluation runs and user feedback summary. Read-only reporting UI.
class AdminDesignQualityTab extends StatefulWidget {
  final DesignApiService? apiService;

  const AdminDesignQualityTab({super.key, this.apiService});

  @override
  State<AdminDesignQualityTab> createState() => _AdminDesignQualityTabState();
}

class _AdminDesignQualityTabState extends State<AdminDesignQualityTab> {
  late final DesignApiService _api;
  bool _loading = true;
  bool _running = false;
  String? _error;
  Map<String, dynamic>? _run;
  Map<String, dynamic> _feedback = {};

  @override
  void initState() {
    super.initState();
    _api = widget.apiService ?? DesignApiService();
    _reload();
  }

  Future<void> _reload() async {
    if (mounted) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final results = await Future.wait<Map<String, dynamic>?>([
        _api.latestEvaluation(),
        _api.feedbackSummary(),
      ]);
      if (!mounted) return;
      setState(() {
        _run = results[0];
        _feedback = results[1] ?? <String, dynamic>{};
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _runEvaluation() async {
    if (_running) return;
    setState(() => _running = true);
    try {
      final run = await _api.runEvaluation();
      if (!mounted) return;
      setState(() {
        _run = run;
        _running = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Golden evaluation run completed.')),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _running = false);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return AdminErrorState(message: _error!, onRetry: _reload);
    }
    return RefreshIndicator(
      onRefresh: _reload,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Space Planner quality',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              OutlinedButton.icon(
                key: const Key('run_space_planner_evaluation_button'),
                onPressed: _running ? null : _runEvaluation,
                icon: _running
                    ? const SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.play_arrow_rounded, size: 17),
                label: Text(_running ? 'Running…' : 'Run evaluation'),
              ),
            ],
          ),
          const SizedBox(height: 12),
          _buildFeedbackCard(),
          const SizedBox(height: 12),
          _buildEvaluationCard(),
        ],
      ),
    );
  }

  Widget _buildFeedbackCard() {
    final total = (_feedback['total'] as num?)?.toInt() ?? 0;
    final byDecision = _feedback['byDecision'] is Map
        ? Map<String, dynamic>.from(_feedback['byDecision'] as Map)
        : <String, dynamic>{};
    final topTags = _feedback['topTags'] is List
        ? (_feedback['topTags'] as List).whereType<Map>().toList()
        : const <Map>[];
    final avg = _feedback['averageCritiqueScore'];
    return _card(
      title: 'User feedback',
      icon: Icons.rate_review_outlined,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            total == 0
                ? 'No plan feedback recorded yet.'
                : '$total feedback response(s) · avg critique ${avg ?? 'n/a'}',
            style: const TextStyle(color: AppColors.textPrimary, fontSize: 13),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _pill(
                'Accepted: ${byDecision['accepted'] ?? 0}',
                AppColors.success,
              ),
              _pill('Edited: ${byDecision['edited'] ?? 0}', AppColors.warning),
              _pill(
                'Rejected: ${byDecision['rejected'] ?? 0}',
                AppColors.error,
              ),
            ],
          ),
          if (topTags.isNotEmpty) ...[
            const SizedBox(height: 10),
            const Text(
              'Top feedback tags',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
            ),
            const SizedBox(height: 4),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: topTags.map((t) {
                return _pill(
                  '${t['tag'] ?? 'tag'} ×${t['count'] ?? 0}',
                  AppColors.info,
                );
              }).toList(),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildEvaluationCard() {
    final run = _run;
    if (run == null) {
      return _card(
        title: 'Golden-set evaluation',
        icon: Icons.fact_check_outlined,
        child: const Text(
          'No evaluation run has been recorded yet. Run the 9 deterministic golden scenarios to check layout generation quality.',
          style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
        ),
      );
    }
    final total = (run['total'] as num?)?.toInt() ?? 0;
    final passed = (run['passedCount'] as num?)?.toInt() ?? 0;
    final avgScore = (run['averageScore'] as num?)?.toInt() ?? 0;
    final allPassed = run['allPassed'] == true;
    final scenarios = run['scenarios'] is List
        ? (run['scenarios'] as List).whereType<Map>().toList()
        : const <Map>[];
    final clusters = run['failureClusters'] is List
        ? (run['failureClusters'] as List).whereType<Map>().toList()
        : const <Map>[];
    String runDate = '';
    final runAt = run['runAt']?.toString();
    if (runAt != null && runAt.isNotEmpty) {
      final parsed = DateTime.tryParse(runAt);
      if (parsed != null) {
        runDate = DateFormat.yMMMd().add_Hm().format(parsed.toLocal());
      }
    }
    return _card(
      title: 'Latest golden-set evaluation',
      icon: Icons.fact_check_outlined,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _pill(
                allPassed ? 'ALL PASSED' : '$passed / $total passed',
                allPassed ? AppColors.success : AppColors.warning,
              ),
              const SizedBox(width: 8),
              _pill('Avg score $avgScore', AppColors.info),
            ],
          ),
          if (runDate.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              'Run: $runDate',
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12,
              ),
            ),
          ],
          if (clusters.isNotEmpty) ...[
            const SizedBox(height: 10),
            const Text(
              'Failure clusters',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
            ),
            const SizedBox(height: 4),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: clusters
                  .map(
                    (c) => _pill(
                      '${c['check'] ?? 'check'} ×${c['count'] ?? 0}',
                      AppColors.error,
                    ),
                  )
                  .toList(),
            ),
          ],
          const SizedBox(height: 10),
          ...scenarios.map((s) {
            final passed = s['passed'] == true;
            final checks = s['checks'] is List
                ? (s['checks'] as List).whereType<Map>().toList()
                : const <Map>[];
            return Material(
              color: Colors.transparent,
              child: Theme(
                data: Theme.of(context)
                    .copyWith(dividerColor: Colors.transparent),
                child: ExpansionTile(
                  tilePadding: EdgeInsets.zero,
                  childrenPadding: const EdgeInsets.only(bottom: 6),
                  visualDensity: VisualDensity.compact,
                  title: Row(
                    children: [
                      Icon(
                        passed
                            ? Icons.check_circle_rounded
                            : Icons.error_outline_rounded,
                        size: 16,
                        color: passed ? AppColors.success : AppColors.error,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          '${s['label'] ?? s['id'] ?? 'Scenario'}',
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 12.5,
                          ),
                        ),
                      ),
                      Text(
                        '${s['score'] ?? 0}',
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                  children: [
                    ...checks.map(
                      (c) => Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(
                              c['passed'] == true
                                  ? Icons.check_rounded
                                  : Icons.close_rounded,
                              size: 14,
                              color: c['passed'] == true
                                  ? AppColors.success
                                  : AppColors.error,
                            ),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                '${c['name']}: ${c['detail']}',
                                style: const TextStyle(
                                  color: AppColors.textSecondary,
                                  fontSize: 11.8,
                                  height: 1.3,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            );
          }),
        ],
      ),
    );
  }

  Widget _card({
    required String title,
    required IconData icon,
    required Widget child,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 18, color: AppColors.primary),
              const SizedBox(width: 8),
              Text(
                title,
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          child,
        ],
      ),
    );
  }

  Widget _pill(String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: 0.4)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 11.5,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
