import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../core/theme/app_colors.dart';
import '../../../models/equipment_item_model.dart';
import '../../../services/vendor_gear_api_service.dart';
import '../../../services/csv_picker_stub.dart'
    if (dart.library.js_interop) '../../../services/csv_picker_web.dart';

/// Vendor gear list: submit real equipment for admin verification.
/// Submitted items stay draft/inactive until an admin approves them.
class VendorGearView extends StatefulWidget {
  const VendorGearView({super.key});

  @override
  State<VendorGearView> createState() => _VendorGearViewState();
}

class _VendorGearViewState extends State<VendorGearView> {
  final VendorGearApiService _api = VendorGearApiService();
  List<EquipmentItemModel> _items = [];
  List<Map<String, dynamic>> _templates = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _reload();
  }

  Future<void> _reload() async {
    if (mounted) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final results = await Future.wait([_api.list(), _api.templates()]);
      if (!mounted) return;
      setState(() {
        _items = results[0] as List<EquipmentItemModel>;
        _templates = results[1] as List<Map<String, dynamic>>;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _openForm({EquipmentItemModel? existing}) async {
    final saved = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _VendorGearFormDialog(
        api: _api,
        templates: _templates,
        existing: existing,
      ),
    );
    if (saved == true) await _reload();
  }

  Future<void> _openImport() async {
    final created = await showDialog<int>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _VendorCsvDialog(api: _api),
    );
    if (created != null && created > 0) await _reload();
  }

  Future<void> _delete(EquipmentItemModel item) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        surfaceTintColor: Colors.transparent,
        title: const Text(
          'Delete draft item?',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w700,
          ),
        ),
        content: Text(
          '"${item.name}" will be removed from your gear submissions.',
          style: const TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13,
            height: 1.4,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text(
              'Cancel',
              style: TextStyle(color: AppColors.textSecondary),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.error,
              foregroundColor: Colors.black,
              elevation: 0,
            ),
            child: const Text(
              'Delete draft',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await _api.delete(item.equipmentId);
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Deleted draft "${item.name}".')));
      await _reload();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.background,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          tooltip: 'Back',
          icon: const Icon(
            Icons.arrow_back_rounded,
            color: AppColors.textPrimary,
          ),
          onPressed: () {
            if (context.canPop()) {
              context.pop();
            } else {
              context.go('/vendor');
            }
          },
        ),
        title: const Text(
          'Gear & equipment',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 15.5,
            fontWeight: FontWeight.w700,
          ),
        ),
        actions: [
          IconButton(
            tooltip: 'Import gear CSV',
            onPressed: _loading ? null : _openImport,
            icon: const Icon(
              Icons.upload_file_outlined,
              color: AppColors.textPrimary,
            ),
          ),
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: ElevatedButton.icon(
              onPressed: _loading ? null : () => _openForm(),
              icon: const Icon(
                Icons.add_rounded,
                size: 17,
                color: Colors.black,
              ),
              label: const Text(
                'Submit gear',
                style: TextStyle(
                  color: Colors.black,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.black,
                elevation: 0,
                minimumSize: const Size(0, 40),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(9),
                ),
              ),
            ),
          ),
        ],
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.cloud_off_rounded,
                size: 34,
                color: AppColors.textSecondary,
              ),
              const SizedBox(height: 10),
              Text(
                _error!,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 13,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 12),
              OutlinedButton(
                onPressed: _reload,
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.textPrimary,
                  side: const BorderSide(color: AppColors.glassBorder),
                ),
                child: const Text('Try again'),
              ),
            ],
          ),
        ),
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 30),
      children: [
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: AppColors.info.withValues(alpha: 0.08),
            borderRadius: BorderRadius.circular(11),
            border: Border.all(color: AppColors.info.withValues(alpha: 0.25)),
          ),
          child: const Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.fact_check_outlined, size: 17, color: AppColors.info),
              SizedBox(width: 9),
              Expanded(
                child: Text(
                  'Submit real equipment with accurate dimensions and prices. Items stay hidden from customers until an admin verifies and activates them. Approved items are locked for vendor editing.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.2,
                    height: 1.4,
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (_items.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 44),
            child: Column(
              children: [
                Icon(
                  Icons.inventory_2_outlined,
                  size: 34,
                  color: AppColors.textSecondary,
                ),
                SizedBox(height: 10),
                Text(
                  'No gear submitted yet. Add speakers, lights, tables or other real tools for admin review.',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 13,
                    height: 1.4,
                  ),
                ),
              ],
            ),
          )
        else
          ..._items.map(_buildCard),
      ],
    );
  }

  Widget _buildCard(EquipmentItemModel item) {
    final approved = item.verified;
    final statusColor = approved
        ? AppColors.success
        : item.active
        ? AppColors.warning
        : AppColors.warning;
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.fromLTRB(14, 12, 6, 12),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(
              color: AppColors.primary.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(
              Icons.inventory_2_outlined,
              color: AppColors.primary,
              size: 19,
            ),
          ),
          const SizedBox(width: 11),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 7,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(
                      item.name,
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: statusColor.withValues(alpha: 0.13),
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(
                          color: statusColor.withValues(alpha: 0.35),
                        ),
                      ),
                      child: Text(
                        approved ? 'Approved' : 'Pending admin review',
                        style: TextStyle(
                          color: statusColor,
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  '${item.categoryLabel} · ${_fmt(item.footprintWidthM)}×${_fmt(item.footprintDepthM)}×${_fmt(item.heightM)}m'
                  '${item.unitPriceInr == null ? '' : ' · ₹${_fmt(item.unitPriceInr!)}'}',
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12,
                  ),
                ),
                if ((item.notes ?? '').isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    item.notes!,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 11.5,
                      height: 1.35,
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (!approved)
            IconButton(
              tooltip: 'Edit submission',
              onPressed: () => _openForm(existing: item),
              icon: const Icon(
                Icons.edit_outlined,
                size: 19,
                color: AppColors.info,
              ),
            ),
          if (!approved)
            IconButton(
              tooltip: 'Delete draft',
              onPressed: () => _delete(item),
              icon: const Icon(
                Icons.delete_outline_rounded,
                size: 19,
                color: AppColors.error,
              ),
            ),
        ],
      ),
    );
  }
}

