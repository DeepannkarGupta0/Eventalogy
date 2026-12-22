import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../models/vendor_model.dart';
import '../../services/firestore/vendor_repository.dart';

import 'package:cloud_firestore/cloud_firestore.dart';

import '../../core/database/collections.dart';
import '../../core/firebase/firestore_config.dart';
import '../../services/admin_api_service.dart';
import 'admin_widgets.dart';

class AdminVendorsTab extends StatefulWidget {
  const AdminVendorsTab({super.key});

  @override
  State<AdminVendorsTab> createState() => _AdminVendorsTabState();
}

class _AdminVendorsTabState extends State<AdminVendorsTab> {
  String _searchQuery = '';
  String _statusFilter = 'All';
  String _verifiedFilter = 'All';

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(
          child: StreamBuilder<List<VendorModel>>(
            stream: VendorRepository.streamVendors(),
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.cloud_off_rounded,
                          color: AppColors.textSecondary,
                          size: 28,
                        ),
                        const SizedBox(height: 10),
                        const Text(
                          "Couldn't load vendors",
                          style: TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Check your connection and try again.',
                          style: TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 13,
                          ),
                        ),
                        const SizedBox(height: 12),
                        OutlinedButton(
                          onPressed: () => setState(() {}),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AppColors.textPrimary,
                            side: const BorderSide(
                              color: AppColors.glassBorder,
                            ),
                          ),
                          child: const Text('Try again'),
                        ),
                      ],
                    ),
                  ),
                );
              }
              if (!snapshot.hasData) {
                return const Center(
                  child: CircularProgressIndicator(color: AppColors.primary),
                );
              }

              var vendors = snapshot.data!;

              // Apply Search
              if (_searchQuery.isNotEmpty) {
                vendors = vendors
                    .where(
                      (v) =>
                          v.businessName.toLowerCase().contains(
                            _searchQuery.toLowerCase(),
                          ) ||
                          v.ownerName.toLowerCase().contains(
                            _searchQuery.toLowerCase(),
                          ),
                    )
                    .toList();
              }

              // Apply Status Filter
              if (_statusFilter != 'All') {
                vendors = vendors
                    .where((v) => v.status == _statusFilter.toLowerCase())
                    .toList();
              }

              // Apply Verified Filter
              if (_verifiedFilter != 'All') {
                final isVer = _verifiedFilter == 'Verified';
                vendors = vendors.where((v) => v.verified == isVer).toList();
              }

              if (vendors.isEmpty) {
                return const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      'No vendors match these filters.',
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
                itemCount: vendors.length,
                itemBuilder: (context, index) =>
                    _buildVendorCard(vendors[index]),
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
        hintText: 'Search business or owner',
        onChanged: (val) => setState(() => _searchQuery = val),
      ),
      controls: [
        adminDropdown<String>(
          value: _statusFilter,
          items: [
            'All',
            'Pending',
            'Active',
            'Suspended',
            'Inactive',
          ].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
          onChanged: (val) => setState(() => _statusFilter = val!),
        ),
        adminDropdown<String>(
          value: _verifiedFilter,
          items: [
            'All',
            'Verified',
            'Unverified',
          ].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
          onChanged: (val) => setState(() => _verifiedFilter = val!),
        ),
        adminPrimaryAction(
          label: 'New vendor',
          icon: Icons.add_rounded,
          onPressed: () => _showVendorDialog(null),
        ),
      ],
    );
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

  Widget _buildVendorCard(VendorModel vendor) {
    final isVerified = vendor.verified;
    final statusColor = vendor.status == 'active'
        ? AppColors.success
        : vendor.status == 'suspended'
        ? AppColors.error
        : AppColors.warning;
    final details = <String>[
      '${vendor.categoryIds.length} ${vendor.categoryIds.length == 1 ? 'category' : 'categories'}',
      '${vendor.serviceIds?.length ?? 0} ${(vendor.serviceIds?.length ?? 0) == 1 ? 'service' : 'services'}',
      if (vendor.basePrice != null)
        'Day rate ₹${vendor.basePrice!.toStringAsFixed(0)}',
    ];
    final canActivate = vendor.status != 'active';
    final canSuspend = vendor.status == 'active';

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
                  vendor.businessName,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                    height: 1.3,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  'Owner: ${vendor.ownerName}',
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 13,
                  ),
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    AdminStatusPill(
                      label: _titleCase(vendor.status),
                      color: statusColor,
                    ),
                    AdminStatusPill(
                      label: isVerified ? 'Verified' : 'Not verified',
                      color: isVerified
                          ? AppColors.success
                          : AppColors.textSecondary,
                      icon: isVerified
                          ? Icons.verified_outlined
                          : Icons.help_outline_rounded,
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
            tooltip: 'Vendor actions',
            color: AppColors.surface,
            surfaceTintColor: Colors.transparent,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: const BorderSide(color: AppColors.glassBorder),
            ),
            constraints: const BoxConstraints(minWidth: 200),
            onSelected: (action) {
              switch (action) {
                case 'edit':
                  _showVendorDialog(vendor);
                  break;
                case 'verify':
                  _verifyVendor(vendor);
                  break;
                case 'activate':
                  _changeStatus(vendor, 'active');
                  break;
                case 'suspend':
                  _confirmStatusChange(vendor, 'suspended');
                  break;
                case 'delete':
                  _confirmDelete(vendor);
                  break;
              }
            },
            itemBuilder: (menuCtx) => [
              const PopupMenuItem(
                value: 'edit',
                height: 44,
                child: AdminMenuItem(
                  icon: Icons.edit_outlined,
                  label: 'Edit details',
                ),
              ),
              if (!isVerified)
                const PopupMenuItem(
                  value: 'verify',
                  height: 44,
                  child: AdminMenuItem(
                    icon: Icons.verified_outlined,
                    label: 'Verify vendor',
                    color: AppColors.success,
                  ),
                ),
              if (canActivate)
                const PopupMenuItem(
                  value: 'activate',
                  height: 44,
                  child: AdminMenuItem(
                    icon: Icons.play_arrow_rounded,
                    label: 'Activate vendor',
                  ),
                ),
              if (canSuspend)
                const PopupMenuItem(
                  value: 'suspend',
                  height: 44,
                  child: AdminMenuItem(
                    icon: Icons.pause_rounded,
                    label: 'Suspend vendor',
                    color: AppColors.warning,
                  ),
                ),
              const PopupMenuItem(
                value: 'delete',
                height: 44,
                child: AdminMenuItem(
                  icon: Icons.delete_outline_rounded,
                  label: 'Delete vendor',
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

  void _showMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _verifyVendor(VendorModel vendor) async {
    try {
      try {
        await AdminApiService.verifyVendor(vendor.vendorId);
      } catch (_) {
        await VendorRepository.updateVendor(vendor.copyWith(verified: true));
      }
      _showMessage('${vendor.businessName} verified.');
    } catch (_) {
      _showMessage(
        "Couldn't verify this vendor. Check your connection and try again.",
      );
    }
  }

  Future<void> _changeStatus(VendorModel vendor, String status) async {
    try {
      try {
        await AdminApiService.changeVendorStatus(vendor.vendorId, status);
      } catch (_) {
        await VendorRepository.updateVendor(vendor.copyWith(status: status));
      }
      _showMessage(
        status == 'active'
            ? '${vendor.businessName} activated.'
            : '${vendor.businessName} suspended.',
      );
    } catch (_) {
      _showMessage(
        "Couldn't update this vendor. Check your connection and try again.",
      );
    }
  }

  Future<void> _confirmStatusChange(VendorModel vendor, String status) async {
    final confirmed = await showAdminConfirm(
      context,
      title: 'Suspend ${vendor.businessName}?',
      message: 'Suspended vendors are hidden from customers and cannot receive new enquiries until they are activated again.',
      confirmLabel: 'Suspend vendor',
      destructive: true,
    );
    if (confirmed) await _changeStatus(vendor, status);
  }

  Future<void> _confirmDelete(VendorModel vendor) async {
    final confirmed = await showAdminConfirm(
      context,
      title: 'Delete ${vendor.businessName}?',
      message: 'This removes the vendor profile from the platform. Existing bookings and records are not deleted.',
      confirmLabel: 'Delete vendor',
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await VendorRepository.deleteVendor(vendor.vendorId);
      _showMessage('${vendor.businessName} deleted.');
    } catch (_) {
      _showMessage(
        "Couldn't delete this vendor. Check your connection and try again.",
      );
    }
  }

  void _showVendorDialog(VendorModel? vendor) {
    showDialog(
      context: context,
      builder: (context) => _VendorFormDialog(vendor: vendor),
    );
  }
}

class _VendorFormDialog extends StatefulWidget {
  final VendorModel? vendor;
  const _VendorFormDialog({this.vendor});

  @override
  State<_VendorFormDialog> createState() => _VendorFormDialogState();
}

class _VendorFormDialogState extends State<_VendorFormDialog> {
  final _formKey = GlobalKey<FormState>();
  final _businessNameCtrl = TextEditingController();
  final _ownerNameCtrl = TextEditingController();
  final _userIdCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _gstCtrl = TextEditingController();
  final _descriptionCtrl = TextEditingController();

  String _status = 'pending';
  String? _pricingModel;
  bool _verified = false;

  List<String> _selectedCategories = [];
  List<String> _selectedServices = [];
  String? _selectedLocation;

  List<Map<String, dynamic>> _allCategories = [];
  List<Map<String, dynamic>> _allServices = [];
  List<Map<String, dynamic>> _allLocations = [];

  bool _isLoadingData = true;

  @override
  void initState() {
    super.initState();
    if (widget.vendor != null) {
      _businessNameCtrl.text = widget.vendor!.businessName;
      _ownerNameCtrl.text = widget.vendor!.ownerName;
      _userIdCtrl.text = widget.vendor!.userId;
      _emailCtrl.text = widget.vendor!.email ?? '';
      _phoneCtrl.text = widget.vendor!.phone ?? '';
      _gstCtrl.text = widget.vendor!.gstNumber ?? '';
      _descriptionCtrl.text = widget.vendor!.description ?? '';
      _status = widget.vendor!.status;
      _pricingModel = widget.vendor!.pricingModel;
      _verified = widget.vendor!.verified;
      _selectedCategories = List.from(widget.vendor!.categoryIds);
      _selectedServices = widget.vendor!.serviceIds != null
          ? List.from(widget.vendor!.serviceIds!)
          : [];
      _selectedLocation = widget.vendor!.locationId;
    }
    _fetchMasterData();
  }

  Future<void> _fetchMasterData() async {
    try {
      final db = FirestoreConfig.instance;

      final snaps = await Future.wait([
        db.collection(Collections.categories).limit(100).get(),
        db.collection(Collections.services).limit(100).get(),
        db.collection(Collections.locations).limit(1000).get(),
      ]);

      _allCategories = snaps[0].docs
          .map((d) => {'id': d.id, 'name': d.data()['name']})
          .toList();
      _allServices = snaps[1].docs
          .map((d) => {'id': d.id, 'name': d.data()['name']})
          .toList();
      _allLocations = snaps[2].docs
          .map((d) => {'id': d.id, 'name': d.data()['city'] ?? d.id})
          .toList();
    } catch (e) {
      debugPrint("Error fetching master data: \$e");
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
      title: Text(widget.vendor == null ? 'New Vendor' : 'Edit Vendor'),
      content: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: _userIdCtrl,
                decoration: const InputDecoration(labelText: 'User ID (Owner)'),
                validator: (v) => v!.isEmpty ? 'Required' : null,
              ),
              TextFormField(
                controller: _businessNameCtrl,
                decoration: const InputDecoration(labelText: 'Business Name'),
                validator: (v) => v!.isEmpty ? 'Required' : null,
              ),
              TextFormField(
                controller: _ownerNameCtrl,
                decoration: const InputDecoration(labelText: 'Owner Name'),
                validator: (v) => v!.isEmpty ? 'Required' : null,
              ),
              TextFormField(
                controller: _emailCtrl,
                decoration: const InputDecoration(
                  labelText: 'Email (Optional)',
                ),
              ),
              TextFormField(
                controller: _descriptionCtrl,
                decoration: const InputDecoration(
                  labelText: 'Description (Optional)',
                ),
                maxLines: 2,
              ),
              TextFormField(
                controller: _phoneCtrl,
                decoration: const InputDecoration(
                  labelText: 'Phone (Optional)',
                ),
              ),
              TextFormField(
                controller: _gstCtrl,
                decoration: const InputDecoration(
                  labelText: 'GST Number (Optional)',
                ),
              ),
              DropdownButtonFormField<String>(
                value: _status,
                decoration: const InputDecoration(labelText: 'Status'),
                items: ['pending', 'active', 'suspended', 'inactive']
                    .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                    .toList(),
                onChanged: (v) => setState(() => _status = v!),
              ),
              DropdownButtonFormField<String?>(
                value: _pricingModel,
                decoration: const InputDecoration(labelText: 'Pricing Model'),
                items: [
                  const DropdownMenuItem(value: null, child: Text('None')),
                  ...[
                    'fixed',
                    'per_person',
                    'hourly',
                    'custom',
                    'package',
                  ].map((s) => DropdownMenuItem(value: s, child: Text(s))),
                ],
                onChanged: (v) => setState(() => _pricingModel = v),
              ),
              CheckboxListTile(
                title: const Text('Verified'),
                value: _verified,
                onChanged: (v) => setState(() => _verified = v!),
              ),

              const Divider(),
              const Text(
                'Location',
                style: TextStyle(fontWeight: FontWeight.bold),
              ),
              DropdownButtonFormField<String?>(
                value: _selectedLocation,
                hint: const Text('Select Location'),
                items: [
                  const DropdownMenuItem(value: null, child: Text('None')),
                  ..._allLocations.map(
                    (l) => DropdownMenuItem<String>(
                      value: l['id'],
                      child: Text(l['name']),
                    ),
                  ),
                ],
                onChanged: (v) => setState(() => _selectedLocation = v),
              ),

              const Divider(),
              const Text(
                'Categories (Select multiple)',
                style: TextStyle(fontWeight: FontWeight.bold),
              ),
              Wrap(
                spacing: 8,
                children: _allCategories.map((cat) {
                  final isSelected = _selectedCategories.contains(cat['id']);
                  return FilterChip(
                    label: Text(cat['name']),
                    selected: isSelected,
                    onSelected: (selected) {
                      setState(() {
                        if (selected) {
                          _selectedCategories.add(cat['id']);
                        } else {
                          _selectedCategories.remove(cat['id']);
                        }
                      });
                    },
                  );
                }).toList(),
              ),

              const Divider(),
              const Text(
                'Services (Select multiple)',
                style: TextStyle(fontWeight: FontWeight.bold),
              ),
              Wrap(
                spacing: 8,
                children: _allServices.map((srv) {
                  final isSelected = _selectedServices.contains(srv['id']);
                  return FilterChip(
                    label: Text(srv['name']),
                    selected: isSelected,
                    onSelected: (selected) {
                      setState(() {
                        if (selected) {
                          _selectedServices.add(srv['id']);
                        } else {
                          _selectedServices.remove(srv['id']);
                        }
                      });
                    },
                  );
                }).toList(),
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
    if (_selectedCategories.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('At least one category is required')),
      );
      return;
    }

    final vendor = VendorModel(
      vendorId: widget.vendor?.vendorId ?? '',
      userId: _userIdCtrl.text.trim(),
      businessName: _businessNameCtrl.text.trim(),
      ownerName: _ownerNameCtrl.text.trim(),
      description: _descriptionCtrl.text.trim().isEmpty
          ? null
          : _descriptionCtrl.text.trim(),
      email: _emailCtrl.text.trim().isEmpty ? null : _emailCtrl.text.trim(),
      phone: _phoneCtrl.text.trim().isEmpty ? null : _phoneCtrl.text.trim(),
      status: _status,
      pricingModel: _pricingModel,
      verified: _verified,
      categoryIds: _selectedCategories,
      serviceIds: _selectedServices.isNotEmpty ? _selectedServices : null,
      locationId: _selectedLocation,
      gstNumber: _gstCtrl.text.trim().isEmpty ? null : _gstCtrl.text.trim(),
      createdAt: widget.vendor?.createdAt ?? Timestamp.now(),
    );

    try {
      if (widget.vendor == null) {
        await VendorRepository.createVendor(vendor);
      } else {
        await VendorRepository.updateVendor(vendor);
      }
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) {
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
}
