import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/theme/app_colors.dart';
import '../../models/agent_logs_model.dart';
import '../../services/firestore/agent_logs_repository.dart';
import 'admin_widgets.dart';

class AdminAgentLogsTab extends StatefulWidget {
  const AdminAgentLogsTab({super.key});

  @override
  State<AdminAgentLogsTab> createState() => _AdminAgentLogsTabState();
}

class _AdminAgentLogsTabState extends State<AdminAgentLogsTab> {
  String _searchQuery = '';
  String _agentFilter = 'All';
  int _reloadToken = 0;

  static const _agents = <String, String>{
    'vendor_discovery': 'Vendor discovery',
    'negotiator': 'Negotiator',
    'planner': 'Planner',
  };

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(
          child: StreamBuilder<List<AgentLogModel>>(
            key: ValueKey(_reloadToken),
            stream: AgentLogsRepository.stream(),
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return AdminErrorState(
                  message: "Couldn't load agent logs. Check your connection and try again.",
                  onRetry: () => setState(() => _reloadToken++),
                );
              }
              if (!snapshot.hasData) {
                return const Center(child: CircularProgressIndicator());
              }

              var items = [...snapshot.data!]
                ..sort((a, b) => b.timestamp.compareTo(a.timestamp));
              final query = _searchQuery.trim().toLowerCase();
              if (query.isNotEmpty) {
                items = items
                    .where(
                      (i) =>
                          i.logId.toLowerCase().contains(query) ||
                          i.taskId.toLowerCase().contains(query) ||
                          i.action.toLowerCase().contains(query),
                    )
                    .toList();
              }
              if (_agentFilter != 'All') {
                items = items
                    .where((i) => i.agentType == _agentFilter)
                    .toList();
              }
              if (items.isEmpty) {
                return const AdminEmptyState(
                  message: 'No agent logs match this filter.',
                  icon: Icons.smart_toy_outlined,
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
        hintText: 'Search by log, task or action',
        onChanged: (val) => setState(() => _searchQuery = val),
      ),
      controls: [
        adminDropdown<String>(
          value: _agentFilter,
          items: ['All', ..._agents.keys].map((e) {
            return DropdownMenuItem(
              value: e,
              child: Text(e == 'All' ? 'All agents' : _agents[e] ?? e),
            );
          }).toList(),
          onChanged: (val) => setState(() => _agentFilter = val ?? 'All'),
        ),
      ],
    );
  }

  Widget _buildCard(AgentLogModel item) {
    final result = item.result.trim().toLowerCase();
    final isError = result == 'failed' || result == 'error';
    final statusColor = isError
        ? AppColors.error
        : result == 'success' || result == 'completed' || result == 'ok'
        ? AppColors.success
        : AppColors.warning;
    final agentName = _agents[item.agentType] ?? _humanize(item.agentType);
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.only(top: 2),
                  child: Icon(
                    Icons.smart_toy_outlined,
                    size: 18,
                    color: isError ? AppColors.error : AppColors.info,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _humanize(item.action),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '$agentName · ${item.result.isEmpty ? 'No result recorded' : _humanize(item.result)}',
                        style: TextStyle(
                          color: statusColor,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      Text(
                        DateFormat.yMMMd().add_Hms().format(
                          item.timestamp.toDate(),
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
                  _detailRow('Agent type', item.agentType),
                  _detailRow('Log ID', item.logId),
                  _detailRow('Task ID', item.taskId),
                  _detailRow('Action', item.action),
                  _detailRow('Result', item.result),
                  const SizedBox(height: 6),
                  const Text(
                    'Input',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                  ),
                  const SizedBox(height: 4),
                  _jsonBox(item.input),
                  const SizedBox(height: 10),
                  const Text(
                    'Output',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                  ),
                  const SizedBox(height: 4),
                  _jsonBox(item.output),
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

  Widget _jsonBox(Map<String, dynamic>? data) {
    if (data == null || data.isEmpty) {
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
        const JsonEncoder.withIndent('  ').convert(data),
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
    if (cleaned.isEmpty) return '';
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
