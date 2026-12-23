import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/database/collections.dart';
import '../../core/firebase/firestore_config.dart';
import '../../core/theme/app_colors.dart';
import 'admin_widgets.dart';

class AdminDisputesTab extends StatefulWidget {
  const AdminDisputesTab({super.key});

  @override
  State<AdminDisputesTab> createState() => _AdminDisputesTabState();
}

class _AdminDisputesTabState extends State<AdminDisputesTab> {
  String _searchQuery = '';
  String _statusFilter = 'All';
  int _reloadToken = 0;

  static const _statuses = <String, String>{
    'open': 'Open',
    'under_review': 'Under review',
    'resolved': 'Resolved',
    'dismissed': 'Dismissed',
  };

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(
          child: StreamBuilder<QuerySnapshot>(
            key: ValueKey(_reloadToken),
            stream: FirestoreConfig.instance
                .collection(Collections.disputes)
                .limit(100)
                .snapshots(),
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return AdminErrorState(
                  message: "Couldn't load disputes. Check your connection and try again.",
                  onRetry: () => setState(() => _reloadToken++),
                );
              }
              if (snapshot.connectionState == ConnectionState.waiting &&
                  !snapshot.hasData) {
                return const Center(child: CircularProgressIndicator());
              }
              var docs = [...(snapshot.data?.docs ?? [])];
              docs.sort((a, b) {
                final aData = a.data() as Map<String, dynamic>? ?? {};
                final bData = b.data() as Map<String, dynamic>? ?? {};
                final aTime = aData['updatedAt'] ?? aData['createdAt'];
                final bTime = bData['updatedAt'] ?? bData['createdAt'];
                if (aTime is Timestamp && bTime is Timestamp) {
                  return bTime.compareTo(aTime);
                }
                return 0;
              });

              final query = _searchQuery.trim().toLowerCase();
              docs = docs.where((doc) {
                final data = doc.data() as Map<String, dynamic>? ?? {};
                final reason = (data['reason'] ?? data['title'] ?? '')
                    .toString();
                final booking = (data['bookingId'] ?? '').toString();
                final matchesQuery =
                    query.isEmpty ||
                    reason.toLowerCase().contains(query) ||
                    booking.toLowerCase().contains(query) ||
                    doc.id.toLowerCase().contains(query);
                final status = (data['status'] ?? 'open').toString();
                final matchesStatus =
                    _statusFilter == 'All' || status == _statusFilter;
                return matchesQuery && matchesStatus;
              }).toList();

              if (docs.isEmpty) {
                return const AdminEmptyState(
                  message: 'No disputes match this filter.',
                  icon: Icons.gavel_rounded,
                );
              }

              return ListView.builder(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                itemCount: docs.length,
                itemBuilder: (context, index) {
                  final doc = docs[index];
                  final data = doc.data() as Map<String, dynamic>? ?? {};
                  return _buildCard(doc.id, data);
                },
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
        hintText: 'Search by reason or booking ID',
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

  Widget _buildCard(String disputeId, Map<String, dynamic> data) {
    final reason = (data['reason'] ?? data['title'] ?? '').toString().trim();
    final status = (data['status'] ?? 'open').toString();
    final bookingId = (data['bookingId'] ?? '').toString();
    final notes = (data['resolutionNotes'] ?? '').toString().trim();
    final createdAt = data['createdAt'];
    final updatedAt = data['updatedAt'];
    final statusColor = _statusColor(status);
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 8, 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Padding(
                  padding: EdgeInsets.only(top: 1),
                  child: Icon(
                    Icons.gavel_rounded,
                    size: 18,
                    color: AppColors.warning,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        reason.isEmpty ? 'Dispute' : reason,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          height: 1.3,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          AdminStatusPill(
                            label: _statuses[status] ?? _humanize(status),
                            color: statusColor,
                          ),
                          Text(
                            bookingId.isEmpty
                                ? 'No booking linked'
                                : 'Booking ${adminShortRef(bookingId)}',
                            style: const TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 12.5,
                            ),
                          ),
                        ],
                      ),
                      if (createdAt is Timestamp) ...[
                        const SizedBox(height: 4),
                        Text(
                          'Opened ${DateFormat.yMMMd().add_Hm().format(createdAt.toDate())}',
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 12.5,
                          ),
                        ),
                      ],
                      if (updatedAt is Timestamp) ...[
                        Text(
                          'Updated ${DateFormat.yMMMd().add_Hm().format(updatedAt.toDate())}',
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 12.5,
                          ),
                        ),
                      ],
                      if (notes.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Text(
                          'Resolution notes: $notes',
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 13,
                            height: 1.35,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                TextButton(
                  onPressed: () => _resolveDispute(disputeId, status, reason),
                  style: TextButton.styleFrom(
                    minimumSize: const Size(0, 44),
                    foregroundColor: AppColors.primary,
                  ),
                  child: const Text('Update'),
                ),
              ],
            ),
            Theme(
              data: Theme.of(context)
                  .copyWith(dividerColor: Colors.transparent),
              child: ExpansionTile(
                tilePadding: EdgeInsets.zero,
                childrenPadding: const EdgeInsets.only(bottom: 4),
                visualDensity: VisualDensity.compact,
                title: const Text(
                  'Record details',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                children: [
                  _detailRow('Dispute ID', disputeId),
                  _detailRow('Booking ID', bookingId),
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
            width: 82,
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

  Color _statusColor(String status) {
    switch (status) {
      case 'resolved':
        return AppColors.success;
      case 'dismissed':
        return AppColors.textSecondary;
      case 'under_review':
        return AppColors.info;
      default:
        return AppColors.warning;
    }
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

  Future<void> _resolveDispute(
    String disputeId,
    String currentStatus,
    String reason,
  ) async {
    final notesController = TextEditingController();
    String targetStatus = currentStatus == 'open'
        ? 'under_review'
        : currentStatus == 'under_review'
        ? 'resolved'
        : currentStatus;
    bool saving = false;
    String? error;

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          backgroundColor: AppColors.surface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          title: const Text(
            'Update dispute',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 17,
              fontWeight: FontWeight.w600,
            ),
          ),
          content: SizedBox(
            width: 420,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (reason.trim().isNotEmpty) ...[
                    Text(
                      reason,
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13,
                        height: 1.35,
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],
                  DropdownButtonFormField<String>(
                    initialValue: targetStatus,
                    dropdownColor: AppColors.surfaceLighter,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13.5,
                    ),
                    decoration: const InputDecoration(
                      labelText: 'Status',
                      labelStyle: TextStyle(color: AppColors.textSecondary),
                      border: OutlineInputBorder(),
                    ),
                    items: _statuses.entries
                        .map(
                          (e) => DropdownMenuItem(
                            value: e.key,
                            child: Text(e.value),
                          ),
                        )
                        .toList(),
                    onChanged: saving
                        ? null
                        : (v) {
                            if (v != null) {
                              setDialogState(() => targetStatus = v);
                            }
                          },
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: notesController,
                    enabled: !saving,
                    maxLines: 3,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13.5,
                    ),
                    decoration: const InputDecoration(
                      labelText: 'Resolution notes (optional)',
                      labelStyle: TextStyle(color: AppColors.textSecondary),
                      border: OutlineInputBorder(),
                    ),
                  ),
                  if (error != null) ...[
                    const SizedBox(height: 10),
                    Text(
                      error!,
                      style: const TextStyle(
                        color: AppColors.error,
                        fontSize: 12.5,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: saving ? null : () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      setDialogState(() {
                        saving = true;
                        error = null;
                      });
                      try {
                        await FirestoreConfig.instance
                            .collection(Collections.disputes)
                            .doc(disputeId)
                            .set({
                              'status': targetStatus,
                              if (notesController.text.trim().isNotEmpty)
                                'resolutionNotes': notesController.text.trim(),
                              'updatedAt': FieldValue.serverTimestamp(),
                            }, SetOptions(merge: true));
                        if (ctx.mounted) Navigator.pop(ctx, true);
                      } catch (_) {
                        if (ctx.mounted) {
                          setDialogState(() {
                            saving = false;
                            error = "Couldn't save this update. Check your connection and try again.";
                          });
                        }
                      }
                    },
              child: Text(saving ? 'Saving...' : 'Save update'),
            ),
          ],
        ),
      ),
    );
    notesController.dispose();

    if (confirmed == true && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Dispute marked ${_statuses[targetStatus]?.toLowerCase() ?? targetStatus}.',
          ),
        ),
      );
    }
  }
}
