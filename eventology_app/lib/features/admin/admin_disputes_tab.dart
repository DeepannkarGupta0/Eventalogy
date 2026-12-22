import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/database/collections.dart';
import '../../core/firebase/firestore_config.dart';

class AdminDisputesTab extends StatefulWidget {
  const AdminDisputesTab({super.key});

  @override
  State<AdminDisputesTab> createState() => _AdminDisputesTabState();
}

class _AdminDisputesTabState extends State<AdminDisputesTab> {
  Future<void> _resolveDispute(String disputeId, String currentStatus) async {
    final notesController = TextEditingController();
    String targetStatus = currentStatus == 'open' ? 'under_review' : 'resolved';

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          backgroundColor: AppColors.surface,
          title: const Text(
            'Update Dispute Status',
            style: TextStyle(color: AppColors.textPrimary),
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: targetStatus,
                dropdownColor: AppColors.surfaceLighter,
                style: const TextStyle(color: AppColors.textPrimary),
                decoration: const InputDecoration(
                  labelText: 'Resolution Status',
                  labelStyle: TextStyle(color: AppColors.textSecondary),
                ),
                items: const [
                  DropdownMenuItem(
                    value: 'under_review',
                    child: Text('Under Review'),
                  ),
                  DropdownMenuItem(value: 'resolved', child: Text('Resolved')),
                  DropdownMenuItem(
                    value: 'dismissed',
                    child: Text('Dismissed'),
                  ),
                ],
                onChanged: (v) {
                  if (v != null) setDialogState(() => targetStatus = v);
                },
              ),
              const SizedBox(height: 12),
              TextField(
                controller: notesController,
                maxLines: 3,
                style: const TextStyle(color: AppColors.textPrimary),
                decoration: const InputDecoration(
                  labelText: 'Arbitration Notes',
                  labelStyle: TextStyle(color: AppColors.textSecondary),
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );

    if (confirmed == true) {
      await FirestoreConfig.instance
          .collection(Collections.disputes)
          .doc(disputeId)
          .set({
            'status': targetStatus,
            if (notesController.text.trim().isNotEmpty)
              'resolutionNotes': notesController.text.trim(),
            'updatedAt': FieldValue.serverTimestamp(),
          }, SetOptions(merge: true));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Dispute marked $targetStatus'),
            backgroundColor: AppColors.success,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<QuerySnapshot>(
      stream: FirestoreConfig.instance
          .collection(Collections.disputes)
          .limit(100)
          .snapshots(),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }
        if (snapshot.hasError) {
          return Center(
            child: Text(
              "Couldn't load disputes. Check your connection and try again.",
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 13.5,
              ),
            ),
          );
        }
        final docs = snapshot.data?.docs ?? [];
        if (docs.isEmpty) {
          return const Center(
            child: Text(
              'No active disputes found.',
              style: TextStyle(color: AppColors.textSecondary),
            ),
          );
        }

        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: docs.length,
          itemBuilder: (context, index) {
            final doc = docs[index];
            final data = doc.data() as Map<String, dynamic>? ?? {};
            final reason =
                data['reason'] as String? ??
                data['title'] as String? ??
                'Dispute #${doc.id}';
            final status = data['status'] as String? ?? 'open';
            final bookingId = data['bookingId'] as String? ?? 'N/A';
            final notes = data['resolutionNotes'] as String?;

            return Card(
              color: AppColors.surface,
              margin: const EdgeInsets.only(bottom: 10),
              child: ListTile(
                leading: const Icon(
                  Icons.gavel_rounded,
                  color: AppColors.warning,
                ),
                title: Text(
                  reason,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Booking: $bookingId • Status: ${status.toUpperCase()}',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                    if (notes != null && notes.isNotEmpty)
                      Text(
                        'Notes: $notes',
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 11,
                        ),
                      ),
                  ],
                ),
                trailing: TextButton(
                  onPressed: () => _resolveDispute(doc.id, status),
                  child: const Text('Arbitrate'),
                ),
              ),
            );
          },
        );
      },
    );
  }
}
