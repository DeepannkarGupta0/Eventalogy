import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../models/location_model.dart';
import '../../services/firestore/location_repository.dart';
import 'admin_widgets.dart';

class AdminLocationsTab extends StatefulWidget {
  const AdminLocationsTab({super.key});

  @override
  State<AdminLocationsTab> createState() => _AdminLocationsTabState();
}

class _AdminLocationsTabState extends State<AdminLocationsTab> {
  String _searchQuery = '';
  int _reloadToken = 0;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
          child: Row(
            children: [
              const Expanded(
                child: Text(
                  'Locations',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              adminPrimaryAction(
                label: 'Add location',
                icon: Icons.add_rounded,
                onPressed: () => _showLocationDialog(context),
              ),
            ],
          ),
        ),
        AdminFilterBar(
          search: adminSearchField(
            hintText: 'Search by city, area or pincode',
            onChanged: (val) => setState(() => _searchQuery = val),
          ),
        ),
        Expanded(
          child: StreamBuilder<List<LocationModel>>(
            key: ValueKey(_reloadToken),
            stream: LocationRepository.streamLocations(),
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return AdminErrorState(
                  message: "Couldn't load locations. Check your connection and try again.",
                  onRetry: () => setState(() => _reloadToken++),
                );
              }
              if (snapshot.connectionState == ConnectionState.waiting &&
                  !snapshot.hasData) {
                return const Center(child: CircularProgressIndicator());
              }
              var locations = snapshot.data ?? [];
              final query = _searchQuery.trim().toLowerCase();
              if (query.isNotEmpty) {
                locations = locations
                    .where(
                      (loc) =>
                          loc.city.toLowerCase().contains(query) ||
                          loc.state.toLowerCase().contains(query) ||
                          loc.area.toLowerCase().contains(query) ||
                          loc.pincode.toLowerCase().contains(query),
                    )
                    .toList();
              }
              if (locations.isEmpty) {
                return const AdminEmptyState(
                  message: 'No locations found.',
                  icon: Icons.location_on_outlined,
                );
              }
              return ListView.builder(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                itemCount: locations.length,
                itemBuilder: (context, index) => _buildCard(locations[index]),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildCard(LocationModel loc) {
    final cityLine = [
      loc.city.trim(),
      loc.state.trim(),
    ].where((part) => part.isNotEmpty).join(', ');
    final hasArea = loc.area.trim().isNotEmpty;
    final hasCoords = loc.latitude != 0 || loc.longitude != 0;
    final placeLine = [
      loc.country.trim(),
      loc.pincode.trim(),
    ].where((part) => part.isNotEmpty).join(' · ');
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 10, 4, 10),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Padding(
              padding: EdgeInsets.only(top: 2),
              child: Icon(
                Icons.location_on_outlined,
                size: 18,
                color: AppColors.info,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    cityLine.isEmpty ? 'Location' : cityLine,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  if (hasArea) ...[
                    const SizedBox(height: 2),
                    Text(
                      loc.area.trim(),
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12.5,
                      ),
                    ),
                  ],
                  if (placeLine.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      placeLine,
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12.5,
                      ),
                    ),
                  ],
                  const SizedBox(height: 2),
                  Text(
                    hasCoords
                        ? 'Map coordinates on file'
                        : 'Map coordinates not set',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                    ),
                  ),
                ],
              ),
            ),
            PopupMenuButton<String>(
              tooltip: 'Location actions',
              color: AppColors.surface,
              onSelected: (action) {
                if (action == 'edit') {
                  _showLocationDialog(context, existing: loc);
                } else if (action == 'delete') {
                  _confirmDelete(loc);
                }
              },
              itemBuilder: (ctx) => const [
                PopupMenuItem(
                  value: 'edit',
                  child: AdminMenuItem(
                    icon: Icons.edit_outlined,
                    label: 'Edit location',
                  ),
                ),
                PopupMenuItem(
                  value: 'delete',
                  child: AdminMenuItem(
                    icon: Icons.delete_outline_rounded,
                    label: 'Delete location',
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
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _confirmDelete(LocationModel loc) async {
    final confirmed = await showAdminConfirm(
      context,
      title: 'Delete ${loc.city.isEmpty ? 'location' : loc.city}?',
      message: 'This removes the location from the catalog. Existing events and records keep their saved details.',
      confirmLabel: 'Delete location',
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await LocationRepository.deleteLocation(loc.locationId);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Location deleted.')));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            "Couldn't delete this location. Check your connection and try again.",
          ),
        ),
      );
    }
  }

  void _showLocationDialog(BuildContext context, {LocationModel? existing}) {
    showDialog<void>(
      context: context,
      builder: (ctx) => _LocationFormDialog(existing: existing),
    );
  }
}

class _LocationFormDialog extends StatefulWidget {
  final LocationModel? existing;
  const _LocationFormDialog({this.existing});

  @override
  State<_LocationFormDialog> createState() => _LocationFormDialogState();
}

class _LocationFormDialogState extends State<_LocationFormDialog> {
  final _formKey = GlobalKey<FormState>();
  final _countryCtrl = TextEditingController();
  final _stateCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _areaCtrl = TextEditingController();
  final _pincodeCtrl = TextEditingController();
  final _latCtrl = TextEditingController();
  final _lngCtrl = TextEditingController();
  bool _saving = false;
  String? _saveError;

