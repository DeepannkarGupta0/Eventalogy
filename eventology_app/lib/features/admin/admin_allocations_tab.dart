import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import 'admin_widgets.dart';
import '../../models/allocations_model.dart';
import '../../services/firestore/allocations_repository.dart';

import 'package:cloud_firestore/cloud_firestore.dart';

import '../../core/firebase/firestore_config.dart';
import '../../core/database/collections.dart';

import 'package:intl/intl.dart';

class AdminAllocationsTab extends StatefulWidget {
  const AdminAllocationsTab({super.key});

  @override
  State<AdminAllocationsTab> createState() => _AdminAllocationsTabState();
}

class _AdminAllocationsTabState extends State<AdminAllocationsTab> {
  String _searchQuery = '';
  String _statusFilter = 'All';

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(
          child: StreamBuilder<List<AllocationModel>>(
            stream: AllocationsRepository.stream(),
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      "Couldn't load allocations. Check your connection and try again.",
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
                          i.allocationId.toLowerCase().contains(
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
                      'No allocations match these filters.',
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
        hintText: 'Search by allocation or event ID',
        onChanged: (val) => setState(() => _searchQuery = val),
      ),
      controls: [
        adminDropdown<String>(
          value: _statusFilter,
          items:
              [
                    'All',
                    'pending',
                    'assigned',
                    'confirmed',
                    'completed',
                    'cancelled',
                  ]
                  .map(
                    (e) => DropdownMenuItem(
                      value: e,
                      child: Text(e == 'All' ? 'All statuses' : e),
                    ),
                  )
                  .toList(),
          onChanged: (val) => setState(() => _statusFilter = val!),
        ),
        adminPrimaryAction(
          label: 'New allocation',
          icon: Icons.add_rounded,
          onPressed: () => _showDialog(null),
        ),
      ],
    );
  }

  Widget _buildCard(AllocationModel item) {
    final parts = <String>[
      'Event ${adminShortRef(item.eventId)}',
      'Assigned by ${adminShortRef(item.assignedBy)}',
      if (item.vendorId != null && item.vendorId!.trim().isNotEmpty)
        'Vendor ${adminShortRef(item.vendorId)}',
      if (item.venueId != null && item.venueId!.trim().isNotEmpty)
        'Venue ${adminShortRef(item.venueId)}',
      if (item.serviceId != null && item.serviceId!.trim().isNotEmpty)
        'Service ${adminShortRef(item.serviceId)}',
    ];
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
                  'Allocation ${adminShortRef(item.allocationId)}',
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 8),
                AdminStatusPill(
                  label: item.status,
                  color: item.status.toLowerCase() == 'cancelled'
                      ? AppColors.error
                      : item.status.toLowerCase() == 'completed' ||
                            item.status.toLowerCase() == 'confirmed'
                      ? AppColors.success
                      : AppColors.warning,
                ),
                const SizedBox(height: 8),
                Text(
                  parts.join(' · '),
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                    height: 1.4,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Start: ${DateFormat.yMd().add_Hm().format(item.startTime.toDate())} · End: ${DateFormat.yMd().add_Hm().format(item.endTime.toDate())}',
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
            tooltip: 'Allocation actions',
            color: AppColors.surface,
            surfaceTintColor: Colors.transparent,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: const BorderSide(color: AppColors.glassBorder),
            ),
            constraints: const BoxConstraints(minWidth: 195),
            onSelected: (action) {
              if (action == 'edit') {
                _showDialog(item);
              } else if (action == 'delete') {
                _confirmDelete(item.allocationId);
              }
            },
            itemBuilder: (menuCtx) => const [
              PopupMenuItem(
                value: 'edit',
                height: 44,
                child: AdminMenuItem(
                  icon: Icons.edit_outlined,
                  label: 'Edit allocation',
                ),
              ),
              PopupMenuItem(
                value: 'delete',
                height: 44,
                child: AdminMenuItem(
                  icon: Icons.delete_outline_rounded,
                  label: 'Delete allocation',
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

  Future<void> _confirmDelete(String id) async {
    final confirmed = await showAdminConfirm(
      context,
      title: 'Delete this allocation?',
      message: 'This removes the allocation from the schedule. Related bookings and records stay on file.',
      confirmLabel: 'Delete allocation',
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await AllocationsRepository.delete(id);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Allocation deleted.')));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            "Couldn't delete this allocation. Check your connection and try again.",
          ),
        ),
      );
    }
  }

  void _showDialog(AllocationModel? item) {
    showDialog(
      context: context,
      builder: (context) => _AllocationFormDialog(item: item),
    );
  }
}

class _AllocationFormDialog extends StatefulWidget {
  final AllocationModel? item;
  const _AllocationFormDialog({this.item});

  @override
  State<_AllocationFormDialog> createState() => _AllocationFormDialogState();
}

class _AllocationFormDialogState extends State<_AllocationFormDialog> {
  final _formKey = GlobalKey<FormState>();
  final _assignedByCtrl = TextEditingController();

  String? _selectedEvent;
  String? _selectedVendor;
  String? _selectedVenue;
  String? _selectedService;

  String _status = 'pending';
  DateTime _startTime = DateTime.now();
  DateTime _endTime = DateTime.now().add(const Duration(hours: 1));

  List<Map<String, dynamic>> _events = [];
  List<Map<String, dynamic>> _vendors = [];
  List<Map<String, dynamic>> _venues = [];
  List<Map<String, dynamic>> _services = [];
  bool _isLoadingData = true;

