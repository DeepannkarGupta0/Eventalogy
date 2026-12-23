import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../models/events_model.dart';
import '../../services/firestore/events_repository.dart';

import 'package:cloud_firestore/cloud_firestore.dart';

import '../../core/firebase/firestore_config.dart';
import '../../core/database/collections.dart';

import 'package:intl/intl.dart';

import '../../services/admin_api_service.dart';
import 'admin_widgets.dart';

class AdminEventsTab extends StatefulWidget {
  const AdminEventsTab({super.key});

  @override
  State<AdminEventsTab> createState() => _AdminEventsTabState();
}

class _AdminEventsTabState extends State<AdminEventsTab> {
  String _searchQuery = '';
  String _statusFilter = 'All';

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(
          child: StreamBuilder<List<EventModel>>(
            stream: EventsRepository.stream(),
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      "Couldn't load events. Check your connection and try again.",
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13.5,
                      ),
                    ),
                  ),
                );
              }
              if (!snapshot.hasData) {
                return const Center(
                  child: CircularProgressIndicator(color: AppColors.primary),
                );
              }

              var items = snapshot.data!;

              if (_searchQuery.isNotEmpty) {
                items = items
                    .where(
                      (i) =>
                          i.title.toLowerCase().contains(
                            _searchQuery.toLowerCase(),
                          ) ||
                          i.eventId.toLowerCase().contains(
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

              if (items.isEmpty) {
                return const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      'No events match these filters.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 13.5,
                      ),
                    ),
                  ),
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
        hintText: 'Search by title',
        onChanged: (val) => setState(() => _searchQuery = val),
      ),
      controls: [
        adminDropdown<String>(
          value: _statusFilter,
          items: [
            'All',
            'Draft',
            'Planning',
            'Confirmed',
            'Completed',
            'Cancelled',
          ].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
          onChanged: (val) => setState(() => _statusFilter = val!),
        ),
        adminPrimaryAction(
          label: 'New event',
          icon: Icons.add_rounded,
          onPressed: () => _showDialog(null),
        ),
      ],
    );
  }

  Color _statusColor(String status) {
    switch (status.toLowerCase()) {
      case 'completed':
      case 'confirmed':
        return AppColors.success;
      case 'cancelled':
        return AppColors.error;
      case 'planning':
        return AppColors.info;
      default:
        return AppColors.warning;
    }
  }

  String _titleCase(String value) {
    return value
        .split(RegExp(r'[_\s]+'))
        .where((part) => part.isNotEmpty)
        .map(
          (part) =>
              '${part[0].toUpperCase()}${part.length > 1 ? part.substring(1).toLowerCase() : ''}',
        )
        .join(' ');
  }

  Widget _buildCard(EventModel item) {
    final details = <String>[
      DateFormat.yMMMd().format(item.eventDate.toDate()),
      if (item.guestCount != null) '${item.guestCount} guests',
      if (item.budget != null) '₹${item.budget!.toStringAsFixed(0)} budget',
    ];
    final canCancel =
        item.status.toLowerCase() != 'cancelled' &&
        item.status.toLowerCase() != 'completed';

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.fromLTRB(16, 14, 8, 14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.title,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                    height: 1.3,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    AdminStatusPill(
                      label: _titleCase(item.status),
                      color: _statusColor(item.status),
                    ),
                    if (item.paymentStatus != null &&
                        item.paymentStatus!.trim().isNotEmpty)
                      AdminStatusPill(
                        label: 'Payment: ${_titleCase(item.paymentStatus!)}',
                        color: item.paymentStatus!.toLowerCase() == 'paid'
                            ? AppColors.success
                            : AppColors.textSecondary,
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  details.join(' · '),
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                    height: 1.4,
                  ),
                ),
              ],
            ),
          ),
          PopupMenuButton<String>(
            tooltip: 'Event actions',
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
              } else if (action == 'cancel') {
                _confirmCancel(item);
              }
            },
            itemBuilder: (menuCtx) => [
              const PopupMenuItem(
                value: 'edit',
                height: 44,
                child: AdminMenuItem(
                  icon: Icons.edit_outlined,
                  label: 'Edit event',
                ),
              ),
              if (canCancel)
                const PopupMenuItem(
                  value: 'cancel',
                  height: 44,
                  child: AdminMenuItem(
                    icon: Icons.cancel_outlined,
                    label: 'Cancel event',
                    color: AppColors.error,
                  ),
                ),
            ],
            child: const SizedBox(
              width: 44,
              height: 44,
              child: Icon(
                Icons.more_vert_rounded,
                color: AppColors.textSecondary,
                size: 20,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _confirmCancel(EventModel item) async {
    final confirmed = await showAdminConfirm(
      context,
      title: 'Cancel ${item.title}?',
      message: 'The event will be marked as cancelled. Existing bookings and payments stay on record for follow-up.',
      confirmLabel: 'Cancel event',
      cancelLabel: 'Keep event',
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await AdminApiService.cancelEvent(item.eventId);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Event cancelled.')));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            "Couldn't cancel this event. Check your connection and try again.",
          ),
        ),
      );
    }
  }

  void _showDialog(EventModel? item) {
    showDialog(
      context: context,
      builder: (context) => _EventFormDialog(item: item),
    );
  }
}

