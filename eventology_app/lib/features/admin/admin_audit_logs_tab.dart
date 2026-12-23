import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/theme/app_colors.dart';
import '../../models/audit_logs_model.dart';
import '../../services/firestore/audit_logs_repository.dart';
import 'admin_widgets.dart';

class AdminAuditLogsTab extends StatefulWidget {
  const AdminAuditLogsTab({super.key});

  @override
  State<AdminAuditLogsTab> createState() => _AdminAuditLogsTabState();
}

class _AdminAuditLogsTabState extends State<AdminAuditLogsTab> {
  String _searchQuery = '';
  String _roleFilter = 'All';
  String _resourceFilter = 'All';
  int _reloadToken = 0;

  static const _roles = <String, String>{
    'admin': 'Admin',
    'vendor': 'Vendor',
    'user': 'Customer',
    'system': 'System',
  };

  static const _resources = <String, String>{
    'users': 'Users',
    'events': 'Events',
    'bookings': 'Bookings',
    'payments': 'Payments',
    'allocations': 'Allocations',
    'settings': 'Settings',
    'vendors': 'Vendors',
    'venues': 'Venues',
    'reviews': 'Reviews',
  };

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(
          child: StreamBuilder<List<AuditLogModel>>(
            key: ValueKey(_reloadToken),
            stream: AuditLogsRepository.stream(),
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return AdminErrorState(
                  message: "Couldn't load audit logs. Check your connection and try again.",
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
                          i.actorId.toLowerCase().contains(query) ||
                          i.action.toLowerCase().contains(query) ||
                          i.resourceId.toLowerCase().contains(query),
                    )
                    .toList();
              }
              if (_roleFilter != 'All') {
                items = items.where((i) => i.actorRole == _roleFilter).toList();
              }
              if (_resourceFilter != 'All') {
                items = items
                    .where((i) => i.resourceType == _resourceFilter)
                    .toList();
              }
              if (items.isEmpty) {
                return const AdminEmptyState(
                  message: 'No audit log entries match this filter.',
                  icon: Icons.history_rounded,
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
        hintText: 'Search actor, action or resource',
        onChanged: (val) => setState(() => _searchQuery = val),
      ),
      controls: [
        adminDropdown<String>(
          value: _roleFilter,
          items: ['All', ..._roles.keys].map((e) {
            return DropdownMenuItem(
              value: e,
              child: Text(e == 'All' ? 'All roles' : _roles[e] ?? e),
            );
          }).toList(),
          onChanged: (val) => setState(() => _roleFilter = val ?? 'All'),
        ),
        adminDropdown<String>(
          value: _resourceFilter,
          items: ['All', ..._resources.keys].map((e) {
            return DropdownMenuItem(
              value: e,
              child: Text(e == 'All' ? 'All resources' : _resources[e] ?? e),
            );
          }).toList(),
          onChanged: (val) => setState(() => _resourceFilter = val ?? 'All'),
        ),
      ],
    );
  }

  Widget _buildCard(AuditLogModel item) {
    final role = _roles[item.actorRole] ?? _humanize(item.actorRole);
    final resource =
        _resources[item.resourceType] ?? _humanize(item.resourceType);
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
                const Padding(
                  padding: EdgeInsets.only(top: 2),
                  child: Icon(
                    Icons.history_rounded,
                    size: 18,
                    color: AppColors.info,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${_humanize(item.action)} · ${_humanize(item.resourceType)}',
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '$role · $resource ${adminShortRef(item.resourceId)}',
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12.5,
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
                  _detailRow('Actor role', item.actorRole),
                  _detailRow('Actor ID', item.actorId),
                  _detailRow('Resource type', item.resourceType),
                  _detailRow('Resource ID', item.resourceId),
                  _detailRow('Log ID', item.logId),
                  const SizedBox(height: 6),
                  const Text(
                    'Metadata',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                  ),
                  const SizedBox(height: 4),
                  _metadataBox(item.metadata),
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
            width: 102,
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

  Widget _metadataBox(Map<String, dynamic>? metadata) {
    if (metadata == null || metadata.isEmpty) {
      return const Text(
        'No extra details recorded.',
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
        const JsonEncoder.withIndent('  ').convert(metadata),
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
    if (cleaned.isEmpty) return 'Not set';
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