  @override
  void initState() {
    super.initState();
    if (widget.item != null) {
      _assignedByCtrl.text = widget.item!.assignedBy;
      _status = widget.item!.status;
      _startTime = widget.item!.startTime.toDate();
      _endTime = widget.item!.endTime.toDate();
    }
    _fetchMasterData();
  }

  Future<void> _fetchMasterData() async {
    try {
      final db = FirestoreConfig.instance;

      final snaps = await Future.wait([
        db.collection(Collections.events).limit(100).get(),
        db.collection(Collections.vendors).limit(100).get(),
        db.collection(Collections.venues).limit(100).get(),
        db.collection(Collections.services).limit(100).get(),
      ]);

      _events = snaps[0].docs
          .map((d) => {'id': d.id, 'name': d.data()['title'] ?? d.id})
          .toList();
      _vendors = snaps[1].docs
          .map((d) => {'id': d.id, 'name': d.data()['businessName'] ?? d.id})
          .toList();
      _venues = snaps[2].docs
          .map((d) => {'id': d.id, 'name': d.data()['name'] ?? d.id})
          .toList();
      _services = snaps[3].docs
          .map((d) => {'id': d.id, 'name': d.data()['name'] ?? d.id})
          .toList();

      if (widget.item != null) {
        if (_events.any((e) => e['id'] == widget.item!.eventId))
          _selectedEvent = widget.item!.eventId;
        if (widget.item!.vendorId != null) {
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
          if (_venues.any((e) => e['id'] == widget.item!.venueId))
            _selectedVenue = widget.item!.venueId;
        }
        if (widget.item!.serviceId != null &&
            _services.any((e) => e['id'] == widget.item!.serviceId))
          _selectedService = widget.item!.serviceId;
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
      title: Text(widget.item == null ? 'New Allocation' : 'Edit Allocation'),
      content: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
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
                decoration: const InputDecoration(
                  labelText: 'Vendor (Optional)',
                ),
                items: _vendors
                    .map(
                      (e) => DropdownMenuItem<String>(
                        value: e['id'],
                        child: Text(e['name']),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _selectedVendor = v),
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
                value: _selectedService,
                decoration: const InputDecoration(
                  labelText: 'Service (Optional)',
                ),
                items: _services
                    .map(
                      (e) => DropdownMenuItem<String>(
                        value: e['id'],
                        child: Text(e['name']),
                      ),
                    )
                    .toList(),
                onChanged: (v) => setState(() => _selectedService = v),
              ),
              TextFormField(
                controller: _assignedByCtrl,
                decoration: const InputDecoration(
                  labelText: 'Assigned By (User ID)',
                ),
                validator: (v) => v!.isEmpty ? 'Required' : null,
              ),
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Start Time'),
                subtitle: Text(DateFormat.yMd().add_Hm().format(_startTime)),
                trailing: const Icon(Icons.access_time),
                onTap: () async {
                  final date = await showDatePicker(
                    context: context,
                    initialDate: _startTime,
                    firstDate: DateTime(2000),
                    lastDate: DateTime(2100),
                  );
                  if (date != null && mounted) {
                    final time = await showTimePicker(
                      context: context,
                      initialTime: TimeOfDay.fromDateTime(_startTime),
                    );
                    if (time != null)
                      setState(
                        () => _startTime = DateTime(
                          date.year,
                          date.month,
                          date.day,
                          time.hour,
                          time.minute,
                        ),
                      );
                  }
                },
              ),
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('End Time'),
                subtitle: Text(DateFormat.yMd().add_Hm().format(_endTime)),
                trailing: const Icon(Icons.access_time),
                onTap: () async {
                  final date = await showDatePicker(
                    context: context,
                    initialDate: _endTime,
                    firstDate: DateTime(2000),
                    lastDate: DateTime(2100),
                  );
                  if (date != null && mounted) {
                    final time = await showTimePicker(
                      context: context,
                      initialTime: TimeOfDay.fromDateTime(_endTime),
                    );
                    if (time != null)
                      setState(
                        () => _endTime = DateTime(
                          date.year,
                          date.month,
                          date.day,
                          time.hour,
                          time.minute,
                        ),
                      );
                  }
                },
              ),
              DropdownButtonFormField<String>(
                value: _status,
                decoration: const InputDecoration(labelText: 'Status'),
                items:
                    [
                          'pending',
                          'assigned',
                          'confirmed',
                          'completed',
                          'cancelled',
                        ]
                        .map(
                          (e) => DropdownMenuItem(
                            value: e,
                            child: Text(e.toUpperCase()),
                          ),
                        )
                        .toList(),
                onChanged: (v) => setState(() => _status = v!),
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

    if (_selectedVendor == null &&
        _selectedVenue == null &&
        _selectedService == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'At least one resource (Vendor, Venue, or Service) must be assigned.',
          ),
        ),
      );
      return;
    }
    if (_endTime.isBefore(_startTime) ||
        _endTime.isAtSameMomentAs(_startTime)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('End Time must be after Start Time.')),
      );
      return;
    }

    final item = AllocationModel(
      allocationId: widget.item?.allocationId ?? '',
      eventId: _selectedEvent!,
      vendorId: _selectedVendor,
      venueId: _selectedVenue,
      serviceId: _selectedService,
      assignedBy: _assignedByCtrl.text.trim(),
      status: _status,
      startTime: Timestamp.fromDate(_startTime),
      endTime: Timestamp.fromDate(_endTime),
      createdAt: widget.item?.createdAt ?? Timestamp.now(),
    );

    try {
      if (widget.item == null) {
        await AllocationsRepository.create(item);
      } else {
        await AllocationsRepository.update(item);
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
