import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import 'admin_widgets.dart';
import '../../models/bookings_model.dart';
import '../../services/firestore/bookings_repository.dart';

import 'package:cloud_firestore/cloud_firestore.dart';

import '../../core/firebase/firestore_config.dart';
import '../../core/database/collections.dart';

import 'package:intl/intl.dart';

import '../../services/cancellation_api_service.dart';
import '../../services/fulfillment_api_service.dart';
import 'admin_cancellation_queue_tab.dart';

class AdminBookingsTab extends StatefulWidget {
  final CancellationApiService? cancellationApiService;

  const AdminBookingsTab({super.key, this.cancellationApiService});

  @override
  State<AdminBookingsTab> createState() => _AdminBookingsTabState();
}

class _AdminBookingsTabState extends State<AdminBookingsTab> {
  int _selectedTabIndex =
      0; // 0 = All Bookings, 1 = Cancellation & Refund Queue
  String _searchQuery = '';
  String _statusFilter = 'All';

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildViewModeToggle(),
        if (_selectedTabIndex == 0) ...[
          _buildFilters(),
          Expanded(
            child: StreamBuilder<List<BookingModel>>(
              stream: BookingsRepository.stream(),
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
                            i.customerId.toLowerCase().contains(
                              _searchQuery.toLowerCase(),
                            ) ||
                            i.bookingId.toLowerCase().contains(
                              _searchQuery.toLowerCase(),
                            ),
                      )
                      .toList();
                }

                if (_statusFilter != 'All') {
                  items = items
                      .where(
                        (i) =>
                            i.status.toLowerCase() ==
                            _statusFilter.toLowerCase(),
                      )
                      .toList();
                }

                if (items.isEmpty)
                  return const Center(child: Text('No bookings found.'));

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
        ] else ...[
          Expanded(
            child: AdminCancellationQueueView(
              apiService: widget.cancellationApiService,
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildViewModeToggle() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
      ),
      child: Row(
        children: [
          Expanded(
            child: OutlinedButton.icon(
              key: const Key('tab_all_bookings'),
              icon: Icon(
                Icons.book_online_outlined,
                size: 16,
                color: _selectedTabIndex == 0
                    ? AppColors.primary
                    : AppColors.textSecondary,
              ),
              label: Text(
                'All Bookings',
                style: TextStyle(
                  fontWeight: _selectedTabIndex == 0
                      ? FontWeight.bold
                      : FontWeight.normal,
                  color: _selectedTabIndex == 0
                      ? AppColors.primary
                      : AppColors.textSecondary,
                ),
              ),
              style: OutlinedButton.styleFrom(
                backgroundColor: _selectedTabIndex == 0
                    ? AppColors.primary.withValues(alpha: 0.12)
                    : Colors.transparent,
                side: BorderSide(
                  color: _selectedTabIndex == 0
                      ? AppColors.primary
                      : AppColors.glassBorder,
                  width: _selectedTabIndex == 0 ? 1.5 : 1.0,
                ),
                padding: const EdgeInsets.symmetric(vertical: 10),
              ),
              onPressed: () => setState(() => _selectedTabIndex = 0),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: OutlinedButton.icon(
              key: const Key('tab_cancellation_queue'),
              icon: Icon(
                Icons.cancel_schedule_send_rounded,
                size: 16,
                color: _selectedTabIndex == 1
                    ? AppColors.info
                    : AppColors.textSecondary,
              ),
              label: Text(
                'Cancellations & Refunds',
                style: TextStyle(
                  fontWeight: _selectedTabIndex == 1
                      ? FontWeight.bold
                      : FontWeight.normal,
                  color: _selectedTabIndex == 1
                      ? AppColors.info
                      : AppColors.textSecondary,
                ),
              ),
              style: OutlinedButton.styleFrom(
                backgroundColor: _selectedTabIndex == 1
                    ? AppColors.info.withValues(alpha: 0.12)
                    : Colors.transparent,
                side: BorderSide(
                  color: _selectedTabIndex == 1
                      ? AppColors.info
                      : AppColors.glassBorder,
                  width: _selectedTabIndex == 1 ? 1.5 : 1.0,
                ),
                padding: const EdgeInsets.symmetric(vertical: 10),
              ),
              onPressed: () => setState(() => _selectedTabIndex = 1),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFilters() {
    return AdminFilterBar(
      search: adminSearchField(
        hintText: 'Search by customer or booking ID',
        onChanged: (val) => setState(() => _searchQuery = val),
      ),
      controls: [
        adminDropdown<String>(
          value: _statusFilter,
          items: [
            'All',
            'Pending',
            'Confirmed',
            'Completed',
            'Cancelled',
          ].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
          onChanged: (val) => setState(() => _statusFilter = val!),
        ),
      ],
    );
  }

  Widget _buildCard(BookingModel item) {
    final paymentKey = item.paymentStatus.trim().toLowerCase();
    final isPaid = paymentKey == 'paid';
    final String paymentLabel;
    final Color paymentColor;
    switch (paymentKey) {
      case 'paid':
        paymentLabel = 'Paid';
        paymentColor = AppColors.success;
        break;
      case 'refunded':
        paymentLabel = 'Refunded';
        paymentColor = AppColors.info;
        break;
      case 'failed':
        paymentLabel = 'Payment failed';
        paymentColor = AppColors.error;
        break;
      case 'cancelled':
        paymentLabel = 'Payment cancelled';
        paymentColor = AppColors.error;
        break;
      case 'partially_paid':
        paymentLabel = 'Partially paid';
        paymentColor = AppColors.info;
        break;
      case 'pending':
      case '':
        paymentLabel = 'Payment pending';
        paymentColor = AppColors.warning;
        break;
      default:
        paymentLabel = _humanizeBooking(paymentKey);
        paymentColor = AppColors.warning;
    }
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.glassBorder),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.2),
            blurRadius: 10,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header Row
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 12,
            runSpacing: 8,
            children: [
              Text(
                'Booking ${adminShortRef(item.bookingId, length: 5)}',
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 16,
                  color: AppColors.textPrimary,
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: paymentColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: paymentColor.withValues(alpha: 0.35),
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      isPaid
                          ? Icons.check_circle_outline
                          : paymentColor == AppColors.error
                          ? Icons.error_outline
                          : Icons.schedule_rounded,
                      color: paymentColor,
                      size: 14,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      paymentLabel,
                      style: TextStyle(
                        color: paymentColor,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          // Details
          Text(
            'Event ${adminShortRef(item.eventId)} · Customer ${adminShortRef(item.customerId)}',
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13.5,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'Date: ${DateFormat.yMMMd().format(item.bookingDate.toDate())}',
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13.5,
            ),
          ),
          const SizedBox(height: 20),

          // Data Points
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Amount',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '₹${item.amount.toStringAsFixed(2)}',
                      style: const TextStyle(
                        color: AppColors.primary,
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Vendor',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      adminShortRef(item.vendorId),
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 24),

          // Footer Actions
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 12,
            runSpacing: 10,
            children: [
              AdminStatusPill(
                label: _humanizeBooking(item.status),
                color: item.status.toLowerCase() == 'cancelled'
                    ? AppColors.error
                    : item.status.toLowerCase() == 'completed'
                    ? AppColors.success
                    : AppColors.primary,
              ),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  if (item.fulfillmentStatus == 'review_pending') ...[
                    OutlinedButton.icon(
                      icon: const Icon(
                        Icons.verified_outlined,
                        color: AppColors.success,
                        size: 17,
                      ),
                      label: const Text(
                        'Approve completion',
                        style: TextStyle(
                          color: AppColors.success,
                          fontSize: 12.5,
                        ),
                      ),
                      style: OutlinedButton.styleFrom(
                        side: const BorderSide(color: AppColors.glassBorder),
                        minimumSize: const Size(0, 44),
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      onPressed: () => _reviewCompletion(item, true),
                    ),
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.warning,
                        side: const BorderSide(color: AppColors.glassBorder),
                        minimumSize: const Size(0, 44),
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      onPressed: () => _reviewCompletion(item, false),
                      child: const Text(
                        'Reject completion',
                        style: TextStyle(fontSize: 12.5),
                      ),
                    ),
                  ],
                  PopupMenuButton<String>(
                    tooltip: 'Booking actions',
                    color: AppColors.surface,
                    surfaceTintColor: Colors.transparent,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                      side: const BorderSide(color: AppColors.glassBorder),
                    ),
                    constraints: const BoxConstraints(minWidth: 190),
                    onSelected: (action) {
                      if (action == 'edit') {
                        _showDialog(item);
                      } else if (action == 'delete') {
                        _confirmDelete(item);
                      }
                    },
                    itemBuilder: (menuCtx) => const [
                      PopupMenuItem(
                        value: 'edit',
                        height: 44,
                        child: AdminMenuItem(
                          icon: Icons.edit_outlined,
                          label: 'Edit booking',
                        ),
                      ),
                      PopupMenuItem(
                        value: 'delete',
                        height: 44,
                        child: AdminMenuItem(
                          icon: Icons.delete_outline_rounded,
                          label: 'Delete booking',
                          color: AppColors.error,
                        ),
                      ),
                    ],
                    child: Container(
                      width: 44,
                      height: 44,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AppColors.glassBorder),
                      ),
                      child: const Icon(
                        Icons.more_horiz_rounded,
                        color: AppColors.textSecondary,
                        size: 20,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }

  String _humanizeBooking(String value) {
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

  Future<void> _reviewCompletion(BookingModel item, bool approve) async {
    final confirmed = await showAdminConfirm(
      context,
      title: approve ? 'Approve completion?' : 'Reject completion?',
      message: approve
          ? 'Approving confirms the vendor finished the work and unlocks settlement for this booking.'
          : 'Rejecting sends the completion back for follow-up. The vendor will need to resolve it before settlement.',
      confirmLabel: approve ? 'Approve' : 'Reject',
      destructive: !approve,
    );
    if (!confirmed) return;
    try {
      await FulfillmentApiService().reviewCompletion(
        bookingId: item.bookingId,
        approved: approve,
        reason: approve ? null : 'Rejected by admin during completion review',
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            approve
                ? 'Completion approved — settlement unlocked.'
                : 'Completion rejected.',
          ),
        ),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            "Couldn't update completion. Check your connection and try again.",
          ),
        ),
      );
    }
  }

  Future<void> _confirmDelete(BookingModel item) async {
    final confirmed = await showAdminConfirm(
      context,
      title: 'Delete this booking?',
      message: 'The booking record will be removed from the list. Related payments and settlements are not deleted automatically.',
      confirmLabel: 'Delete booking',
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await BookingsRepository.delete(item.bookingId);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Booking deleted.')));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            "Couldn't delete this booking. Check your connection and try again.",
          ),
        ),
      );
    }
  }

  void _showDialog(BookingModel? item) {
    showDialog(
      context: context,
      builder: (context) => _BookingFormDialog(item: item),
    );
  }
}

class _BookingFormDialog extends StatefulWidget {
  final BookingModel? item;
  const _BookingFormDialog({this.item});

  @override
  State<_BookingFormDialog> createState() => _BookingFormDialogState();
}

class _BookingFormDialogState extends State<_BookingFormDialog> {
  final _formKey = GlobalKey<FormState>();
  final _customerCtrl = TextEditingController();
  final _amountCtrl = TextEditingController();

  String? _selectedEvent;
  String? _selectedVendor;
  String? _selectedService;
  String? _selectedVenue;
  String? _selectedPackage;

  String _status = 'pending';
  String _paymentStatus = 'pending';
  DateTime _bookingDate = DateTime.now();

  List<Map<String, dynamic>> _events = [];
  List<Map<String, dynamic>> _vendors = [];
  List<Map<String, dynamic>> _services = [];
  List<Map<String, dynamic>> _venues = [];
  List<Map<String, dynamic>> _packages = [];
  bool _isLoadingData = true;

  @override
  void initState() {
    super.initState();
    if (widget.item != null) {
      _customerCtrl.text = widget.item!.customerId;
      _amountCtrl.text = widget.item!.amount.toString();
      _status = widget.item!.status;
      _paymentStatus = widget.item!.paymentStatus;
      _bookingDate = widget.item!.bookingDate.toDate();
    }
    _fetchMasterData();
  }

  Future<void> _fetchMasterData() async {
    try {
      final db = FirestoreConfig.instance;

      final snaps = await Future.wait([
        db.collection(Collections.events).limit(100).get(),
        db.collection(Collections.vendors).limit(100).get(),
        db.collection(Collections.services).limit(100).get(),
        db.collection(Collections.venues).limit(100).get(),
        db.collection(Collections.packages).limit(100).get(),
      ]);

      _events = snaps[0].docs
          .map((d) => {'id': d.id, 'name': d.data()['title'] ?? d.id})
          .toList();
      _vendors = snaps[1].docs
          .map((d) => {'id': d.id, 'name': d.data()['businessName'] ?? d.id})
          .toList();
      _services = snaps[2].docs
          .map((d) => {'id': d.id, 'name': d.data()['name'] ?? d.id})
          .toList();
      _venues = snaps[3].docs
          .map((d) => {'id': d.id, 'name': d.data()['name'] ?? d.id})
          .toList();
      _packages = snaps[4].docs
          .map((d) => {'id': d.id, 'name': d.data()['name'] ?? d.id})
          .toList();

      if (widget.item != null) {
        if (_events.any((e) => e['id'] == widget.item!.eventId))
          _selectedEvent = widget.item!.eventId;
        if (!_vendors.any((e) => e['id'] == widget.item!.vendorId)) {
          final vDoc = await db
              .collection(Collections.vendors)
              .doc(widget.item!.vendorId)
              .get();
          if (vDoc.exists) {
            _vendors.add({
              'id': vDoc.id,
              'name': vDoc.data()?['businessName'] ?? vDoc.id,
            });
          }
        }
        if (_vendors.any((e) => e['id'] == widget.item!.vendorId))
          _selectedVendor = widget.item!.vendorId;
        if (_services.any((e) => e['id'] == widget.item!.serviceId))
          _selectedService = widget.item!.serviceId;
        if (widget.item!.venueId != null) {
          if (!_venues.any((e) => e['id'] == widget.item!.venueId)) {
            final vnDoc = await db
                .collection(Collections.venues)
                .doc(widget.item!.venueId)
                .get();
            if (vnDoc.exists) {
              _venues.add({
                'id': vnDoc.id,
                'name': vnDoc.data()?['name'] ?? vnDoc.id,
              });
            }
          }
          if (_venues.any((e) => e['id'] == widget.item!.venueId))
            _selectedVenue = widget.item!.venueId;
        }
        if (widget.item!.packageId != null &&
            _packages.any((e) => e['id'] == widget.item!.packageId))
          _selectedPackage = widget.item!.packageId;
      }
    } catch (e) {
      debugPrint("Error fetching master data: $e");
    } finally {
      if (mounted) setState(() => _isLoadingData = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoadingData) {
      return const AlertDialog(
        content: SizedBox(
          height: 100,
          child: Center(child: CircularProgressIndicator()),
        ),
      );
    }

    if (widget.item == null) {
      return AlertDialog(
        title: const Text('New Booking'),
        content: const Text(
          'Bookings are created automatically via Quotation or RFQ acceptance.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Close'),
          ),
        ],
      );
    }

    return AlertDialog(
      title: const Text('Edit Booking'),
      content: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: _customerCtrl,
                decoration: const InputDecoration(
                  labelText: 'Customer ID (User ID)',
                ),
                validator: (v) => v!.isEmpty ? 'Required' : null,
              ),
              DropdownButtonFormField<String>(
                value: _selectedEvent,
                decoration: const InputDecoration(labelText: 'Event'),
                items: _events
                    .map(
                      (e) => DropdownMenuItem<String>(
                        value: e['id'],
                        child: Text(e['name']),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _selectedEvent = v),
                validator: (v) => v == null ? 'Required' : null,
              ),
              DropdownButtonFormField<String>(
                value: _selectedVendor,
                decoration: const InputDecoration(labelText: 'Vendor'),
                items: _vendors
                    .map(
                      (e) => DropdownMenuItem<String>(
                        value: e['id'],
                        child: Text(e['name']),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _selectedVendor = v),
                validator: (v) => v == null ? 'Required' : null,
              ),
              DropdownButtonFormField<String>(
                value: _selectedService,
                decoration: const InputDecoration(labelText: 'Service'),
                items: _services
                    .map(
                      (e) => DropdownMenuItem<String>(
                        value: e['id'],
                        child: Text(e['name']),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _selectedService = v),
                validator: (v) => v == null ? 'Required' : null,
              ),
              DropdownButtonFormField<String>(
                value: _selectedVenue,
                decoration: const InputDecoration(
                  labelText: 'Venue (Optional)',
                ),
                items: _venues
                    .map(
                      (e) => DropdownMenuItem<String>(
                        value: e['id'],
                        child: Text(e['name']),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _selectedVenue = v),
              ),
              DropdownButtonFormField<String>(
                value: _selectedPackage,
                decoration: const InputDecoration(
                  labelText: 'Package (Optional)',
                ),
                items: _packages
                    .map(
                      (e) => DropdownMenuItem<String>(
                        value: e['id'],
                        child: Text(e['name']),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _selectedPackage = v),
              ),
              TextFormField(
                controller: _amountCtrl,
                decoration: const InputDecoration(labelText: 'Amount (₹)'),
                keyboardType: TextInputType.number,
                validator: (v) {
                  if (v == null || v.isEmpty) return 'Required';
                  if (double.tryParse(v) == null)
                    return 'Must be a valid number';
                  return null;
                },
              ),
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Booking Date'),
                subtitle: Text(DateFormat.yMMMd().format(_bookingDate)),
                trailing: const Icon(Icons.calendar_today),
                onTap: () async {
                  final picked = await showDatePicker(
                    context: context,
                    initialDate: _bookingDate,
                    firstDate: DateTime(2000),
                    lastDate: DateTime(2100),
                  );
                  if (picked != null) setState(() => _bookingDate = picked);
                },
              ),
              DropdownButtonFormField<String>(
                value: _status,
                decoration: const InputDecoration(labelText: 'Booking Status'),
                items: ['pending', 'confirmed', 'completed', 'cancelled']
                    .map(
                      (e) => DropdownMenuItem(
                        value: e,
                        child: Text(e.toUpperCase()),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _status = v!),
              ),
              DropdownButtonFormField<String>(
                value: _paymentStatus,
                decoration: const InputDecoration(labelText: 'Payment Status'),
                items:
                    ['pending', 'partially_paid', 'paid', 'failed', 'refunded']
                        .map(
                          (e) => DropdownMenuItem(
                            value: e,
                            child: Text(e.toUpperCase()),
                          ),
                        )
                        .toList(),
                onChanged: (v) => setState(() => _paymentStatus = v!),
              ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Cancel'),
        ),
        ElevatedButton(onPressed: _save, child: const Text('Save')),
      ],
    );
  }

  void _save() async {
    if (!_formKey.currentState!.validate()) return;

    final item = BookingModel(
      bookingId: widget.item?.bookingId ?? '',
      eventId: _selectedEvent!,
      customerId: _customerCtrl.text.trim(),
      vendorId: _selectedVendor!,
      serviceId: _selectedService!,
      venueId: _selectedVenue,
      packageId: _selectedPackage,
      amount: double.parse(_amountCtrl.text.trim()),
      status: _status,
      paymentStatus: _paymentStatus,
      bookingDate: Timestamp.fromDate(_bookingDate),
      createdAt: widget.item?.createdAt ?? Timestamp.now(),
    );

    try {
      if (widget.item == null) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'Bookings must be created via Quotation/RFQ acceptance.',
              ),
            ),
          );
        }
        return;
      } else {
        await BookingsRepository.update(item);
      }
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              "Couldn't save changes. Check your connection and try again.",
            ),
          ),
        );
    }
  }
}
