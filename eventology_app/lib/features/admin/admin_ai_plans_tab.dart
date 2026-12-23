import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/theme/app_colors.dart';
import '../../models/ai_plans_model.dart';
import '../../services/firestore/ai_plans_repository.dart';
import 'admin_widgets.dart';

class AdminAiPlansTab extends StatefulWidget {
  const AdminAiPlansTab({super.key});

  @override
  State<AdminAiPlansTab> createState() => _AdminAiPlansTabState();
}

class _AdminAiPlansTabState extends State<AdminAiPlansTab> {
  String _searchQuery = '';
  String _statusFilter = 'All';
  int _reloadToken = 0;

  static const _statuses = <String, String>{
    'pending': 'Pending',
    'generating': 'Generating',
    'completed': 'Completed',
    'failed': 'Failed',
  };

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(
          child: StreamBuilder<List<AiPlanModel>>(
            key: ValueKey(_reloadToken),
            stream: AiPlansRepository.stream(),
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return AdminErrorState(
                  message: "Couldn't load AI plans. Check your connection and try again.",
                  onRetry: () => setState(() => _reloadToken++),
                );
              }
              if (!snapshot.hasData) {
                return const Center(child: CircularProgressIndicator());
              }

              var items = snapshot.data!;
              final query = _searchQuery.trim().toLowerCase();
              if (query.isNotEmpty) {
                items = items
                    .where(
                      (i) =>
                          i.planId.toLowerCase().contains(query) ||
                          i.eventId.toLowerCase().contains(query) ||
                          i.userId.toLowerCase().contains(query),
                    )
                    .toList();
              }
              if (_statusFilter != 'All') {
                items = items.where((i) => i.status == _statusFilter).toList();
              }
              if (items.isEmpty) {
                return const AdminEmptyState(
                  message: 'No AI plans match this filter.',
                  icon: Icons.auto_awesome_outlined,
                );
              }

              return ListView.builder(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                itemCount: items.length,
                itemBuilder: (context, index) => _buildCard(items[index]),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildFilters() {
    return AdminFilterBar(
      search: adminSearchField(
        hintText: 'Search by plan, event or user ID',
        onChanged: (val) => setState(() => _searchQuery = val),
      ),
      controls: [
        adminDropdown<String>(
          value: _statusFilter,
          items: ['All', ..._statuses.keys].map((e) {
            return DropdownMenuItem(
              value: e,
              child: Text(e == 'All' ? 'All statuses' : _statuses[e] ?? e),
            );
          }).toList(),
          onChanged: (val) => setState(() => _statusFilter = val ?? 'All'),
        ),
      ],
    );
  }

  Widget _buildCard(AiPlanModel item) {
    final statusLabel = _statuses[item.status] ?? _humanize(item.status);
    final statusColor = item.status == 'failed'
        ? AppColors.error
        : item.status == 'completed'
        ? AppColors.success
        : AppColors.warning;
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Padding(
                  padding: EdgeInsets.only(top: 1),
                  child: Icon(
                    Icons.auto_awesome_outlined,
                    size: 18,
                    color: AppColors.info,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              'Plan ${adminShortRef(item.planId)}',
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          AdminStatusPill(
                            label: statusLabel,
                            color: statusColor,
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Estimated budget: ₹${item.estimatedBudget.toStringAsFixed(0)}',
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${item.recommendations.length} recommendation${item.recommendations.length == 1 ? '' : 's'}',
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12.5,
                        ),
                      ),
                      Text(
                        DateFormat.yMMMd().add_Hm().format(
                          item.createdAt.toDate(),
                        ),
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12.5,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Theme(
              data: Theme.of(context)
                  .copyWith(dividerColor: Colors.transparent),
              child: ExpansionTile(
                tilePadding: EdgeInsets.zero,
                childrenPadding: const EdgeInsets.only(bottom: 6),
                visualDensity: VisualDensity.compact,
                title: const Text(
                  'Technical details',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                children: [
                  _detailRow('Plan ID', item.planId),
                  _detailRow('Event ID', item.eventId),
                  _detailRow('User ID', item.userId),
                  _detailRow('Status', item.status),
                  const SizedBox(height: 6),
                  const Text(
                    'Event requirements',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                  ),
                  const SizedBox(height: 4),
                  _jsonBox(item.eventRequirements),
                  const SizedBox(height: 10),
                  const Text(
                    'Recommendations',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                  ),
                  const SizedBox(height: 4),
                  _jsonBox(item.recommendations),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _detailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 92,
            child: Text(
              label,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
              ),
            ),
          ),
          Expanded(
            child: SelectableText(
              value.isEmpty ? 'Not set' : value,
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 12.5,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _jsonBox(dynamic data) {
    final isEmpty =
        data == null ||
        (data is Map && data.isEmpty) ||
        (data is List && data.isEmpty) ||
        (data is String && data.trim().isEmpty);
    if (isEmpty) {
      return const Text(
        'No data recorded.',
        style: TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
      );
    }
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppColors.surfaceLighter,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: SelectableText(
        data is String
            ? data
            : const JsonEncoder.withIndent('  ').convert(data),
        style: const TextStyle(
          color: AppColors.textPrimary,
          fontFamily: 'monospace',
          fontSize: 12,
          height: 1.4,
        ),
      ),
    );
  }

  String _humanize(String value) {
    final cleaned = value.trim().replaceAll(RegExp(r'[_-]+'), ' ');
    if (cleaned.isEmpty) return 'Unknown';
    return cleaned
        .split(' ')
        .where((part) => part.isNotEmpty)
        .map(
          (part) =>
              '${part[0].toUpperCase()}${part.length > 1 ? part.substring(1).toLowerCase() : ''}',
        )
        .join(' ');
  }
}
