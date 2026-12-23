import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../models/equipment_item_model.dart';
import '../../services/equipment_api_service.dart';
import '../../services/csv_picker_stub.dart'
    if (dart.library.js_interop) '../../services/csv_picker_web.dart';
import '../../services/spec_file_picker_stub.dart'
    if (dart.library.js_interop) '../../services/spec_file_picker_web.dart';
import 'admin_widgets.dart';

/// Admin → Equipment & Kits Library.
///
/// Verified, active items with real dimensions become available to the
/// deterministic 2D space planner and its BOM. Nothing here calls an AI model:
/// admins stay in control of the equipment data the planner is allowed to use.
class AdminEquipmentTab extends StatefulWidget {
  const AdminEquipmentTab({super.key});

  @override
  State<AdminEquipmentTab> createState() => _AdminEquipmentTabState();
}

class _AdminEquipmentTabState extends State<AdminEquipmentTab> {
  final EquipmentApiService _api = EquipmentApiService();
  List<EquipmentItemModel> _items = [];
  List<Map<String, dynamic>> _templates = [];
  bool _loading = true;
  String? _error;
  String _search = '';
  bool _pendingOnly = false;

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
      final results = await Future.wait([_api.templates(), _api.list()]);
      if (!mounted) return;
      setState(() {
        _templates = results[0] as List<Map<String, dynamic>>;
        _items = results[1] as List<EquipmentItemModel>;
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
      builder: (_) => _EquipmentFormDialog(
        api: _api,
        templates: _templates,
        existing: existing,
      ),
    );
    if (saved == true) {
      await _reload();
    }
  }

  Future<void> _openImport() async {
    final created = await showDialog<int>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _CsvImportDialog(api: _api),
    );
    if (created != null && created > 0) {
      await _reload();
    }
  }

  Future<void> _openSpecDraft() async {
    final created = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _SpecDraftDialog(api: _api),
    );
    if (created == true) {
      await _reload();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Draft created as unverified + inactive. Review it below, then verify and activate.',
          ),
        ),
      );
    }
  }

  Future<void> _approveVendor(EquipmentItemModel item) async {
    final confirmed = await showAdminConfirm(
      context,
      title: 'Approve vendor gear?',
      message:
          'Approve "${item.name}" from ${item.vendorId ?? 'vendor'}? It will become verified + active and available to Space Planner immediately.',
      confirmLabel: 'Approve gear',
    );
    if (!confirmed) return;
    try {
      await _api.update(item.equipmentId, {'verified': true, 'active': true});
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Approved "${item.name}" for planning.')),
      );
      await _reload();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _delete(EquipmentItemModel item) async {
    final confirmed = await showAdminConfirm(
      context,
      title: 'Delete equipment item?',
      message:
          '"${item.name}" will be removed from the Admin library and can no longer be used by the space planner. Existing saved plans keep their snapshot.',
      confirmLabel: 'Delete equipment',
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await _api.delete(item.equipmentId);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Deleted "${item.name}".')));
      await _reload();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final query = _search.trim().toLowerCase();
    final pendingCount = _items
        .where((i) => i.source == 'vendor' && !i.verified)
        .length;
    final base = _pendingOnly
        ? _items.where((i) => i.source == 'vendor' && !i.verified).toList()
        : _items;
    final filtered = query.isEmpty
        ? base
        : base
              .where(
                (item) =>
                    item.name.toLowerCase().contains(query) ||
                    item.category.toLowerCase().contains(query) ||
                    item.categoryLabel.toLowerCase().contains(query) ||
                    item.tags.any((t) => t.toLowerCase().contains(query)),
              )
              .toList();

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
          child: LayoutBuilder(
            builder: (context, constraints) {
              final actions = Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  OutlinedButton.icon(
                    onPressed: _openSpecDraft,
                    icon: const Icon(
                      Icons.document_scanner_outlined,
                      size: 17,
                      color: AppColors.textPrimary,
                    ),
                    label: const Text(
                      'Spec draft',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    style: OutlinedButton.styleFrom(
                      side: const BorderSide(color: AppColors.glassBorder),
                      minimumSize: const Size(0, 44),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 10,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                  ),
                  OutlinedButton.icon(
                    onPressed: _openImport,
                    icon: const Icon(
                      Icons.upload_file_outlined,
                      size: 17,
                      color: AppColors.textPrimary,
                    ),
                    label: const Text(
                      'Import CSV',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    style: OutlinedButton.styleFrom(
                      side: const BorderSide(color: AppColors.glassBorder),
                      minimumSize: const Size(0, 44),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 10,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                  ),
                  adminPrimaryAction(
                    label: 'Add equipment',
                    icon: Icons.add_rounded,
                    onPressed: () => _openForm(),
                  ),
                ],
              );
              final title = Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Equipment & Kits',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    'Real tools, sizes and prices the space planner can use. AI only places verified and active items.',
                    style: TextStyle(
                      color: AppColors.textSecondary.withValues(alpha: 0.92),
                      fontSize: 12.5,
                      height: 1.35,
                    ),
                  ),
                ],
              );
              if (constraints.maxWidth >= 700) {
                return Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Expanded(child: title),
                    const SizedBox(width: 12),
                    actions,
                  ],
                );
              }
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [title, const SizedBox(height: 10), actions],
              );
            },
          ),
        ),
        AdminFilterBar(
          search: adminSearchField(
            hintText: 'Search by name, category or tag',
            onChanged: (val) => setState(() => _search = val),
          ),
          controls: [
            AdminStatusPill(
              label: '${_items.length} item${_items.length == 1 ? '' : 's'}',
              color: AppColors.info,
              icon: Icons.inventory_2_outlined,
            ),
            AdminStatusPill(
              label:
                  '${_items.where((i) => i.verified && i.active).length} planner-ready',
              color: AppColors.success,
              icon: Icons.verified_outlined,
            ),
            Tooltip(
              message: 'Show only vendor submissions waiting for review',
              child: InkWell(
                onTap: () => setState(() => _pendingOnly = !_pendingOnly),
                borderRadius: BorderRadius.circular(7),
                child: AdminStatusPill(
                  label: _pendingOnly
                      ? 'Showing pending vendor gear'
                      : 'Pending vendor gear ($pendingCount)',
                  color: pendingCount > 0
                      ? AppColors.warning
                      : AppColors.textSecondary,
                  icon: Icons.pending_actions_outlined,
                ),
              ),
            ),
          ],
        ),
        const Padding(
          padding: EdgeInsets.fromLTRB(16, 0, 16, 8),
          child: _PlannerSafetyNote(),
        ),
        Expanded(child: _buildBody(filtered)),
      ],
    );
  }

  Widget _buildBody(List<EquipmentItemModel> filtered) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return AdminErrorState(message: _error!, onRetry: _reload);
    }
    if (_items.isEmpty) {
      return const AdminEmptyState(
        message: 'No equipment yet. Add a single item, or import a CSV with real names, sizes (metres), power and prices so the space planner can use them.',
        icon: Icons.inventory_2_outlined,
      );
    }
    if (filtered.isEmpty) {
      return const AdminEmptyState(
        message: 'No equipment matches this search.',
        icon: Icons.search_off_rounded,
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      itemCount: filtered.length,
      itemBuilder: (context, index) => _EquipmentCard(
        item: filtered[index],
        onEdit: () => _openForm(existing: filtered[index]),
        onDelete: () => _delete(filtered[index]),
        onApprove:
            filtered[index].source == 'vendor' && !filtered[index].verified
            ? () => _approveVendor(filtered[index])
            : null,
      ),
    );
  }
}

