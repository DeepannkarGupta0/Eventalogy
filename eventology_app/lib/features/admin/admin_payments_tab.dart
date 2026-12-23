import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/theme/app_colors.dart';
import '../../models/payments_model.dart';
import '../../services/firestore/payments_repository.dart';
import 'admin_widgets.dart';

class AdminPaymentsTab extends StatefulWidget {
  const AdminPaymentsTab({super.key});

  @override
  State<AdminPaymentsTab> createState() => _AdminPaymentsTabState();
}

class _AdminPaymentsTabState extends State<AdminPaymentsTab> {
  String _searchQuery = '';
  String _statusFilter = 'All';
  String _methodFilter = 'All';
  int _reloadToken = 0;

  static const _statuses = <String, String>{
    'pending': 'Pending',
    'paid': 'Paid',
    'failed': 'Failed',
    'refunded': 'Refunded',
    'partially_paid': 'Partially paid',
  };

  static const _methods = <String, String>{
    'card': 'Card',
    'bank_transfer': 'Bank transfer',
    'cash': 'Cash',
    'upi': 'UPI',
    'wallet': 'Wallet',
    'netbanking': 'Net banking',
  };

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(
          child: StreamBuilder<List<PaymentModel>>(
            key: ValueKey(_reloadToken),
            stream: PaymentsRepository.stream(),
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return AdminErrorState(
                  message: "Couldn't load payments. Check your connection and try again.",
                  onRetry: () => setState(() => _reloadToken++),
                );
              }
              if (!snapshot.hasData) {
                return const Center(child: CircularProgressIndicator());
              }

              var items = [...snapshot.data!];
              items.sort((a, b) => b.createdAt.compareTo(a.createdAt));
              final query = _searchQuery.trim().toLowerCase();
              if (query.isNotEmpty) {
                items = items
                    .where(
                      (i) =>
                          i.paymentId.toLowerCase().contains(query) ||
                          i.customerId.toLowerCase().contains(query) ||
                          i.transactionId.toLowerCase().contains(query) ||
                          i.bookingId.toLowerCase().contains(query),
                    )
                    .toList();
              }
              if (_statusFilter != 'All') {
                items = items
                    .where(
                      (i) =>
                          i.status.toLowerCase() == _statusFilter.toLowerCase(),
                    )
                    .toList();
              }
              if (_methodFilter != 'All') {
                items = items
                    .where(
                      (i) =>
                          i.paymentMethod.toLowerCase() ==
                          _methodFilter.toLowerCase(),
                    )
                    .toList();
              }
              if (items.isEmpty) {
                return const AdminEmptyState(
                  message: 'No payments match this filter.',
                  icon: Icons.payments_outlined,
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
        hintText: 'Search by payment, booking or transaction',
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
        adminDropdown<String>(
          value: _methodFilter,
          items: ['All', ..._methods.keys].map((e) {
            return DropdownMenuItem(
              value: e,
              child: Text(e == 'All' ? 'All methods' : _methods[e] ?? e),
            );
          }).toList(),
          onChanged: (val) => setState(() => _methodFilter = val ?? 'All'),
        ),
      ],
    );
  }

  Widget _buildCard(PaymentModel item) {
    final statusKey = item.status.toLowerCase();
    final statusLabel = _statuses[statusKey] ?? _humanize(item.status);
    final statusColor = _statusColor(statusKey);
    final methodLabel =
        _methods[item.paymentMethod.toLowerCase()] ??
        _humanize(item.paymentMethod);
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Padding(
                  padding: EdgeInsets.only(top: 1),
                  child: Icon(
                    Icons.payments_outlined,
                    size: 18,
                    color: AppColors.info,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Text(
                            _formatAmount(item.amount, item.currency),
                            style: const TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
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
                        '$methodLabel · ${DateFormat.yMMMd().add_Hm().format(item.createdAt.toDate())}',
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12.5,
                        ),
                      ),
                      if (item.paidAt != null)
                        Text(
                          'Paid ${DateFormat.yMMMd().add_Hm().format(item.paidAt!.toDate())}',
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 12.5,
                          ),
                        ),
                      const SizedBox(height: 4),
                      Text(
                        'Booking ${adminShortRef(item.bookingId)} · Customer ${adminShortRef(item.customerId)}',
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
                  _detailRow('Payment ID', item.paymentId),
                  _detailRow('Event ID', item.eventId),
                  _detailRow('Booking ID', item.bookingId),
                  _detailRow('Customer ID', item.customerId),
                  _detailRow('Transaction ID', item.transactionId),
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
            width: 104,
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

  String _formatAmount(double amount, String currency) {
    final code = currency.trim().toUpperCase();
    if (code.isEmpty || code == 'INR') {
      return '₹${NumberFormat('#,##0.00', 'en_IN').format(amount)}';
    }
    return '$code ${amount.toStringAsFixed(2)}';
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'paid':
        return AppColors.success;
      case 'failed':
        return AppColors.error;
      case 'refunded':
      case 'partially_paid':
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
}
