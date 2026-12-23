import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../models/equipment_item_model.dart';
import '../../services/equipment_api_service.dart';
import 'admin_widgets.dart';

/// Admin → Catalog & KYC → Kits.
/// Bundles verified equipment into reusable packages (e.g. table + 8 chairs).
class AdminKitsTab extends StatefulWidget {
  const AdminKitsTab({super.key});

  @override
  State<AdminKitsTab> createState() => _AdminKitsTabState();
}

class _AdminKitsTabState extends State<AdminKitsTab> {
  final EquipmentApiService _api = EquipmentApiService();
  List<EquipmentKitModel> _kits = [];
  List<EquipmentItemModel> _equipment = [];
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
      final results = await Future.wait([_api.listKits(), _api.list()]);
      if (!mounted) return;
      setState(() {
        _kits = results[0] as List<EquipmentKitModel>;
        _equipment = results[1] as List<EquipmentItemModel>;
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

  Map<String, EquipmentItemModel> get _equipmentById => {
    for (final item in _equipment) item.equipmentId: item,
  };

  int? _kitTotal(EquipmentKitModel kit) {
    final byId = _equipmentById;
    var total = 0;
    for (final line in kit.items) {
      final item = byId[line.equipmentId];
      if (item == null || item.unitPricePaise == null) return null;
      total += item.unitPricePaise! * line.quantity;
    }
    return total;
  }

  String _money(int paise) {
    final inr = paise / 100.0;
    final text = inr == inr.roundToDouble()
        ? inr.toStringAsFixed(0)
        : inr.toStringAsFixed(2);
    final parts = text.split('.');
    final whole = parts[0];
    var grouped = whole;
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

  Future<void> _openForm({EquipmentKitModel? existing}) async {
    final saved = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (_) =>
          _KitFormDialog(api: _api, equipment: _equipment, existing: existing),
    );
    if (saved == true) await _reload();
  }

  Future<void> _delete(EquipmentKitModel kit) async {
    final confirmed = await showAdminConfirm(
      context,
      title: 'Delete kit?',
      message:
          '"${kit.name}" will be removed from the kit library. Equipment items themselves are not deleted.',
      confirmLabel: 'Delete kit',
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await _api.deleteKit(kit.kitId);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Deleted kit "${kit.name}".')));
      await _reload();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final byId = _equipmentById;
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
          child: LayoutBuilder(
            builder: (context, constraints) {
              final title = const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Kits & Packages',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary,
                    ),
                  ),
                  SizedBox(height: 3),
                  Text(
                    'Reusable bundles of verified equipment, e.g. table + 8 chairs or a PA package.',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12.5,
                      height: 1.35,
                    ),
                  ),
                ],
              );
              final actions = Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  adminPrimaryAction(
                    label: 'Add kit',
                    icon: Icons.add_rounded,
                    onPressed: () => _openForm(),
                  ),
                ],
              );
              if (constraints.maxWidth >= 700) {
                return Row(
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
        const Padding(
          padding: EdgeInsets.fromLTRB(16, 8, 16, 4),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.info_outline_rounded, size: 15, color: AppColors.info),
              SizedBox(width: 7),
              Expanded(
                child: Text(
                  'A kit can only contain verified + active equipment. Kits are exposed to planning clients through the verified kit catalog.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12,
                    height: 1.4,
                  ),
                ),
              ),
            ],
          ),
        ),
        Expanded(child: _buildBody(byId)),
      ],
    );
  }

  Widget _buildBody(Map<String, EquipmentItemModel> byId) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return AdminErrorState(message: _error!, onRetry: _reload);
    }
    if (_kits.isEmpty) {
      return const AdminEmptyState(
        message: 'No kits yet. Add equipment items first, then create a reusable kit like "Round table + 8 chairs".',
        icon: Icons.inventory_2_outlined,
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      itemCount: _kits.length,
      itemBuilder: (context, index) {
        final kit = _kits[index];
        final total = _kitTotal(kit);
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
                  child: const Icon(
                    Icons.inventory_2_outlined,
                    color: AppColors.primary,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 12),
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
                            kit.name,
                            style: const TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 14.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          AdminStatusPill(
                            label:
                                '${kit.items.length} line${kit.items.length == 1 ? '' : 's'}',
                            color: AppColors.info,
                          ),
                          if (kit.verified && kit.active)
                            const AdminStatusPill(
                              label: 'Catalog-ready',
                              color: AppColors.success,
                            )
                          else ...[
                            if (!kit.verified)
                              const AdminStatusPill(
                                label: 'Unverified',
                                color: AppColors.warning,
                              ),
                            if (!kit.active)
                              const AdminStatusPill(
                                label: 'Inactive',
                                color: AppColors.textSecondary,
                              ),
                          ],
                        ],
                      ),
                      if ((kit.description ?? '').trim().isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(
                          kit.description!,
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 12.2,
                            height: 1.35,
                          ),
                        ),
                      ],
                      const SizedBox(height: 7),
                      Wrap(
                        spacing: 8,
                        runSpacing: 4,
                        children: [
                          for (final line in kit.items)
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.surfaceLighter.withValues(
                                  alpha: 0.45,
                                ),
                                borderRadius: BorderRadius.circular(6),
                                border: Border.all(
                                  color: AppColors.glassBorder,
                                ),
                              ),
                              child: Text(
                                '${line.quantity} × ${byId[line.equipmentId]?.name ?? line.equipmentId}',
                                style: const TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 11.3,
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 7),
                      Text(
                        total == null
                            ? 'Kit price: incomplete — missing price on an item'
                            : 'Kit price: ${_money(total)}',
                        style: TextStyle(
                          color: total == null
                              ? AppColors.warning
                              : AppColors.textPrimary,
                          fontSize: 12.2,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Edit kit',
                  onPressed: () => _openForm(existing: kit),
                  icon: const Icon(
                    Icons.edit_outlined,
                    size: 19,
                    color: AppColors.info,
                  ),
                ),
                IconButton(
                  tooltip: 'Delete kit',
                  onPressed: () => _delete(kit),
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
      },
    );
  }
}