class _EventFormDialog extends StatefulWidget {
  final EventModel? item;
  const _EventFormDialog({this.item});

  @override
  State<_EventFormDialog> createState() => _EventFormDialogState();
}

class _EventFormDialogState extends State<_EventFormDialog> {
  final _formKey = GlobalKey<FormState>();
  final _titleCtrl = TextEditingController();
  final _customerCtrl = TextEditingController();
  final _guestCountCtrl = TextEditingController();
  final _budgetCtrl = TextEditingController();
  final _reqsCtrl = TextEditingController();

  String? _selectedEventType;
  String? _selectedLocation;
  String? _selectedVenue;
  String _status = 'draft';
  String? _paymentStatus;
  DateTime _eventDate = DateTime.now();

  List<Map<String, dynamic>> _eventTypes = [];
  List<Map<String, dynamic>> _locations = [];
  List<Map<String, dynamic>> _venues = [];
  bool _isLoadingData = true;

  @override
  void initState() {
    super.initState();
    if (widget.item != null) {
      _titleCtrl.text = widget.item!.title;
      _customerCtrl.text = widget.item!.customerId;
      _guestCountCtrl.text = widget.item!.guestCount?.toString() ?? '';
      _budgetCtrl.text = widget.item!.budget?.toString() ?? '';
      _reqsCtrl.text = widget.item!.requirements?['notes'] ?? '';
      _status = widget.item!.status;
      _paymentStatus = widget.item!.paymentStatus;
      _eventDate = widget.item!.eventDate.toDate();
    }
    _fetchMasterData();
  }