class _PlannerSafetyNote extends StatelessWidget {
  const _PlannerSafetyNote();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.info.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.info.withValues(alpha: 0.22)),
      ),
      child: const Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.straighten_rounded, size: 16, color: AppColors.info),
          SizedBox(width: 8),
          Expanded(
            child: Text(
              'Measurements are in metres. Only verified + active items with width, depth and height are used by the planner. '
              'Missing prices are shown as "not priced", never guessed.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12,
                height: 1.4,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _EquipmentCard extends StatelessWidget {
  final EquipmentItemModel item;
  final VoidCallback onEdit;
  final VoidCallback onDelete;
  final VoidCallback? onApprove;

  const _EquipmentCard({
    required this.item,
    required this.onEdit,
    required this.onDelete,
    this.onApprove,
  });

  IconData get _icon {
    switch (item.category) {
      case 'round_table':
        return Icons.table_restaurant_outlined;
      case 'cabaret_table':
      case 'cocktail_table':
        return Icons.local_bar_outlined;
      case 'classroom_table':
        return Icons.event_seat_outlined;
      case 'chair':
        return Icons.chair_alt_outlined;
      case 'speaker':
        return Icons.speaker_outlined;
      case 'subwoofer':
        return Icons.graphic_eq_rounded;
      case 'lighting_fixture':
        return Icons.lightbulb_outline_rounded;
      case 'truss':
        return Icons.roofing_outlined;
      case 'led_panel':
        return Icons.tv_outlined;
      case 'stage_riser':
        return Icons.layers_outlined;
      case 'foh_desk':
        return Icons.tune_rounded;
      case 'bar_counter':
      case 'buffet_counter':
        return Icons.local_bar_outlined;
      case 'power_distro':
        return Icons.bolt_rounded;
      default:
        return Icons.category_outlined;
    }
  }

  String _fmt(double v) {
    if (v == v.roundToDouble()) return v.toStringAsFixed(0);
    return v
        .toStringAsFixed(2)
        .replaceFirst(RegExp(r'0+$'), '')
        .replaceFirst(RegExp(r'\.$'), '');
  }

  String _money(int paise) {
    final inr = paise / 100.0;
    final text = inr == inr.roundToDouble()
        ? inr.toStringAsFixed(0)
        : inr.toStringAsFixed(2);
    // Simple Indian grouping without relying on locale data.
    final parts = text.split('.');
    String whole = parts[0];
    String grouped = whole;
    if (whole.length > 3) {
      final last3 = whole.substring(whole.length - 3);
      var rest = whole.substring(0, whole.length - 3);
      final chunks = <String>[];
      while (rest.length > 2) {
        chunks.insert(0, rest.substring(rest.length - 2));
        rest = rest.substring(0, rest.length - 2);
      }
      if (rest.isNotEmpty) chunks.insert(0, rest);
      grouped = '${chunks.join(',')},$last3';
    }
    return '₹$grouped${parts.length > 1 ? '.${parts[1]}' : ''}';
  }

  @override
  Widget build(BuildContext context) {
    final specs = <String>[
      '${_fmt(item.footprintWidthM)} × ${_fmt(item.footprintDepthM)} × ${_fmt(item.heightM)} m',
      'clearance ${_fmt(item.clearanceM)} m',
      if (item.weightKg != null) '${_fmt(item.weightKg!)} kg',
      if (item.powerDrawW != null && item.powerDrawW! > 0)
        '${_fmt(item.powerDrawW!)} W',
      if (item.voltageV != null && item.voltageV! > 0)
        '${_fmt(item.voltageV!)} V',
      if ((item.phase ?? '').trim().isNotEmpty) item.phase!.trim(),
      if (item.riggingRequired) 'rigging required',
    ];

    return Card(
      color: AppColors.surface,
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 10),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 6, 12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: AppColors.primary.withValues(alpha: 0.10),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(_icon, color: AppColors.primary, size: 21),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    spacing: 8,
                    runSpacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(
                        item.name,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 14.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      AdminStatusPill(
                        label: item.categoryLabel,
                        color: AppColors.info,
                      ),
                      if (item.source == 'vendor')
                        AdminStatusPill(
                          label: item.verified
                              ? 'Vendor · approved'
                              : 'Vendor · pending review',
                          color: item.verified
                              ? AppColors.success
                              : AppColors.warning,
                          icon: item.verified
                              ? Icons.verified_user_outlined
                              : Icons.pending_actions_outlined,
                        ),
                      if (item.verified && item.active)
                        const AdminStatusPill(
                          label: 'Planner-ready',
                          color: AppColors.success,
                          icon: Icons.check_circle_outline_rounded,
                        )
                      else ...[
                        if (!item.verified)
                          const AdminStatusPill(
                            label: 'Unverified',
                            color: AppColors.warning,
                            icon: Icons.error_outline_rounded,
                          ),
                        if (!item.active)
                          const AdminStatusPill(
                            label: 'Inactive',
                            color: AppColors.textSecondary,
                          ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 5),
                  Text(
                    specs.join(' · '),
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                      height: 1.4,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Wrap(
                    spacing: 12,
                    runSpacing: 3,
                    children: [
                      Text(
                        item.unitPriceInr == null
                            ? 'Unit price: not set (shown as unpriced)'
                            : 'Unit price: ${_money(item.unitPricePaise!)}',
                        style: TextStyle(
                          color: item.unitPriceInr == null
                              ? AppColors.warning
                              : AppColors.textPrimary,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      Text(
                        'Source: ${item.source}',
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12,
                        ),
                      ),
                      if ((item.vendorId ?? '').isNotEmpty)
                        Text(
                          'Vendor: ${adminShortRef(item.vendorId)}',
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 12,
                          ),
                        ),
                    ],
                  ),
                  if ((item.notes ?? '').trim().isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(
                      item.notes!,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                        height: 1.35,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            if (onApprove != null)
              IconButton(
                tooltip: 'Approve vendor gear',
                onPressed: onApprove,
                icon: const Icon(
                  Icons.check_circle_outline_rounded,
                  size: 19,
                  color: AppColors.success,
                ),
              ),
            IconButton(
              tooltip: 'Edit equipment',
              onPressed: onEdit,
              icon: const Icon(
                Icons.edit_outlined,
                size: 19,
                color: AppColors.info,
              ),
            ),
            IconButton(
              tooltip: 'Delete equipment',
              onPressed: onDelete,
              icon: const Icon(
                Icons.delete_outline_rounded,
                size: 19,
                color: AppColors.error,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _EquipmentFormDialog extends StatefulWidget {
  final EquipmentApiService api;
  final List<Map<String, dynamic>> templates;
  final EquipmentItemModel? existing;

  const _EquipmentFormDialog({
    required this.api,
    required this.templates,
    this.existing,
  });

  @override
  State<_EquipmentFormDialog> createState() => _EquipmentFormDialogState();
}

class _EquipmentFormDialogState extends State<_EquipmentFormDialog> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _name;
  late final TextEditingController _width;
  late final TextEditingController _depth;
  late final TextEditingController _height;
  late final TextEditingController _clearance;
  late final TextEditingController _weight;
  late final TextEditingController _power;
  late final TextEditingController _voltage;
  late final TextEditingController _phase;
  late final TextEditingController _priceInr;
  late final TextEditingController _vendorId;
  late final TextEditingController _tags;
  late final TextEditingController _notes;

  String _category = 'round_table';
  String _indoorOutdoor = 'both';
  bool _riggingRequired = false;
  bool _verified = true;
  bool _active = true;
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
    _voltage = TextEditingController(
      text: e?.voltageV == null ? '' : _fmt(e!.voltageV!),
    );
    _phase = TextEditingController(text: e?.phase ?? '');
    _priceInr = TextEditingController(
      text: e == null || e.unitPricePaise == null
          ? ''
          : _fmt(e.unitPricePaise! / 100.0),
    );
    _vendorId = TextEditingController(text: e?.vendorId ?? '');
    _tags = TextEditingController(text: e?.tags.join(', ') ?? '');
    _notes = TextEditingController(text: e?.notes ?? '');
    _riggingRequired = e?.riggingRequired ?? false;
    _verified = e?.verified ?? true;
    _active = e?.active ?? true;
    _indoorOutdoor = e?.indoorOutdoor ?? 'both';
    if (e != null) {
      _category = e.category;
      _indoorOutdoor = ['indoor', 'outdoor', 'both'].contains(e.indoorOutdoor)
          ? e.indoorOutdoor
          : 'both';
    } else if (widget.templates.isNotEmpty) {
      _category = (widget.templates.first['key'] ?? 'round_table').toString();
      _applyTemplateDefaults(_category, onlyEmpty: true);
    }
  }

  String _fmt(double v) {
    if (v == v.roundToDouble()) return v.toStringAsFixed(0);
    return v
        .toStringAsFixed(2)
        .replaceFirst(RegExp(r'0+$'), '')
        .replaceFirst(RegExp(r'\.$'), '');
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
    _voltage.dispose();
    _phase.dispose();
    _priceInr.dispose();
    _vendorId.dispose();
    _tags.dispose();
    _notes.dispose();
    super.dispose();
  }

  Map<String, dynamic>? _templateFor(String key) {
    for (final t in widget.templates) {
      if ((t['key'] ?? '').toString() == key) return t;
    }
    return null;
  }

  void _applyTemplateDefaults(String key, {bool onlyEmpty = false}) {
    final template = _templateFor(key);
    if (template == null) return;
    void fill(TextEditingController ctrl, dynamic value) {
      if (value == null) return;
      if (onlyEmpty && ctrl.text.trim().isNotEmpty) return;
      final num? n = value is num ? value : double.tryParse(value.toString());
      if (n != null) ctrl.text = _fmt(n.toDouble());
    }

    fill(_width, template['defaultWidthM']);
    fill(_depth, template['defaultDepthM']);
    fill(_height, template['defaultHeightM']);
    fill(_clearance, template['defaultClearanceM']);
    fill(_weight, template['defaultWeightKg']);
    fill(_power, template['defaultPowerDrawW']);
    if (!onlyEmpty || widget.existing == null) {
      _riggingRequired = template['riggingRequired'] == true;
    }
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    double? numOrNull(TextEditingController c) {
      final text = c.text.trim();
      if (text.isEmpty) return null;
      return double.tryParse(text);
    }

    final priceInr = numOrNull(_priceInr);
    final payload = <String, dynamic>{
      'name': _name.text.trim(),
      'category': _category,
      'footprintWidthM': numOrNull(_width),
      'footprintDepthM': numOrNull(_depth),
      'heightM': numOrNull(_height),
      'clearanceM': numOrNull(_clearance),
      'weightKg': numOrNull(_weight),
      'powerDrawW': numOrNull(_power),
      'voltageV': numOrNull(_voltage),
      'phase': _phase.text.trim().isEmpty ? null : _phase.text.trim(),
      'riggingRequired': _riggingRequired,
      'indoorOutdoor': _indoorOutdoor,
      'unitPricePaise': priceInr == null ? null : (priceInr * 100).round(),
      'vendorId': _vendorId.text.trim().isEmpty ? null : _vendorId.text.trim(),
      'verified': _verified,
      'active': _active,
      'notes': _notes.text.trim().isEmpty ? null : _notes.text.trim(),
      'tags': _tags.text
          .split(',')
          .map((t) => t.trim())
          .where((t) => t.isNotEmpty)
          .toList(),
    };

    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      if (widget.existing == null) {
        await widget.api.create(payload);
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

  InputDecoration _dec(String label, {String? hint, String? suffix}) {
    return InputDecoration(
      labelText: label,
      hintText: hint,
      suffixText: suffix,
      labelStyle: const TextStyle(color: AppColors.textSecondary, fontSize: 13),
      hintStyle: TextStyle(
        color: AppColors.textSecondary.withValues(alpha: 0.6),
        fontSize: 12.5,
      ),
      suffixStyle: const TextStyle(
        color: AppColors.textSecondary,
        fontSize: 12,
      ),
      filled: true,
      fillColor: AppColors.surfaceLighter.withValues(alpha: 0.55),
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.glassBorder),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: AppColors.glassBorder),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: BorderSide(color: AppColors.primary.withValues(alpha: 0.7)),
      ),
      errorStyle: const TextStyle(fontSize: 11.5, color: AppColors.error),
    );
  }

  Widget _numField(
    TextEditingController ctrl,
    String label, {
    String? hint,
    String? suffix,
    bool required = false,
    bool allowZero = true,
  }) {
    return TextFormField(
      controller: ctrl,
      style: const TextStyle(color: AppColors.textPrimary, fontSize: 13.5),
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      decoration: _dec(label, hint: hint, suffix: suffix),
      validator: (raw) {
        final text = (raw ?? '').trim();
        if (text.isEmpty) return required ? 'Required' : null;
        final value = double.tryParse(text);
        if (value == null) return 'Enter a number';
        if (value < 0 || (!allowZero && value == 0)) {
          return allowZero ? 'Must be 0 or more' : 'Must be more than 0';
        }
        return null;
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final items = <DropdownMenuItem<String>>[];
    for (final t in widget.templates) {
      final key = (t['key'] ?? '').toString();
      if (key.isEmpty) continue;
      items.add(
        DropdownMenuItem<String>(
          value: key,
          child: Text(
            (t['label'] ?? key).toString(),
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 13.5,
            ),
          ),
        ),
      );
    }
    if (items.isNotEmpty && !items.any((i) => i.value == _category)) {
      items.add(
        DropdownMenuItem<String>(
          value: _category,
          child: Text(
            _category,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 13.5,
            ),
          ),
        ),
      );
    }

    return AlertDialog(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      insetPadding: const EdgeInsets.all(20),
      title: Row(
        children: [
          Expanded(
            child: Text(
              widget.existing == null ? 'Add equipment' : 'Edit equipment',
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 17,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          IconButton(
            onPressed: _saving ? null : () => Navigator.of(context).pop(false),
            icon: const Icon(
              Icons.close_rounded,
              color: AppColors.textSecondary,
            ),
            tooltip: 'Close',
          ),
        ],
      ),
      content: SizedBox(
        width: 620,
        child: Form(
          key: _formKey,
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                if (_error != null) ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(10),
                    margin: const EdgeInsets.only(bottom: 12),
                    decoration: BoxDecoration(
                      color: AppColors.error.withValues(alpha: 0.10),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: AppColors.error.withValues(alpha: 0.35),
                      ),
                    ),
                    child: Text(
                      _error!,
                      style: const TextStyle(
                        color: AppColors.error,
                        fontSize: 12.5,
                        height: 1.35,
                      ),
                    ),
                  ),
                ],
                TextFormField(
                  controller: _name,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                  ),
                  decoration: _dec(
                    'Name *',
                    hint: 'e.g. Round Table 6ft, JBL SRX 725',
                  ),
                  validator: (v) => (v ?? '').trim().length < 2
                      ? 'Enter at least 2 characters'
                      : null,
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  value: items.any((i) => i.value == _category)
                      ? _category
                      : null,
                  isExpanded: true,
                  dropdownColor: AppColors.surface,
                  decoration: _dec('Category *'),
                  items: items,
                  onChanged: (value) {
                    if (value == null) return;
                    setState(() {
                      _category = value;
                      if (widget.existing == null) {
                        _applyTemplateDefaults(value, onlyEmpty: true);
                      }
                    });
                  },
                  validator: (v) =>
                      (v == null || v.isEmpty) ? 'Required' : null,
                ),
                const SizedBox(height: 12),
                LayoutBuilder(
                  builder: (context, constraints) {
                    final twoCol = constraints.maxWidth >= 480;
                    final widthField = _numField(
                      _width,
                      'Width (m) *',
                      hint: 'Footprint left-right',
                      required: true,
                      allowZero: false,
                    );
                    final depthField = _numField(
                      _depth,
                      'Depth (m) *',
                      hint: 'Footprint front-back',
                      required: true,
                      allowZero: false,
                    );
                    return twoCol
                        ? Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(child: widthField),
                              const SizedBox(width: 12),
                              Expanded(child: depthField),
                            ],
                          )
                        : Column(
                            children: [
                              widthField,
                              const SizedBox(height: 12),
                              depthField,
                            ],
                          );
                  },
                ),
                const SizedBox(height: 12),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: _numField(
                        _height,
                        'Height (m)',
                        hint: 'Leave blank for template default',
                        allowZero: false,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _numField(
                        _clearance,
                        'Clearance (m)',
                        hint: 'Space needed around item',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(child: _numField(_weight, 'Weight', suffix: 'kg')),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _numField(_power, 'Power draw', suffix: 'W'),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: _numField(_voltage, 'Voltage', suffix: 'V'),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: TextFormField(
                        controller: _phase,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13.5,
                        ),
                        decoration: _dec(
                          'Phase / supply',
                          hint: 'e.g. 3-phase, 32A',
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: _numField(
                        _priceInr,
                        'Unit price',
                        hint: 'Rate card price per unit',
                        suffix: '₹',
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        value: _indoorOutdoor,
                        dropdownColor: AppColors.surface,
                        decoration: _dec('Use'),
                        items: const [
                          DropdownMenuItem(
                            value: 'both',
                            child: Text(
                              'Indoor or outdoor',
                              style: TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 13.5,
                              ),
                            ),
                          ),
                          DropdownMenuItem(
                            value: 'indoor',
                            child: Text(
                              'Indoor only',
                              style: TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 13.5,
                              ),
                            ),
                          ),
                          DropdownMenuItem(
                            value: 'outdoor',
                            child: Text(
                              'Outdoor only',
                              style: TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 13.5,
                              ),
                            ),
                          ),
                        ],
                        onChanged: (v) =>
                            setState(() => _indoorOutdoor = v ?? 'both'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _vendorId,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                  ),
                  decoration: _dec(
                    'Vendor ID (optional)',
                    hint: 'Link a vendor rate card',
                  ),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _tags,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                  ),
                  decoration: _dec(
                    'Tags (optional)',
                    hint: 'Comma separated: banquet, 6ft, indoor',
                  ),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _notes,
                  maxLines: 2,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                  ),
                  decoration: _dec(
                    'Notes (optional)',
                    hint: 'Any setup constraints, kit contents or rate-card notes',
                  ),
                ),
                const SizedBox(height: 8),
                CheckboxListTile(
                  value: _riggingRequired,
                  onChanged: (v) =>
                      setState(() => _riggingRequired = v == true),
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  activeColor: AppColors.primary,
                  checkColor: Colors.black,
                  controlAffinity: ListTileControlAffinity.leading,
                  title: const Text(
                    'Rigging required (needs a verified hang point)',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                    ),
                  ),
                ),
                CheckboxListTile(
                  value: _verified,
                  onChanged: (v) => setState(() => _verified = v == true),
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  activeColor: AppColors.primary,
                  checkColor: Colors.black,
                  controlAffinity: ListTileControlAffinity.leading,
                  title: const Text(
                    'Verified — allowed in AI space plans',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                    ),
                  ),
                  subtitle: const Text(
                    'Leave off for draft/vendor data that still needs checking.',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12,
                    ),
                  ),
                ),
                CheckboxListTile(
                  value: _active,
                  onChanged: (v) => setState(() => _active = v == true),
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  activeColor: AppColors.primary,
                  checkColor: Colors.black,
                  controlAffinity: ListTileControlAffinity.leading,
                  title: const Text(
                    'Active',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                    ),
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
        ElevatedButton.icon(
          onPressed: _saving ? null : _save,
          icon: _saving
              ? const SizedBox(
                  width: 15,
                  height: 15,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.black,
                  ),
                )
              : const Icon(Icons.check_rounded, size: 17, color: Colors.black),
          label: Text(
            _saving
                ? 'Saving…'
                : (widget.existing == null ? 'Add equipment' : 'Save changes'),
            style: const TextStyle(
              color: Colors.black,
              fontWeight: FontWeight.w600,
              fontSize: 13,
            ),
          ),
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.primary,
            foregroundColor: Colors.black,
            elevation: 0,
            minimumSize: const Size(0, 44),
            padding: const EdgeInsets.symmetric(horizontal: 16),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
        ),
      ],
    );
  }
}

