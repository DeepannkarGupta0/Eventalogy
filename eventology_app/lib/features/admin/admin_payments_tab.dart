import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../models/payments_model.dart';
import '../../services/firestore/payments_repository.dart';

import 'package:intl/intl.dart';

class AdminPaymentsTab extends StatefulWidget {
  const AdminPaymentsTab({super.key});

  @override
  State<AdminPaymentsTab> createState() => _AdminPaymentsTabState();
}

class _AdminPaymentsTabState extends State<AdminPaymentsTab> {
  String _searchQuery = '';
  String _statusFilter = 'All';
  String _methodFilter = 'All';

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(
          child: StreamBuilder<List<PaymentModel>>(
            stream: PaymentsRepository.stream(),
            builder: (context, snapshot) {
              if (snapshot.hasError)
                return Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(
                      "Couldn't load this list. Check your connection and try again.",
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13.5,
                      ),
                    ),
                  ),
                );
              if (!snapshot.hasData)
                return const Center(child: CircularProgressIndicator());

              var items = snapshot.data!;

              if (_searchQuery.isNotEmpty) {
                items = items
                    .where(
                      (i) =>
                          i.paymentId.toLowerCase().contains(
                            _searchQuery.toLowerCase(),
                          ) ||
                          i.customerId.toLowerCase().contains(
                            _searchQuery.toLowerCase(),
                          ) ||
                          i.transactionId.toLowerCase().contains(
                            _searchQuery.toLowerCase(),
                          ),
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

              if (items.isEmpty)
                return const Center(child: Text('No payments found.'));

              return ListView.builder(
                padding: const EdgeInsets.all(16),
                itemCount: items.length,
                itemBuilder: (context, index) {
                  final item = items[index];
                  return _buildCard(item);
                },
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildFilters() {
    return Padding(
      padding: const EdgeInsets.all(16.0),
      child: Row(
        children: [
          Expanded(
            flex: 2,
            child: TextField(
              decoration: const InputDecoration(
                hintText: 'Search by Payment ID, Customer ID, TXN...',
                prefixIcon: Icon(Icons.search),
                border: OutlineInputBorder(),
              ),
              onChanged: (val) => setState(() => _searchQuery = val),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: DropdownButtonFormField<String>(
              value: _statusFilter,
              decoration: const InputDecoration(
                labelText: 'Status Filter',
                border: OutlineInputBorder(),
              ),
              items:
                  [
                        'All',
                        'pending',
                        'paid',
                        'failed',
                        'refunded',
                        'partially_paid',
                      ]
                      .map(
                        (e) => DropdownMenuItem(
                          value: e,
                          child: Text(e.toUpperCase()),
                        ),
                      )
                      .toList(),
              onChanged: (val) => setState(() => _statusFilter = val!),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: DropdownButtonFormField<String>(
              value: _methodFilter,
              decoration: const InputDecoration(
                labelText: 'Method Filter',
                border: OutlineInputBorder(),
              ),
              items: ['All', 'card', 'bank_transfer', 'cash', 'upi', 'wallet']
                  .map(
                    (e) => DropdownMenuItem(
                      value: e,
                      child: Text(e.toUpperCase()),
                    ),
                  )
                  .toList(),
              onChanged: (val) => setState(() => _methodFilter = val!),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCard(PaymentModel item) {
    return Card(
      margin: const EdgeInsets.only(bottom: 16),
      color: AppColors.surfaceLighter,
      child: ListTile(
        title: Text(
          'Payment ID: ${item.paymentId} | Amount: ${item.currency.toUpperCase()} ${item.amount.toStringAsFixed(2)}',
          style: const TextStyle(fontWeight: FontWeight.bold),
        ),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Event: ${item.eventId} | Booking: ${item.bookingId}'),
            Text(
              'Customer: ${item.customerId} | Transaction ID: ${item.transactionId}',
            ),
            Text(
              'Method: ${item.paymentMethod.toUpperCase()} | Status: ${item.status.toUpperCase()}',
            ),
            if (item.paidAt != null)
              Text(
                'Paid At: ${DateFormat.yMd().add_Hm().format(item.paidAt!.toDate())}',
              ),
          ],
        ),
      ),
    );
  }
}
