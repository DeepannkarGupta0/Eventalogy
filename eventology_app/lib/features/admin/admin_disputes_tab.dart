import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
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
          backgroundColor: const Color(0xFF141824),
          title: const Text('Update Dispute Status', style: TextStyle(color: Colors.white)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: targetStatus,
                dropdownColor: const Color(0xFF1B2030),
                style: const TextStyle(color: Colors.white),
                decoration: const InputDecoration(
                  labelText: 'Resolution Status',
                  labelStyle: TextStyle(color: Colors.white70),
                ),
                items: const [
                  DropdownMenuItem(value: 'under_review', child: Text('Under Review')),
                  DropdownMenuItem(value: 'resolved', child: Text('Resolved')),
                  DropdownMenuItem(value: 'dismissed', child: Text('Dismissed')),
                ],
                onChanged: (v) {
                  if (v != null) setDialogState(() => targetStatus = v);
                },
              ),
              const SizedBox(height: 12),
              TextField(
                controller: notesController,
                maxLines: 3,
                style: const TextStyle(color: Colors.white),
                decoration: const InputDecoration(
                  labelText: 'Arbitration Notes',
                  labelStyle: TextStyle(color: Colors.white70),
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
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
        if (notesController.text.trim().isNotEmpty) 'resolutionNotes': notesController.text.trim(),
        'updatedAt': FieldValue.serverTimestamp(),
      }, SetOptions(merge: true));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Dispute marked $targetStatus'), backgroundColor: Colors.green),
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
            child: Text('Error loading disputes: ${snapshot.error}', style: const TextStyle(color: Colors.redAccent)),
          );
        }
        final docs = snapshot.data?.docs ?? [];
        if (docs.isEmpty) {
          return const Center(
            child: Text('No active disputes found.', style: TextStyle(color: Colors.white54)),
          );
        }

        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: docs.length,
          itemBuilder: (context, index) {
            final doc = docs[index];
            final data = doc.data() as Map<String, dynamic>? ?? {};
            final reason = data['reason'] as String? ?? data['title'] as String? ?? 'Dispute #${doc.id}';
            final status = data['status'] as String? ?? 'open';
            final bookingId = data['bookingId'] as String? ?? 'N/A';
            final notes = data['resolutionNotes'] as String?;

            return Card(
              color: const Color(0xFF141824),
              margin: const EdgeInsets.only(bottom: 10),
              child: ListTile(
                leading: const Icon(Icons.gavel_rounded, color: Colors.orangeAccent),
                title: Text(reason, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Booking: $bookingId • Status: ${status.toUpperCase()}', style: const TextStyle(color: Colors.white70, fontSize: 12)),
                    if (notes != null && notes.isNotEmpty)
                      Text('Notes: $notes', style: const TextStyle(color: Colors.white54, fontSize: 11)),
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