class _CsvImportDialog extends StatefulWidget {
  final EquipmentApiService api;

  const _CsvImportDialog({required this.api});

  @override
  State<_CsvImportDialog> createState() => _CsvImportDialogState();
}

class _CsvImportDialogState extends State<_CsvImportDialog> {
  final TextEditingController _csv = TextEditingController(
    text: 'name,category,footprintWidthM,footprintDepthM,heightM,clearanceM,weightKg,powerDrawW,unitPriceInr,vendorId,verified,notes',
  );
  bool _importing = false;
  bool _picking = false;
  String? _fileName;
  EquipmentImportResult? _result;
  String? _error;

  Future<void> _pickFile() async {
    if (_picking || _importing) return;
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
          _result = null;
        }
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _picking = false;
        _error = 'Could not read that file. Try pasting the CSV text instead.';
      });
    }
  }

  @override
  void dispose() {
    _csv.dispose();
    super.dispose();
  }

  Future<void> _import() async {
    final csv = _csv.text.trim();
    if (!csv.contains('\n') || csv.split('\n').length < 2) {
      setState(
        () => _error = 'Add a header row and at least one equipment row.',
      );
      return;
    }
    setState(() {
      _importing = true;
      _error = null;
      _result = null;
    });
    try {
      final result = await widget.api.importCsv(csv);
      if (!mounted) return;
      setState(() {
        _result = result;
        _importing = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _importing = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final result = _result;
    return AlertDialog(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      insetPadding: const EdgeInsets.all(20),
      title: const Text(
        'Import equipment CSV',
        style: TextStyle(
          color: AppColors.textPrimary,
          fontSize: 17,
          fontWeight: FontWeight.w700,
        ),
      ),
      content: SizedBox(
        width: 640,
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Paste CSV with a header row. Each row is checked separately: valid rows are added, invalid rows are listed with their row number. Nothing is silently skipped.',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12.5,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppColors.surfaceLighter.withValues(alpha: 0.5),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.glassBorder),
                ),
                child: const Text(
                  'Required: name, category, footprintWidthM, footprintDepthM\n'
                  'Optional: heightM, clearanceM, weightKg, powerDrawW, voltageV, phase, '
                  'unitPriceInr, vendorId, riggingRequired, indoorOutdoor, verified, active, notes, tags\n'
                  'Sizes are metres; unitPriceInr is rupees per unit.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.5,
                    height: 1.45,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  OutlinedButton.icon(
                    onPressed: _importing || _picking ? null : _pickFile,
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
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(9),
                      ),
                    ),
                  ),
                  if (_fileName != null) ...[
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'Loaded: $_fileName — review before importing.',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: AppColors.success,
                          fontSize: 11.8,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _csv,
                minLines: 9,
                maxLines: 16,
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 12.2,
                  height: 1.4,
                  fontFamily: 'monospace',
                ),
                decoration: InputDecoration(
                  hintText: 'name,category,...\nRound Table 6ft,round_table,1.8,1.8,0.75,0.6,30,,1500,...',
                  hintStyle: TextStyle(
                    color: AppColors.textSecondary.withValues(alpha: 0.55),
                    fontSize: 12,
                  ),
                  filled: true,
                  fillColor: AppColors.surfaceLighter.withValues(alpha: 0.55),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: const BorderSide(color: AppColors.glassBorder),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: const BorderSide(color: AppColors.glassBorder),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: BorderSide(
                      color: AppColors.primary.withValues(alpha: 0.7),
                    ),
                  ),
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: 10),
                Text(
                  _error!,
                  style: const TextStyle(
                    color: AppColors.error,
                    fontSize: 12.5,
                    height: 1.4,
                  ),
                ),
              ],
              if (result != null) ...[
                const SizedBox(height: 12),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color:
                        (result.errors.isEmpty
                                ? AppColors.success
                                : AppColors.warning)
                            .withValues(alpha: 0.10),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color:
                          (result.errors.isEmpty
                                  ? AppColors.success
                                  : AppColors.warning)
                              .withValues(alpha: 0.35),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Added ${result.created.length} of ${result.totalRows} row${result.totalRows == 1 ? '' : 's'}.'
                        '${result.errors.isEmpty ? '' : ' ${result.errors.length} row${result.errors.length == 1 ? '' : 's'} need fixing:'}',
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      for (final err in result.errors.take(12)) ...[
                        const SizedBox(height: 5),
                        Text(
                          'Row ${err['row']}: ${(err['errors'] is List) ? (err['errors'] as List).join(' ') : err['errors']}',
                          style: const TextStyle(
                            color: AppColors.warning,
                            fontSize: 12,
                            height: 1.35,
                          ),
                        ),
                      ],
                      if (result.errors.length > 12) ...[
                        const SizedBox(height: 5),
                        Text(
                          '+ ${result.errors.length - 12} more row error(s).',
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _importing
              ? null
              : () => Navigator.of(context).pop(result?.created.length ?? 0),
          child: Text(
            result == null ? 'Cancel' : 'Done',
            style: const TextStyle(color: AppColors.textSecondary),
          ),
        ),
        ElevatedButton.icon(
          onPressed: _importing ? null : _import,
          icon: _importing
              ? const SizedBox(
                  width: 15,
                  height: 15,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.black,
                  ),
                )
              : const Icon(
                  Icons.upload_file_outlined,
                  size: 17,
                  color: Colors.black,
                ),
          label: Text(
            _importing ? 'Importing…' : 'Import rows',
            style: const TextStyle(
              color: Colors.black,
              fontWeight: FontWeight.w600,
              fontSize: 13,
            ),
          ),
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.primary,
            foregroundColor: Colors.black,
            elevation: 0,
            minimumSize: const Size(0, 44),
            padding: const EdgeInsets.symmetric(horizontal: 16),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
        ),
      ],
    );
  }
}