  Future<void> _fetchMasterData() async {
    try {
      final db = FirestoreConfig.instance;

      final snaps = await Future.wait([
        db.collection(Collections.eventTypes).limit(100).get(),
        db.collection(Collections.locations).limit(1000).get(),
        db.collection(Collections.venues).limit(100).get(),
      ]);

      _eventTypes = snaps[0].docs
          .map((d) => {'id': d.id, 'name': d.data()['name']})
          .toList();
      _locations = snaps[1].docs
          .map(
            (d) => {
              'id': d.id,
              'name': d.data()['name'] ?? d.data()['city'] ?? d.id,
            },
          )
          .toList();
      _venues = snaps[2].docs
          .map((d) => {'id': d.id, 'name': d.data()['name'] ?? d.id})
          .toList();

      if (widget.item != null) {
        if (_eventTypes.any((e) => e['id'] == widget.item!.eventTypeId)) {
          _selectedEventType = widget.item!.eventTypeId;
        }
        if (widget.item!.locationId != null) {
          if (!_locations.any((e) => e['id'] == widget.item!.locationId)) {
            final lDoc = await db
                .collection(Collections.locations)
                .doc(widget.item!.locationId)
                .get();
            if (lDoc.exists) {
              _locations.add({
                'id': lDoc.id,
                'name': lDoc.data()?['name'] ?? lDoc.data()?['city'] ?? lDoc.id,
              });
            }
          }
          if (_locations.any((e) => e['id'] == widget.item!.locationId)) {
            _selectedLocation = widget.item!.locationId;
          }
        }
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
          if (_venues.any((e) => e['id'] == widget.item!.venueId)) {
            _selectedVenue = widget.item!.venueId;
          }
        }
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

    return AlertDialog(
      title: Text(widget.item == null ? 'New Event' : 'Edit Event'),
      content: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: _titleCtrl,
                decoration: const InputDecoration(labelText: 'Event Title'),
                validator: (v) => v!.isEmpty ? 'Required' : null,
              ),
              TextFormField(
                controller: _customerCtrl,
                decoration: const InputDecoration(
                  labelText: 'Customer ID (User ID)',
                ),
                validator: (v) => v!.isEmpty ? 'Required' : null,
              ),
              DropdownButtonFormField<String>(
                value: _selectedEventType,
                decoration: const InputDecoration(labelText: 'Event Type'),
                items: _eventTypes
                    .map(
                      (e) => DropdownMenuItem<String>(
                        value: e['id'],
                        child: Text(e['name']),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _selectedEventType = v),
                validator: (v) => v == null ? 'Required' : null,
              ),
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Event Date'),
                subtitle: Text(DateFormat.yMMMd().format(_eventDate)),
                trailing: const Icon(Icons.calendar_today),
                onTap: () async {
                  final picked = await showDatePicker(
                    context: context,
                    initialDate: _eventDate,
                    firstDate: DateTime(2000),
                    lastDate: DateTime(2100),
                  );
                  if (picked != null) setState(() => _eventDate = picked);
                },
              ),
              TextFormField(
                controller: _guestCountCtrl,
                decoration: const InputDecoration(
                  labelText: 'Guest Count (Optional)',
                ),
                keyboardType: TextInputType.number,
                validator: (v) {
                  if (v != null && v.isNotEmpty && int.tryParse(v) == null)
                    return 'Must be a valid integer';
                  return null;
                },
              ),
              TextFormField(
                controller: _budgetCtrl,
                decoration: const InputDecoration(
                  labelText: 'Budget (Optional)',
                ),
                keyboardType: TextInputType.number,
                validator: (v) {
                  if (v != null && v.isNotEmpty && double.tryParse(v) == null)
                    return 'Must be a valid number';
                  return null;
                },
              ),
              DropdownButtonFormField<String>(
                value: _selectedLocation,
                decoration: const InputDecoration(
                  labelText: 'Location (Optional)',
                ),
                items: _locations
                    .map(
                      (e) => DropdownMenuItem<String>(
                        value: e['id'],
                        child: Text(e['name']),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _selectedLocation = v),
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
                value: _status,
                decoration: const InputDecoration(labelText: 'Status'),
                items:
                    ['draft', 'planning', 'confirmed', 'completed', 'cancelled']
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
                decoration: const InputDecoration(
                  labelText: 'Payment Status (Optional)',
                ),
                items:
                    ['pending', 'partially_paid', 'paid', 'failed', 'refunded']
                        .map(
                          (e) => DropdownMenuItem(
                            value: e,
                            child: Text(e.toUpperCase()),
                          ),
                        )
                        .toList(),
                onChanged: (v) => setState(() => _paymentStatus = v),
              ),
              TextFormField(
                controller: _reqsCtrl,
                decoration: const InputDecoration(
                  labelText: 'Requirements/Notes (Optional)',
                ),
                maxLines: 2,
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

    // Preserve other requirement keys (services, location details, etc.) when
    // an admin edits only the notes field.
    final requirements = <String, dynamic>{...?widget.item?.requirements};
    final notes = _reqsCtrl.text.trim();
    if (notes.isEmpty) {
      requirements.remove('notes');
    } else {
      requirements['notes'] = notes;
    }

    final item = EventModel(
      eventId: widget.item?.eventId ?? '',
      customerId: _customerCtrl.text.trim(),
      eventTypeId: _selectedEventType!,
      title: _titleCtrl.text.trim(),
      eventDate: Timestamp.fromDate(_eventDate),
      guestCount: _guestCountCtrl.text.trim().isEmpty
          ? null
          : int.parse(_guestCountCtrl.text.trim()),
      budget: _budgetCtrl.text.trim().isEmpty
          ? null
          : double.parse(_budgetCtrl.text.trim()),
      locationId: _selectedLocation,
      venueId: _selectedVenue,
      requirements: requirements.isEmpty ? null : requirements,
      status: _status,
      paymentStatus: _paymentStatus,
      createdAt: widget.item?.createdAt ?? Timestamp.now(),
    );

    try {
      if (widget.item == null) {
        await EventsRepository.create(item);
      } else {
        await EventsRepository.update(item);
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
