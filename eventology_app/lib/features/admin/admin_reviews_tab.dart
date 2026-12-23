import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/theme/app_colors.dart';
import '../../models/reviews_model.dart';
import '../../services/firestore/reviews_repository.dart';
import 'admin_widgets.dart';

class AdminReviewsTab extends StatefulWidget {
  const AdminReviewsTab({super.key});

  @override
  State<AdminReviewsTab> createState() => _AdminReviewsTabState();
}

class _AdminReviewsTabState extends State<AdminReviewsTab> {
  String _searchQuery = '';
  String _ratingFilter = 'All';
  int _reloadToken = 0;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(
          child: StreamBuilder<List<ReviewModel>>(
            key: ValueKey(_reloadToken),
            stream: ReviewsRepository.stream(),
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return AdminErrorState(
                  message: "Couldn't load reviews. Check your connection and try again.",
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
                          i.comment.toLowerCase().contains(query) ||
                          i.vendorId.toLowerCase().contains(query) ||
                          (i.venueId?.toLowerCase().contains(query) ?? false) ||
                          i.eventId.toLowerCase().contains(query),
                    )
                    .toList();
              }
              if (_ratingFilter != 'All') {
                final rate = int.tryParse(_ratingFilter);
                if (rate != null) {
                  items = items.where((i) => i.rating == rate).toList();
                }
              }
              if (items.isEmpty) {
                return const AdminEmptyState(
                  message: 'No reviews match this filter.',
                  icon: Icons.star_border_rounded,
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
        hintText: 'Search by comment, vendor or venue',
        onChanged: (val) => setState(() => _searchQuery = val),
      ),
      controls: [
        adminDropdown<String>(
          value: _ratingFilter,
          items: ['All', '1', '2', '3', '4', '5']
              .map(
                (e) => DropdownMenuItem(
                  value: e,
                  child: Text(e == 'All' ? 'All ratings' : '$e stars'),
                ),
              )
              .toList(),
          onChanged: (val) => setState(() => _ratingFilter = val ?? 'All'),
        ),
      ],
    );
  }

  Widget _buildCard(ReviewModel item) {
    final comment = item.comment.trim();
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  Icons.star_rounded,
                  size: 18,
                  color: item.rating > 0
                      ? AppColors.warning
                      : AppColors.textSecondary,
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    '${item.rating} / 5 stars',
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                IconButton(
                  tooltip: 'Delete review',
                  icon: const Icon(
                    Icons.delete_outline_rounded,
                    color: AppColors.error,
                  ),
                  onPressed: () => _confirmDelete(item),
                ),
              ],
            ),
            if (comment.isNotEmpty) ...[
              const SizedBox(height: 4),
              Text(
                '"$comment"',
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13.5,
                  height: 1.4,
                  fontStyle: FontStyle.italic,
                ),
              ),
            ] else
              const Text(
                'No written comment.',
                style: TextStyle(color: AppColors.textSecondary, fontSize: 13),
              ),
            const SizedBox(height: 8),
            Text(
              'Vendor ${adminShortRef(item.vendorId)}'
              '${item.venueId != null && item.venueId!.isNotEmpty ? ' · Venue ${adminShortRef(item.venueId)}' : ''}',
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
              ),
            ),
            Text(
              DateFormat.yMMMd().add_Hm().format(item.createdAt.toDate()),
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
              ),
            ),
            const SizedBox(height: 6),
            Theme(
              data: Theme.of(context)
                  .copyWith(dividerColor: Colors.transparent),
              child: ExpansionTile(
                tilePadding: EdgeInsets.zero,
                childrenPadding: const EdgeInsets.only(bottom: 4),
                visualDensity: VisualDensity.compact,
                title: const Text(
                  'Record IDs',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                children: [
                  _idRow('Review ID', item.reviewId),
                  _idRow('Event ID', item.eventId),
                  _idRow('Customer ID', item.customerId),
                  _idRow('Vendor ID', item.vendorId),
                  if (item.venueId != null && item.venueId!.isNotEmpty)
                    _idRow('Venue ID', item.venueId!),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _idRow(String label, String value) {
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

  Future<void> _confirmDelete(ReviewModel item) async {
    final confirmed = await showAdminConfirm(
      context,
      title: 'Delete this review?',
      message: 'The review is removed from the vendor profile. Other records stay as they are.',
      confirmLabel: 'Delete review',
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await ReviewsRepository.delete(item.reviewId);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Review deleted.')));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            "Couldn't delete this review. Check your connection and try again.",
          ),
        ),
      );
    }
  }
}
