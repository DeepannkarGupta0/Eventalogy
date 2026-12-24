import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../services/plan_approval_api_service.dart';

/// Customer view of plans sent for the single admin approval, including the
/// number of inquiries dispatched after approval.
class MyPlanApprovalsScreen extends StatefulWidget {
  final PlanApprovalApiService? apiService;

  const MyPlanApprovalsScreen({super.key, this.apiService});

  @override
  State<MyPlanApprovalsScreen> createState() => _MyPlanApprovalsScreenState();
}

class _MyPlanApprovalsScreenState extends State<MyPlanApprovalsScreen> {
  late final PlanApprovalApiService _api;
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _approvals = const [];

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
      final items = await _api.listMyApprovals();
      if (!mounted) return;
      setState(() {
        _approvals = items;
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

  String _statusLabel(String status) {
    switch (status) {
      case 'approved':
        return 'Approved';
      case 'rejected':
        return 'Changes requested';
      default:
        return 'Waiting for admin review';
    }
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'approved':
        return const Color(0xFF22C55E);
      case 'rejected':
        return AppColors.error;
      default:
        return AppColors.primary;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.background,
        elevation: 0,
        scrolledUnderElevation: 0,
        title: const Text(
          'Plan approvals',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 18,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          _error!,
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: AppColors.textSecondary),
                        ),
                        const SizedBox(height: 12),
                        ElevatedButton(onPressed: _load, child: const Text('Retry')),
                      ],
                    ),
                  ),
                )
              : _approvals.isEmpty
                  ? const Center(
                      child: Padding(
                        padding: EdgeInsets.all(24),
                        child: Text(
                          'No plans sent for admin review yet. Build an AI plan and approve it to submit for review.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 14,
                            height: 1.45,
                          ),
                        ),
                      ),
                    )
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView.separated(
                        padding: const EdgeInsets.all(16),
                        itemCount: _approvals.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 12),
                        itemBuilder: (context, index) {
                          final item = _approvals[index];
                          final summary = item['planSummary'] is Map
                              ? Map<String, dynamic>.from(item['planSummary'] as Map)
                              : <String, dynamic>{};
                          final status = item['status']?.toString() ?? '';
                          final dispatched = item['dispatchedEnquiryIds'];
                          final count = dispatched is List ? dispatched.length : 0;
                          final candidates = item['candidates'];
                          final candidateCount =
                              candidates is List ? candidates.length : 0;
                          return Container(
                            padding: const EdgeInsets.all(14),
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
                                    Expanded(
                                      child: Text(
                                        summary['title']?.toString() ?? 'Event plan',
                                        style: const TextStyle(
                                          color: AppColors.textPrimary,
                                          fontSize: 15,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 8,
                                        vertical: 4,
                                      ),
                                      decoration: BoxDecoration(
                                        color: _statusColor(status).withValues(alpha: 0.14),
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Text(
                                        _statusLabel(status),
                                        style: TextStyle(
                                          color: _statusColor(status),
                                          fontSize: 11,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  [
                                    if ((summary['city'] ?? '').toString().isNotEmpty)
                                      summary['city'].toString(),
                                    if ((summary['dateStr'] ?? '').toString().isNotEmpty)
                                      summary['dateStr'].toString(),
                                    '$candidateCount matched partner(s)',
                                  ].join(' • '),
                                  style: const TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 12.5,
                                    height: 1.4,
                                  ),
                                ),
                                if (status == 'approved' && count > 0) ...[
                                  const SizedBox(height: 6),
                                  Text(
                                    '$count enquiry record(s) sent to venues and vendors.',
                                    style: const TextStyle(
                                      color: AppColors.textSecondary,
                                      fontSize: 12.5,
                                    ),
                                  ),
                                ],
                                if ((item['decisionReason'] ?? '').toString().isNotEmpty) ...[
                                  const SizedBox(height: 6),
                                  Text(
                                    'Admin note: ${item['decisionReason']}',
                                    style: const TextStyle(
                                      color: AppColors.textSecondary,
                                      fontSize: 12.5,
                                      height: 1.4,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          );
                        },
                      ),
                    ),
    );
  }
}