class _KitFormDialog extends StatefulWidget {
  final EquipmentApiService api;
  final List<EquipmentItemModel> equipment;
  final EquipmentKitModel? existing;

  const _KitFormDialog({
    required this.api,
    required this.equipment,
    this.existing,
  });

  @override
  State<_KitFormDialog> createState() => _KitFormDialogState();
}

class _KitFormDialogState extends State<_KitFormDialog> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _name;
  late final TextEditingController _description;
  final Map<String, int> _quantities = {};
  bool _verified = true;
  bool _active = true;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final e = widget.existing;
    _name = TextEditingController(text: e?.name ?? '');
    _description = TextEditingController(text: e?.description ?? '');
    _verified = e?.verified ?? true;
    _active = e?.active ?? true;
    if (e != null) {
      for (final line in e.items) {
        _quantities[line.equipmentId] = line.quantity;
      }
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _description.dispose();
    super.dispose();
  }

  InputDecoration _dec(String label) => InputDecoration(
    labelText: label,
    labelStyle: const TextStyle(color: AppColors.textSecondary, fontSize: 12.5),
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
    final items = _quantities.entries
        .where((e) => e.value > 0)
        .map((e) => {'equipmentId': e.key, 'quantity': e.value})
        .toList();
    if (items.isEmpty) {
      setState(
        () => _error = 'Select at least one equipment item for this kit.',
      );
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final payload = {
        'name': _name.text.trim(),
        'description': _description.text.trim().isEmpty
            ? null
            : _description.text.trim(),
        'items': items,
        'verified': _verified,
        'active': _active,
      };
      if (widget.existing == null) {
        await widget.api.createKit(payload);
      } else {
        await widget.api.updateKit(widget.existing!.kitId, payload);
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
    final usable = widget.equipment;
    return AlertDialog(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      insetPadding: const EdgeInsets.all(20),
      title: Text(
        widget.existing == null ? 'Add kit' : 'Edit kit',
        style: const TextStyle(
          color: AppColors.textPrimary,
          fontSize: 17,
          fontWeight: FontWeight.w700,
        ),
      ),
      content: SizedBox(
        width: 600,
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
                        fontSize: 12.2,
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
                  decoration: _dec('Kit name *'),
                  validator: (v) => (v ?? '').trim().length < 2
                      ? 'Enter at least 2 characters'
                      : null,
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _description,
                  maxLines: 2,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                  ),
                  decoration: _dec('Description (optional)'),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Kit items',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Only verified + active equipment can be selected. Use + / − to set quantity.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.5,
                    height: 1.35,
                  ),
                ),
                const SizedBox(height: 8),
                if (usable.isEmpty)
                  const Text(
                    'No verified + active equipment exists yet. Add and verify equipment first.',
                    style: TextStyle(color: AppColors.warning, fontSize: 12.5),
                  )
                else
                  ...usable.map((item) {
                    final available = item.verified && item.active;
                    final qty = _quantities[item.equipmentId] ?? 0;
                    return Container(
                      margin: const EdgeInsets.only(bottom: 6),
                      padding: const EdgeInsets.fromLTRB(4, 4, 4, 4),
                      decoration: BoxDecoration(
                        color: AppColors.surfaceLighter.withValues(alpha: 0.3),
                        borderRadius: BorderRadius.circular(9),
                        border: Border.all(color: AppColors.glassBorder),
                      ),
                      child: Row(
                        children: [
                          Checkbox(
                            value: qty > 0,
                            activeColor: AppColors.primary,
                            checkColor: Colors.black,
                            onChanged: available
                                ? (checked) => setState(() {
                                    if (checked == true) {
                                      _quantities[item.equipmentId] = 1;
                                    } else {
                                      _quantities.remove(item.equipmentId);
                                    }
                                  })
                                : null,
                          ),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  item.name,
                                  style: TextStyle(
                                    color: available
                                        ? AppColors.textPrimary
                                        : AppColors.textSecondary,
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                Text(
                                  '${item.categoryLabel} · ${item.footprintWidthM.toStringAsFixed(1)}×${item.footprintDepthM.toStringAsFixed(1)}m${available ? '' : ' · not verified/active'}',
                                  style: const TextStyle(
                                    color: AppColors.textSecondary,
                                    fontSize: 10.8,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          if (qty > 0) ...[
                            IconButton(
                              tooltip: 'Decrease',
                              visualDensity: VisualDensity.compact,
                              onPressed: () => setState(() {
                                if (qty <= 1) {
                                  _quantities.remove(item.equipmentId);
                                } else {
                                  _quantities[item.equipmentId] = qty - 1;
                                }
                              }),
                              icon: const Icon(
                                Icons.remove_circle_outline_rounded,
                                size: 18,
                                color: AppColors.textSecondary,
                              ),
                            ),
                            SizedBox(
                              width: 26,
                              child: Text(
                                '$qty',
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            IconButton(
                              tooltip: 'Increase',
                              visualDensity: VisualDensity.compact,
                              onPressed: qty >= 1000
                                  ? null
                                  : () => setState(
                                      () => _quantities[item.equipmentId] =
                                          qty + 1,
                                    ),
                              icon: const Icon(
                                Icons.add_circle_outline_rounded,
                                size: 18,
                                color: AppColors.primary,
                              ),
                            ),
                          ],
                        ],
                      ),
                    );
                  }),
                CheckboxListTile(
                  value: _verified,
                  onChanged: (v) => setState(() => _verified = v == true),
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  activeColor: AppColors.primary,
                  checkColor: Colors.black,
                  controlAffinity: ListTileControlAffinity.leading,
                  title: const Text(
                    'Verified — visible in planning catalog',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 12.5,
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
                      fontSize: 12.5,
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
                  width: 14,
                  height: 14,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.black,
                  ),
                )
              : const Icon(Icons.check_rounded, size: 17, color: Colors.black),
          label: Text(
            _saving
                ? 'Saving…'
                : (widget.existing == null ? 'Add kit' : 'Save changes'),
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