class _SpecDraftDialog extends StatefulWidget {
  final EquipmentApiService api;

  const _SpecDraftDialog({required this.api});

  @override
  State<_SpecDraftDialog> createState() => _SpecDraftDialogState();
}

class _SpecDraftDialogState extends State<_SpecDraftDialog> {
  final TextEditingController _text = TextEditingController();
  bool _busy = false;
  bool _picking = false;
  String? _error;
  List<String> _missingFields = const [];

  Future<void> _pickFile() async {
    if (_busy || _picking) return;
    setState(() {
      _picking = true;
      _error = null;
      _missingFields = const [];
    });
    try {
      final file = await pickSpecFile();
      if (!mounted) return;
      if (file == null) {
        setState(() => _picking = false);
        return;
      }
      if (file.tooLarge) {
        setState(() {
          _picking = false;
          _error = 'File is larger than 5 MB. Use a smaller PDF or image.';
        });
        return;
      }
      final result = await widget.api.draftFromSpecFile(
        fileName: file.name,
        mimeType: file.mimeType,
        base64Data: file.dataBase64,
      );
      if (!mounted) return;
      if (result.ok) {
        Navigator.of(context).pop(true);
        return;
      }
      setState(() {
        _picking = false;
        _error = result.message;
        _missingFields = result.missingFields;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _picking = false;
        _error = e.toString();
      });
    }
  }