  @override
  void initState() {
    super.initState();
    final existing = widget.existing;
    if (existing != null) {
      _countryCtrl.text = existing.country;
      _stateCtrl.text = existing.state;
      _cityCtrl.text = existing.city;
      _areaCtrl.text = existing.area;
      _pincodeCtrl.text = existing.pincode;
      if (existing.latitude != 0 || existing.longitude != 0) {
        _latCtrl.text = existing.latitude.toString();
        _lngCtrl.text = existing.longitude.toString();
      }
    }
  }

  @override
  void dispose() {
    _countryCtrl.dispose();
    _stateCtrl.dispose();
    _cityCtrl.dispose();
    _areaCtrl.dispose();
    _pincodeCtrl.dispose();
    _latCtrl.dispose();
    _lngCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isEdit = widget.existing != null;
    return AlertDialog(
      backgroundColor: AppColors.surface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      title: Text(
        isEdit ? 'Edit location' : 'Add location',
        style: const TextStyle(
          color: AppColors.textPrimary,
          fontSize: 17,
          fontWeight: FontWeight.w600,
        ),
      ),
      content: SizedBox(
        width: 460,
        child: SingleChildScrollView(
          child: Form(
            key: _formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                _field(
                  controller: _countryCtrl,
                  label: 'Country *',
                  validator: (val) => (val == null || val.trim().isEmpty)
                      ? 'Enter a country'
                      : null,
                ),
                const SizedBox(height: 10),
                _field(
                  controller: _stateCtrl,
                  label: 'State *',
                  validator: (val) => (val == null || val.trim().isEmpty)
                      ? 'Enter a state'
                      : null,
                ),
                const SizedBox(height: 10),
                _field(
                  controller: _cityCtrl,
                  label: 'City *',
                  validator: (val) => (val == null || val.trim().isEmpty)
                      ? 'Enter a city'
                      : null,
                ),
                const SizedBox(height: 10),
                _field(controller: _areaCtrl, label: 'Area'),
                const SizedBox(height: 10),
                _field(
                  controller: _pincodeCtrl,
                  label: 'Pincode',
                  validator: (val) {
                    if (val != null && val.trim().isNotEmpty) {
                      final regex = RegExp(r'^[a-zA-Z0-9\s-]{3,10}$');
                      if (!regex.hasMatch(val.trim())) {
                        return 'Use 3 to 10 letters or numbers';
                      }
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: _field(
                        controller: _latCtrl,
                        label: 'Latitude',
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                          signed: true,
                        ),
                        validator: (val) {
                          if (val != null && val.trim().isNotEmpty) {
                            final v = double.tryParse(val.trim());
                            if (v == null || v < -90 || v > 90) {
                              return 'Must be between -90 and 90';
                            }
                          }
                          return null;
                        },
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _field(
                        controller: _lngCtrl,
                        label: 'Longitude',
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                          signed: true,
                        ),
                        validator: (val) {
                          if (val != null && val.trim().isNotEmpty) {
                            final v = double.tryParse(val.trim());
                            if (v == null || v < -180 || v > 180) {
                              return 'Must be between -180 and 180';
                            }
                          }
                          return null;
                        },
                      ),
                    ),
                  ],
                ),
                if (_saveError != null) ...[
                  const SizedBox(height: 10),
                  Text(
                    _saveError!,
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
      ),
      actions: [
        TextButton(
          onPressed: _saving ? null : () => Navigator.pop(context),
          child: const Text('Cancel'),
        ),
        ElevatedButton(
          onPressed: _saving ? null : _save,
          child: Text(_saving ? 'Saving...' : 'Save'),
        ),
      ],
    );
  }

  Widget _field({
    required TextEditingController controller,
    required String label,
    String? Function(String?)? validator,
    TextInputType? keyboardType,
  }) {
    return TextFormField(
      controller: controller,
      enabled: !_saving,
      keyboardType: keyboardType,
      style: const TextStyle(color: AppColors.textPrimary, fontSize: 13.5),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(color: AppColors.textSecondary),
      ),
      validator: validator,
    );
  }

  Future<void> _save() async {
    if (_saving || !_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _saveError = null;
    });
    final newLoc = LocationModel(
      locationId: widget.existing?.locationId ?? '',
      country: _countryCtrl.text.trim(),
      state: _stateCtrl.text.trim(),
      city: _cityCtrl.text.trim(),
      area: _areaCtrl.text.trim(),
      pincode: _pincodeCtrl.text.trim(),
      latitude: double.tryParse(_latCtrl.text.trim()) ?? 0.0,
      longitude: double.tryParse(_lngCtrl.text.trim()) ?? 0.0,
    );
    try {
      if (widget.existing == null) {
        await LocationRepository.createLocation(newLoc);
      } else {
        await LocationRepository.updateLocation(newLoc);
      }
      if (!mounted) return;
      final messenger = ScaffoldMessenger.of(context);
      Navigator.pop(context);
      messenger.showSnackBar(const SnackBar(content: Text('Location saved.')));
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _saveError =
            "Couldn't save this location. Check your connection and try again.";
      });
    }
  }
}