String _fmt(double v) {
  if (v == v.roundToDouble()) return v.toStringAsFixed(0);
  return v
      .toStringAsFixed(2)
      .replaceFirst(RegExp(r'0+$'), '')
      .replaceFirst(RegExp(r'\.$'), '');
}

class _VendorGearFormDialog extends StatefulWidget {
  final VendorGearApiService api;
  final List<Map<String, dynamic>> templates;
  final EquipmentItemModel? existing;

  const _VendorGearFormDialog({
    required this.api,
    required this.templates,
    this.existing,
  });

  @override
  State<_VendorGearFormDialog> createState() => _VendorGearFormDialogState();
}

class _VendorGearFormDialogState extends State<_VendorGearFormDialog> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _name;
  late final TextEditingController _width;
  late final TextEditingController _depth;
  late final TextEditingController _height;
  late final TextEditingController _clearance;
  late final TextEditingController _weight;
  late final TextEditingController _power;
  late final TextEditingController _priceInr;
  late final TextEditingController _notes;
  String _category = 'speaker';
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final e = widget.existing;
    _name = TextEditingController(text: e?.name ?? '');
    _width = TextEditingController(
      text: e == null ? '' : _fmt(e.footprintWidthM),
    );
    _depth = TextEditingController(
      text: e == null ? '' : _fmt(e.footprintDepthM),
    );
    _height = TextEditingController(text: e == null ? '' : _fmt(e.heightM));
    _clearance = TextEditingController(
      text: e == null ? '' : _fmt(e.clearanceM),
    );
    _weight = TextEditingController(
      text: e?.weightKg == null ? '' : _fmt(e!.weightKg!),
    );
    _power = TextEditingController(
      text: e?.powerDrawW == null ? '' : _fmt(e!.powerDrawW!),
    );
    _priceInr = TextEditingController(
      text: e == null || e.unitPricePaise == null
          ? ''
          : _fmt(e.unitPricePaise! / 100.0),
    );
    _notes = TextEditingController(text: e?.notes ?? '');
    if (e != null) {
      _category = e.category;
    } else if (widget.templates.isNotEmpty) {
      _category = (widget.templates.first['key'] ?? 'speaker').toString();
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _width.dispose();
    _depth.dispose();
    _height.dispose();
    _clearance.dispose();
    _weight.dispose();
    _power.dispose();
    _priceInr.dispose();
    _notes.dispose();
    super.dispose();
  }

  void _applyTemplate(String key) {
    Map<String, dynamic>? t;
    for (final item in widget.templates) {
      if ((item['key'] ?? '').toString() == key) {
        t = item;
        break;
      }
    }
    if (t == null || widget.existing != null) return;
    void fill(TextEditingController c, dynamic v) {
      if (v == null) return;
      final n = v is num ? v.toDouble() : double.tryParse(v.toString());
      if (n != null && c.text.trim().isEmpty) c.text = _fmt(n);
    }

    fill(_width, t['defaultWidthM']);
    fill(_depth, t['defaultDepthM']);
    fill(_height, t['defaultHeightM']);
    fill(_clearance, t['defaultClearanceM']);
    fill(_weight, t['defaultWeightKg']);
    fill(_power, t['defaultPowerDrawW']);
  }

  InputDecoration _dec(String label, {String? hint}) => InputDecoration(
    labelText: label,
    hintText: hint,
    labelStyle: const TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
    hintStyle: TextStyle(
      color: AppColors.textSecondary.withValues(alpha: 0.55),
      fontSize: 12,
    ),
    filled: true,
    fillColor: AppColors.surfaceLighter.withValues(alpha: 0.55),
    isDense: true,
    contentPadding: const EdgeInsets.symmetric(horizontal: 11, vertical: 11),
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(9),
      borderSide: const BorderSide(color: AppColors.glassBorder),
    ),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(9),
      borderSide: const BorderSide(color: AppColors.glassBorder),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(9),
      borderSide: BorderSide(color: AppColors.primary.withValues(alpha: 0.7)),
    ),
  );

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    double? n(TextEditingController c) {
      final t = c.text.trim();
      return t.isEmpty ? null : double.tryParse(t);
    }

    final price = n(_priceInr);
    final payload = <String, dynamic>{
      'name': _name.text.trim(),
      'category': _category,
      'footprintWidthM': n(_width),
      'footprintDepthM': n(_depth),
      'heightM': n(_height),
      'clearanceM': n(_clearance),
      'weightKg': n(_weight),
      'powerDrawW': n(_power),
      'unitPricePaise': price == null ? null : (price * 100).round(),
      'notes': _notes.text.trim().isEmpty ? null : _notes.text.trim(),
    };
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      if (widget.existing == null) {
        await widget.api.submit(payload);
      } else {
        await widget.api.update(widget.existing!.equipmentId, payload);
      }
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = e.toString();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = <DropdownMenuItem<String>>[];
    for (final t in widget.templates) {
      final key = (t['key'] ?? '').toString();
      if (key.isEmpty) continue;
      items.add(
        DropdownMenuItem(
          value: key,
          child: Text(
            (t['label'] ?? key).toString(),
            style: const TextStyle(fontSize: 12.5),
          ),
        ),
      );
    }
    if (items.isNotEmpty && !items.any((i) => i.value == _category)) {
      items.add(
        DropdownMenuItem(
          value: _category,
          child: Text(_category, style: const TextStyle(fontSize: 12.5)),
        ),
      );
    }
    return AlertDialog(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      insetPadding: const EdgeInsets.all(20),
      title: Text(
        widget.existing == null ? 'Submit gear for review' : 'Edit draft gear',
        style: const TextStyle(
          color: AppColors.textPrimary,
          fontSize: 16.5,
          fontWeight: FontWeight.w700,
        ),
      ),
      content: SizedBox(
        width: 520,
        child: Form(
          key: _formKey,
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: [
                if (_error != null) ...[
                  Container(
                    padding: const EdgeInsets.all(9),
                    margin: const EdgeInsets.only(bottom: 10),
                    decoration: BoxDecoration(
                      color: AppColors.error.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: AppColors.error.withValues(alpha: 0.35),
                      ),
                    ),
                    child: Text(
                      _error!,
                      style: const TextStyle(
                        color: AppColors.error,
                        fontSize: 12,
                        height: 1.35,
                      ),
                    ),
                  ),
                ],
                TextFormField(
                  controller: _name,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: _dec(
                    'Equipment name *',
                    hint: 'e.g. JBL SRX 725',
                  ),
                  validator: (v) => (v ?? '').trim().length < 2
                      ? 'Enter at least 2 characters'
                      : null,
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  value: items.any((i) => i.value == _category)
                      ? _category
                      : null,
                  isExpanded: true,
                  dropdownColor: AppColors.surface,
                  decoration: _dec('Category *'),
                  items: items,
                  onChanged: (v) {
                    if (v == null) return;
                    setState(() {
                      _category = v;
                      _applyTemplate(v);
                    });
                  },
                  validator: (v) =>
                      (v == null || v.isEmpty) ? 'Required' : null,
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _width,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: _dec('Width (m) *'),
                        validator: (v) {
                          final n = double.tryParse((v ?? '').trim());
                          return n == null || n <= 0 ? 'Positive number' : null;
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextFormField(
                        controller: _depth,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: _dec('Depth (m) *'),
                        validator: (v) {
                          final n = double.tryParse((v ?? '').trim());
                          return n == null || n <= 0 ? 'Positive number' : null;
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _height,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: _dec('Height (m)'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextFormField(
                        controller: _clearance,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: _dec('Clearance (m)'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _weight,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: _dec('Weight (kg)'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextFormField(
                        controller: _power,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: _dec('Power draw (W)'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _priceInr,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: _dec('Rental price per unit', hint: 'INR'),
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _notes,
                  maxLines: 2,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: _dec(
                    'Notes for admin review',
                    hint: 'Stand included, cable, rate-card validity, etc.',
                  ),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Admin review is required. Submitted gear is not visible to customers or the space planner until approved.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.3,
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _saving ? null : () => Navigator.of(context).pop(false),
          child: const Text(
            'Cancel',
            style: TextStyle(color: AppColors.textSecondary),
          ),
        ),
        ElevatedButton(
          onPressed: _saving ? null : _save,
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.primary,
            foregroundColor: Colors.black,
            elevation: 0,
            minimumSize: const Size(0, 42),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(9),
            ),
          ),
          child: Text(
            _saving
                ? 'Saving…'
                : (widget.existing == null
                      ? 'Submit for review'
                      : 'Save draft'),
            style: const TextStyle(
              color: Colors.black,
              fontWeight: FontWeight.w700,
              fontSize: 13,
            ),
          ),
        ),
      ],
    );
  }
}

class _VendorCsvDialog extends StatefulWidget {
  final VendorGearApiService api;

  const _VendorCsvDialog({required this.api});

  @override
  State<_VendorCsvDialog> createState() => _VendorCsvDialogState();
}

class _VendorCsvDialogState extends State<_VendorCsvDialog> {
  final TextEditingController _csv = TextEditingController(
    text: 'name,category,footprintWidthM,footprintDepthM,heightM,unitPriceInr,notes',
  );
  bool _busy = false;
  bool _picking = false;
  String? _fileName;
  String? _error;
  List<String> _rowErrors = const [];
  int? _createdCount;
  int? _totalRows;

  @override
  void dispose() {
    _csv.dispose();
    super.dispose();
  }

  Future<void> _pick() async {
    setState(() => _picking = true);
    try {
      final file = await pickCsvFile();
      if (!mounted) return;
      setState(() {
        _picking = false;
        if (file != null) {
          _csv.text = file.content;
          _fileName = file.name;
          _error = null;
        }
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _picking = false;
        _error = 'Could not read that file. Paste the CSV text instead.';
      });
    }
  }

  Future<void> _import() async {
    final csv = _csv.text.trim();
    if (!csv.contains('\n') || csv.split('\n').length < 2) {
      setState(() => _error = 'Add a header row and at least one gear row.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _rowErrors = const [];
      _createdCount = null;
      _totalRows = null;
    });
    try {
      final res = await widget.api.importCsv(csv);
      if (!mounted) return;
      setState(() {
        _busy = false;
        _createdCount = res.created.length;
        _totalRows = res.totalRows;
        _rowErrors = res.errors
            .map(
              (e) =>
                  'Row ${e['row']}: ${e['errors'] is List ? (e['errors'] as List).join(' ') : e['errors']}',
            )
            .toList();
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e.toString();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      insetPadding: const EdgeInsets.all(20),
      title: const Text(
        'Import gear CSV',
        style: TextStyle(
          color: AppColors.textPrimary,
          fontSize: 17,
          fontWeight: FontWeight.w700,
        ),
      ),
      content: SizedBox(
        width: 580,
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Paste or choose a CSV with a header row. Valid rows are saved as unverified drafts for admin review; invalid rows are listed, never silently skipped.',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12.2,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'Required: name, category, footprintWidthM, footprintDepthM\nOptional: heightM, clearanceM, weightKg, powerDrawW, voltageV, unitPriceInr, notes',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 11.3,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 9),
              Row(
                children: [
                  OutlinedButton.icon(
                    onPressed: _busy || _picking ? null : _pick,
                    icon: const Icon(
                      Icons.folder_open_rounded,
                      size: 16,
                      color: AppColors.textPrimary,
                    ),
                    label: Text(
                      _picking ? 'Reading file…' : 'Choose CSV file',
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    style: OutlinedButton.styleFrom(
                      side: const BorderSide(color: AppColors.glassBorder),
                      minimumSize: const Size(0, 40),
                    ),
                  ),
                  if (_fileName != null) ...[
                    const SizedBox(width: 9),
                    Expanded(
                      child: Text(
                        'Loaded: $_fileName',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: AppColors.success,
                          fontSize: 11.5,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 9),
              TextField(
                controller: _csv,
                minLines: 8,
                maxLines: 14,
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 12,
                  height: 1.4,
                  fontFamily: 'monospace',
                ),
                decoration: InputDecoration(
                  hintText: 'name,category,...\nVendor Chair,chair,0.5,0.5,0.9,450,Gold frame',
                  hintStyle: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.5,
                  ),
                  filled: true,
                  fillColor: AppColors.surfaceLighter.withValues(alpha: 0.5),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: const BorderSide(color: AppColors.glassBorder),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: const BorderSide(color: AppColors.glassBorder),
                  ),
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: 8),
                Text(
                  _error!,
                  style: const TextStyle(
                    color: AppColors.error,
                    fontSize: 12,
                    height: 1.4,
                  ),
                ),
              ],
              if (_createdCount != null) ...[
                const SizedBox(height: 8),
                Text(
                  'Saved $_createdCount of ${_totalRows ?? 0} row(s) as drafts for review.'
                  '${_rowErrors.isEmpty ? '' : ' ${_rowErrors.length} row(s) need fixing:'}',
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12.2,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                ..._rowErrors
                    .take(8)
                    .map(
                      (e) => Padding(
                        padding: const EdgeInsets.only(top: 4),
                        child: Text(
                          e,
                          style: const TextStyle(
                            color: AppColors.warning,
                            fontSize: 11.5,
                            height: 1.35,
                          ),
                        ),
                      ),
                    ),
              ],
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _busy
              ? null
              : () => Navigator.of(context).pop(_createdCount ?? 0),
          child: Text(
            _createdCount != null ? 'Done' : 'Cancel',
            style: const TextStyle(color: AppColors.textSecondary),
          ),
        ),
        ElevatedButton.icon(
          onPressed: _busy ? null : _import,
          icon: _busy
              ? const SizedBox(
                  width: 14,
                  height: 14,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.black,
                  ),
                )
              : const Icon(
                  Icons.upload_file_outlined,
                  size: 16,
                  color: Colors.black,
                ),
          label: Text(
            _busy ? 'Importing…' : 'Import rows',
            style: const TextStyle(
              color: Colors.black,
              fontWeight: FontWeight.w700,
              fontSize: 13,
            ),
          ),
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.primary,
            foregroundColor: Colors.black,
            elevation: 0,
          ),
        ),
      ],
    );
  }
}
