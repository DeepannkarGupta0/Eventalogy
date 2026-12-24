import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../services/plan_approval_api_service.dart';
import 'admin_widgets.dart';

/// First-party analytics overview for website, web app and Android.
class AdminAnalyticsTab extends StatefulWidget {
  final PlanApprovalApiService? apiService;

  const AdminAnalyticsTab({super.key, this.apiService});

  @override
  State<AdminAnalyticsTab> createState() => _AdminAnalyticsTabState();
}

class _AdminAnalyticsTabState extends State<AdminAnalyticsTab> {
  late final PlanApprovalApiService _api;
  bool _loading = true;
  String? _error;
  int _days = 7;
  Map<String, dynamic> _summary = {};

  @override
  void initState() {
    super.initState();
    _api = widget.apiService ?? PlanApprovalApiService();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final summary = await _api.analyticsSummary(days: _days);
      if (!mounted) return;
      setState(() {
        _summary = summary;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString().replaceFirst('Exception: ', '');
        _loading = false;
      });
    }
  }

  List<Map<String, dynamic>> _listOf(dynamic value) {
    if (value is! List) return const [];
    return value
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Widget _kpi(String label, String value) {
    return Container(
      width: 160,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            value,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 22,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12,
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final header = Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
      child: Row(
        children: [
          const Expanded(
            child: Text(
              'First-party analytics (no third-party trackers)',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 15,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          DropdownButton<int>(
            value: _days,
            items: const [
              DropdownMenuItem(value: 7, child: Text('7 days')),
              DropdownMenuItem(value: 30, child: Text('30 days')),
              DropdownMenuItem(value: 90, child: Text('90 days')),
            ],
            onChanged: (value) {
              if (value == null) return;
              setState(() => _days = value);
              _load();
            },
          ),
          IconButton(
            tooltip: 'Refresh analytics',
            onPressed: _load,
            icon: const Icon(Icons.refresh_rounded),
          ),
        ],
      ),
    );

    if (_loading) {
      return Column(children: [
        header,
        const Expanded(child: Center(child: CircularProgressIndicator())),
      ]);
    }
    if (_error != null) {
      return Column(children: [
        header,
        Expanded(child: AdminErrorState(message: _error!, onRetry: _load)),
      ]);
    }

    final eventCounts = _summary['eventCounts'] is Map
        ? Map<String, dynamic>.from(_summary['eventCounts'] as Map)
        : <String, dynamic>{};
    final funnel = _summary['funnel'] is Map
        ? Map<String, dynamic>.from(_summary['funnel'] as Map)
        : <String, dynamic>{};
    final bySurface = _summary['bySurface'] is Map
        ? Map<String, dynamic>.from(_summary['bySurface'] as Map)
        : <String, dynamic>{};
    final topPages = _listOf(_summary['topPages']);
    final topEvents = _listOf(_summary['topEvents']);
    final daily = _listOf(_summary['daily']);

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.only(bottom: 24),
        children: [
          header,
          Padding(
            padding: const EdgeInsets.all(16),
            child: Wrap(
              spacing: 12,
              runSpacing: 12,
              children: [
                _kpi('Total events', '${_summary['totalEvents'] ?? 0}'),
                _kpi('Unique sessions', '${_summary['uniqueSessions'] ?? 0}'),
                _kpi('Page / screen views', '${_summary['pageViews'] ?? 0}'),
                for (final entry in bySurface.entries)
                  _kpi('Surface: ${entry.key}', '${entry.value}'),
              ],
            ),
          ),
          _sectionTitle('Planner funnel'),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Wrap(
              spacing: 12,
              runSpacing: 12,
              children: [
                _kpi('Plans started / generated', '${(eventCounts['plan_generated'] ?? 0)}'),
                _kpi('Submitted for review', '${funnel['plan_submitted'] ?? 0}'),
                _kpi('Approved by admin', '${funnel['plan_approved'] ?? 0}'),
                _kpi('Enquiries sent', '${funnel['enquiry_sent'] ?? 0}'),
                _kpi('Quotes received', '${funnel['quote_received'] ?? 0}'),
                _kpi('Bookings confirmed', '${funnel['booking_confirmed'] ?? 0}'),
              ],
            ),
          ),
          _sectionTitle('Top pages'),
          _rankList(topPages, 'page'),
          _sectionTitle('Top events'),
          _rankList(topEvents, 'event'),
          _sectionTitle('Daily activity'),
          if (daily.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 16),
              child: Text(
                'No analytics events recorded yet for this period.',
                style: TextStyle(color: AppColors.textSecondary, fontSize: 13),
              ),
            )
          else
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final day in daily.reversed.take(14))
                    Chip(
                      label: Text(
                        '${day['date']}: ${day['count']}',
                        style: const TextStyle(fontSize: 11),
                      ),
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _sectionTitle(String text) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 8),
      child: Text(
        text,
        style: const TextStyle(
          color: AppColors.textPrimary,
          fontSize: 15,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }

  Widget _rankList(List<Map<String, dynamic>> items, String keyLabel) {
    if (items.isEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Text(
          'No $keyLabel data yet.',
          style: const TextStyle(color: AppColors.textSecondary, fontSize: 13),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        children: [
          for (final item in items.take(10))
            Container(
              margin: const EdgeInsets.only(bottom: 6),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.glassBorder),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      '${item[keyLabel] ?? ''}',
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                      ),
                    ),
                  ),
                  Text(
                    '${item['count'] ?? 0}',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