  Future<void> _pasteFromClipboard() async {
    try {
      final data = await Clipboard.getData(Clipboard.kTextPlain);
      final text = data?.text?.trim() ?? '';
      if (text.isEmpty) {
        if (mounted) {
          setState(
            () => _error = 'Clipboard has no text. Copy spec text from a PDF or datasheet first, or enter the values manually.',
          );
        }
        return;
      }
      if (mounted) {
        setState(() {
          _text.text = text;
          _error = null;
          _missingFields = const [];
        });
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'Could not read the clipboard. Long-press the text field and paste manually.',
        );
      }
    }
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _extract() async {
    final text = _text.text.trim();
    if (text.isEmpty) {
      setState(() => _error = 'Paste spec-sheet text first.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _missingFields = const [];
    });
    try {
      final result = await widget.api.draftFromSpec(text);
      if (!mounted) return;
      if (result.ok) {
        Navigator.of(context).pop(true);
        return;
      }
      setState(() {
        _busy = false;
        _error = result.message;
        _missingFields = result.missingFields;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e.toString();
        _missingFields = const [];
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
        'Spec-sheet draft reader',
        style: TextStyle(
          color: AppColors.textPrimary,
          fontSize: 17,
          fontWeight: FontWeight.w700,
        ),
      ),
      content: SizedBox(
        width: 560,
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Paste manufacturer text with name, dimensions, weight, power and price. The reader extracts only what is present; missing required fields are listed instead of guessed. A valid draft is saved as unverified + inactive until you review and approve it.',
                style: TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12.3,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  OutlinedButton.icon(
                    onPressed: _busy || _picking || !kIsWeb ? null : _pickFile,
                    icon: const Icon(
                      Icons.attach_file_rounded,
                      size: 16,
                      color: AppColors.textPrimary,
                    ),
                    label: Text(
                      _picking
                          ? 'Reading file...'
                          : (kIsWeb
                                ? 'Choose PDF / image'
                                : 'File picker on web only'),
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
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      kIsWeb
                          ? 'PDF, PNG, JPEG or WebP up to 5 MB. Scanned PDFs without text: upload a clear image/scan. If vision is unavailable, paste the spec text.'
                          : 'File picker is web-only. Paste spec text below or use Paste from clipboard. For scanned PDFs on mobile, type the values into the text box.',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 11.2,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 9),
              Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Or paste text below:',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 11.5,
                      ),
                    ),
                  ),
                  TextButton.icon(
                    key: const Key('spec_paste_clipboard_button'),
                    onPressed: _busy ? null : _pasteFromClipboard,
                    icon: const Icon(Icons.content_paste_rounded, size: 14),
                    label: const Text(
                      'Paste from clipboard',
                      style: TextStyle(fontSize: 11.5),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(9),
                decoration: BoxDecoration(
                  color: AppColors.surfaceLighter.withValues(alpha: 0.45),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.glassBorder),
                ),
                child: const Text(
                  'Example:\nName: JBL SRX 725\n2-way passive speaker\nDimensions: 612 x 381 x 405 mm\nWeight: 27 kg\nPower: 1500W\nVoltage: 230V\nPrice: INR 85,000',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.3,
                    height: 1.45,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _text,
                minLines: 7,
                maxLines: 12,
                style: const TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 12.2,
                  height: 1.4,
                ),
                decoration: InputDecoration(
                  hintText: 'Paste spec text here…',
                  hintStyle: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12,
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
                const SizedBox(height: 9),
                Text(
                  _error!,
                  style: const TextStyle(
                    color: AppColors.error,
                    fontSize: 12.2,
                    height: 1.4,
                  ),
                ),
              ],
              if (_missingFields.isNotEmpty) ...[
                const SizedBox(height: 5),
                Text(
                  'Missing required fields: ${_missingFields.join(', ')}. Add them to the text and try again, or use Add equipment manually.',
                  style: const TextStyle(
                    color: AppColors.warning,
                    fontSize: 12,
                    height: 1.4,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.of(context).pop(false),
          child: const Text(
            'Cancel',
            style: TextStyle(color: AppColors.textSecondary),
          ),
        ),
        ElevatedButton.icon(
          onPressed: _busy ? null : _extract,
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
                  Icons.auto_fix_high_rounded,
                  size: 16,
                  color: Colors.black,
                ),
          label: Text(
            _busy ? 'Reading…' : 'Create draft',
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
            minimumSize: const Size(0, 42),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(9),
            ),
          ),
        ),
      ],
    );
  }
}
