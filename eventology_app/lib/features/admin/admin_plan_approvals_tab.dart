import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../services/plan_approval_api_service.dart';
import 'admin_widgets.dart';

/// Admin queue for the single approval that approves an AI plan and dispatches
/// its enquiries to the matched venues and vendors. Nothing reaches a partner
/// until the admin approves here.
class AdminPlanApprovalsTab extends StatefulWidget {
  final PlanApprovalApiService? apiService;

  const AdminPlanApprovalsTab({super.key, this.apiService});

  @override
  State<AdminPlanApprovalsTab> createState() => _AdminPlanApprovalsTabState();
}

class _AdminPlanApprovalsTabState extends State<AdminPlanApprovalsTab> {
  late final PlanApprovalApiService _api;
  bool _loading = true;
  bool _acting = false;
  String? _error;
  List<Map<String, dynamic>> _items = const [];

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
      final items = await _api.listApprovalsForAdmin();
      if (!mounted) return;
      setState(() {
        _items = items;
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

  Future<void> _approve(Map<String, dynamic> item) async {
    final approvalId = item['approvalId']?.toString() ?? '';
    if (approvalId.isEmpty) return;
    final candidates = item['candidates'];
    final count = candidates is List ? candidates.length : 0;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        title: const Text('Approve plan and send enquiries?'),
        content: Text(
          'This approves the plan and sends $count enquiry record(s) to the matched venues and vendors plus notifications.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.black,
            ),
            child: const Text('Approve & send'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    setState(() => _acting = true);
    try {
      final updated = await _api.approvePlan(approvalId);
      if (!mounted) return;
      setState(() {
        _items = _items
            .map((e) => e['approvalId'] == approvalId ? updated : e)
            .toList();
        _acting = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Plan approved. ${(updated['dispatchedEnquiryIds'] as List?)?.length ?? 0} enquiry record(s) sent.',
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _acting = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  Future<void> _reject(Map<String, dynamic> item) async {
    final approvalId = item['approvalId']?.toString() ?? '';
    if (approvalId.isEmpty) return;
    final controller = TextEditingController();
    final reason = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        title: const Text('Request changes'),
        content: TextField(
          controller: controller,
          decoration: const InputDecoration(
            labelText: 'What should the customer change?',
          ),
          maxLines: 3,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, controller.text.trim()),
            child: const Text('Send back'),
          ),
        ],
      ),
    );
    if (reason == null) return;

    setState(() => _acting = true);
    try {
      final updated = await _api.rejectPlan(approvalId, reason: reason);
      if (!mounted) return;
      setState(() {
        _items = _items
            .map((e) => e['approvalId'] == approvalId ? updated : e)
            .toList();
        _acting = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _acting = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return AdminErrorState(message: _error!, onRetry: _load);
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: _items.isEmpty
          ? ListView(
              padding: const EdgeInsets.all(24),
              children: const [
                Text(
                  'No plans waiting for approval.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: AppColors.textSecondary),
                ),
              ],
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 12),
              itemBuilder: (context, index) => _buildCard(_items[index]),
            ),
    );
  }

  Widget _buildCard(Map<String, dynamic> item) {
    final status = item['status']?.toString() ?? '';
    final summary = item['planSummary'] is Map
        ? Map<String, dynamic>.from(item['planSummary'] as Map)
        : <String, dynamic>{};
    final candidates = item['candidates'] is List
        ? (item['candidates'] as List)
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList()
        : <Map<String, dynamic>>[];
    final pending = status == 'pending_admin_approval';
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
              Expanded(
                child: Text(
                  summary['title']?.toString() ?? 'Event plan',
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              Chip(
                label: Text(
                  status == 'pending_admin_approval'
                      ? 'Pending'
                      : status == 'approved'
                          ? 'Approved'
                          : 'Rejected',
                  style: const TextStyle(fontSize: 11),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            [
              if ((summary['eventType'] ?? '').toString().isNotEmpty)
                summary['eventType'].toString(),
              if ((summary['city'] ?? '').toString().isNotEmpty)
                summary['city'].toString(),
              if ((summary['dateStr'] ?? '').toString().isNotEmpty)
                summary['dateStr'].toString(),
              if (summary['guestCount'] != null)
                '${summary['guestCount']} guests',
              if (summary['estimatedCost'] != null)
                'Est. ₹${summary['estimatedCost']}',
            ].join(' • '),
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13,
              height: 1.4,
            ),
          ),
          if ((item['note'] ?? '').toString().isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              'Customer note: ${item['note']}',
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
                height: 1.4,
              ),
            ),
          ],
          const SizedBox(height: 10),
          const Text(
            'Matched venues / vendors',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          for (final c in candidates)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text(
                '• ${c['type'] == 'venue' ? 'Venue' : 'Vendor'}: ${c['name'] ?? c['entityId']}'
                '${(c['city'] ?? '').toString().isNotEmpty ? ' (${c['city']})' : ''}',
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12.5,
                ),
              ),
            ),
          if (pending) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                ElevatedButton.icon(
                  onPressed: _acting ? null : () => _approve(item),
                  icon: const Icon(Icons.check_rounded, size: 16),
                  label: const Text('Approve & send enquiries'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                  ),
                ),
                OutlinedButton.icon(
                  onPressed: _acting ? null : () => _reject(item),
                  icon: const Icon(Icons.close_rounded, size: 16),
                  label: const Text('Request changes'),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
