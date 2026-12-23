import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../core/theme/app_colors.dart';
import '../../../models/design_plan_model.dart';
import '../../../models/equipment_item_model.dart';
import '../../../services/artifact_action_service.dart';
import '../../../services/design_api_service.dart';
import 'widgets/design_canvas.dart';

class DesignStudioScreen extends StatefulWidget {
  final String? initialDesignId;

  const DesignStudioScreen({super.key, this.initialDesignId});

  @override
  State<DesignStudioScreen> createState() => _DesignStudioScreenState();
}

class _MoveUndo {
  final String objectId;
  final double prevX;
  final double prevY;
  final double nextX;
  final double nextY;

  const _MoveUndo({
    required this.objectId,
    required this.prevX,
    required this.prevY,
    required this.nextX,
    required this.nextY,
  });
}

class _DesignStudioScreenState extends State<DesignStudioScreen> {
  final _api = DesignApiService();

  final _titleCtrl = TextEditingController(text: '');
  final _guestCtrl = TextEditingController(text: '120');
  final _lengthCtrl = TextEditingController(text: '24');
  final _widthCtrl = TextEditingController(text: '20');
  final _ceilingCtrl = TextEditingController(text: '3.5');

  String _eventType = 'wedding';
  String _layoutMode = 'auto';
  bool _openSky = false;

  bool _loading = true;
  bool _generating = false;
  bool _saving = false;
  String? _loadError;

  List<DesignPlanModel> _designs = [];
  List<EquipmentItemModel> _equipment = [];
  DesignPlanModel? _current;
  String? _selectedId;

  DesignPlanModel? _dragBackup;
  final List<_MoveUndo> _undoStack = [];
  final List<_MoveUndo> _redoStack = [];

  static final _inr = NumberFormat.currency(
    locale: 'en_IN',
    symbol: '₹',
    decimalDigits: 0,
  );

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _guestCtrl.dispose();
    _lengthCtrl.dispose();
    _widthCtrl.dispose();
    _ceilingCtrl.dispose();
    super.dispose();
  }

  Future<void> _bootstrap() async {
    if (mounted) {
      setState(() {
        _loading = true;
        _loadError = null;
      });
    }
    try {
      final results = await Future.wait([_api.list(), _api.equipmentCatalog()]);
      if (!mounted) return;
      final designs = results[0] as List<DesignPlanModel>;
      final equipment = results[1] as List<EquipmentItemModel>;
      DesignPlanModel? current;
      if (widget.initialDesignId != null &&
          widget.initialDesignId!.isNotEmpty) {
        try {
          current = await _api.getDesign(widget.initialDesignId!);
        } catch (_) {}
      }
      current ??= designs.isNotEmpty ? designs.first : null;
      if (!mounted) return;
      setState(() {
        _designs = designs;
        _equipment = equipment;
        _current = current;
        _selectedId = null;
        _undoStack.clear();
        _redoStack.clear();
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loadError = e.toString();
        _loading = false;
      });
    }
  }

  void _showMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  Future<bool> _confirm(
    String title,
    String message, {
    String? confirmLabel,
    bool destructive = false,
  }) async {
    final result = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        surfaceTintColor: Colors.transparent,
        title: Text(
          title,
          style: const TextStyle(
            color: AppColors.textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w700,
          ),
        ),
        content: Text(
          message,
          style: const TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13.5,
            height: 1.45,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text(
              'Cancel',
              style: TextStyle(color: AppColors.textSecondary),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: destructive
                  ? AppColors.error
                  : AppColors.primary,
              foregroundColor: Colors.black,
              elevation: 0,
              minimumSize: const Size(0, 42),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(9),
              ),
            ),
            child: Text(
              confirmLabel ?? 'Confirm',
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
            ),
          ),
        ],
      ),
    );
    return result == true;
  }

  void _replaceInList(DesignPlanModel updated) {
    _designs = [
      updated,
      ..._designs.where((d) => d.designId != updated.designId),
    ];
  }

  void _openDesign(DesignPlanModel design) {
    if (_saving) return;
    setState(() {
      _current = design;
      _selectedId = null;
      _undoStack.clear();
      _redoStack.clear();
      _dragBackup = null;
      _titleCtrl.text = design.eventTitle ?? '';
      _guestCtrl.text = '${design.guestCount}';
      _lengthCtrl.text = _fmt(design.lengthM);
      _widthCtrl.text = _fmt(design.widthM);
      _ceilingCtrl.text = design.openSky
          ? ''
          : _fmt(design.ceilingHeightM ?? 3.5);
      _eventType = design.eventType;
      _layoutMode = design.layoutMode;
      _openSky = design.openSky;
    });
  }

  void _newPlan() {
    if (_saving) return;
    setState(() {
      _current = null;
      _selectedId = null;
      _undoStack.clear();
      _redoStack.clear();
      _dragBackup = null;
    });
  }

  String _fmt(double v) {
    if (v == v.roundToDouble()) return v.toStringAsFixed(0);
    return v
        .toStringAsFixed(2)
        .replaceFirst(RegExp(r'0+$'), '')
        .replaceFirst(RegExp(r'\.$'), '');
  }

  Future<void> _generate() async {
    if (_generating || _saving) return;
    final guests = int.tryParse(_guestCtrl.text.trim());
    final length = double.tryParse(_lengthCtrl.text.trim());
    final width = double.tryParse(_widthCtrl.text.trim());
    final ceiling = double.tryParse(_ceilingCtrl.text.trim());

    if (guests == null || guests < 1 || guests > 100000) {
      _showMessage('Enter a guest count between 1 and 100,000.');
      return;
    }
    if (length == null ||
        width == null ||
        length < 3 ||
        width < 3 ||
        length > 500 ||
        width > 500) {
      _showMessage('Room length and width must be between 3m and 500m.');
      return;
    }
    if (!_openSky && (ceiling == null || ceiling <= 0 || ceiling > 100)) {
      _showMessage(
        'Enter a valid ceiling height in metres (more than 0), or choose Open ground for no ceiling limit.',
      );
      return;
    }

    setState(() => _generating = true);
    try {
      final body = <String, dynamic>{
        'eventType': _eventType,
        'guestCount': guests,
        'room': {
          'lengthM': length,
          'widthM': width,
          if (_openSky) 'openSky': true else 'ceilingHeightM': ceiling,
        },
        if (_titleCtrl.text.trim().isNotEmpty)
          'eventTitle': _titleCtrl.text.trim(),
        if (_layoutMode != 'auto') 'layoutMode': _layoutMode,
      };
      final plan = await _api.generate(body);
      if (!mounted) return;
      setState(() {
        _current = plan;
        _selectedId = null;
        _replaceInList(plan);
        _undoStack.clear();
        _redoStack.clear();
        _generating = false;
      });
      if (!plan.validation.passed) {
        _showMessage(
          'Plan generated with ${plan.validation.errorCount} check${plan.validation.errorCount == 1 ? '' : 's'} to review. Drag items or enlarge the room, then check again.',
        );
      } else {
        _showMessage('2D plan generated. Drag any item to edit it.');
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _generating = false);
      _showMessage(e.toString());
    }
  }

  Future<bool> _applyOperations(
    List<Map<String, dynamic>> operations, {
    DesignPlanModel? backup,
    _MoveUndo? moveUndo,
    bool recordUndo = true,
  }) async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty || _saving) return false;
    setState(() => _saving = true);
    try {
      final updated = await _api.revise(plan.designId, operations);
      if (!mounted) return true;
      setState(() {
        _current = updated;
        _replaceInList(updated);
        _saving = false;
        if (moveUndo != null) {
          if (recordUndo) {
            _undoStack.add(moveUndo);
            _redoStack.clear();
          }
        } else if (recordUndo) {
          // Non-move edits invalidate move-based redo history.
          _redoStack.clear();
        }
        if (_selectedId != null &&
            !updated.objects.any((o) => o.id == _selectedId)) {
          _selectedId = null;
        }
      });
      return true;
    } catch (e) {
      if (!mounted) return false;
      setState(() {
        _saving = false;
        if (backup != null) _current = backup;
      });
      _showMessage(e.toString());
      return false;
    }
  }

  void _onDragPreview(String id, double x, double y) {
    final plan = _current;
    if (plan == null || _saving) return;
    _dragBackup ??= plan;
    final updatedObjects = plan.objects
        .map((o) => o.id == id ? o.copyWith(x: x, y: y) : o)
        .toList();
    setState(() {
      _current = plan.copyWith(objects: updatedObjects);
      _selectedId = id;
    });
  }

  Future<void> _onDragEnd(String id, double x, double y) async {
    final backup = _dragBackup;
    _dragBackup = null;
    final plan = _current;
    if (backup == null || plan == null) return;
    DesignObjectModel? before;
    for (final o in backup.objects) {
      if (o.id == id) before = o;
    }
    DesignObjectModel? moved;
    for (final o in plan.objects) {
      if (o.id == id) moved = o;
    }
    if (before == null || moved == null) return;
    if ((before.x - moved.x).abs() < 0.001 &&
        (before.y - moved.y).abs() < 0.001)
      return;
    await _applyOperations(
      [
        {'op': 'move', 'objectId': id, 'x': moved.x, 'y': moved.y},
      ],
      backup: backup,
      moveUndo: _MoveUndo(
        objectId: id,
        prevX: before.x,
        prevY: before.y,
        nextX: moved.x,
        nextY: moved.y,
      ),
    );
  }

  Future<void> _undo() async {
    if (_undoStack.isEmpty || _saving || _current == null) return;
    final entry = _undoStack.last;
    final ok = await _applyOperations([
      {
        'op': 'move',
        'objectId': entry.objectId,
        'x': entry.prevX,
        'y': entry.prevY,
      },
    ], recordUndo: false);
    if (ok && mounted) {
      setState(() {
        _undoStack.removeLast();
        _redoStack.add(entry);
        _selectedId = entry.objectId;
      });
    }
  }

  Future<void> _redo() async {
    if (_redoStack.isEmpty || _saving || _current == null) return;
    final entry = _redoStack.last;
    final ok = await _applyOperations([
      {
        'op': 'move',
        'objectId': entry.objectId,
        'x': entry.nextX,
        'y': entry.nextY,
      },
    ], recordUndo: false);
    if (ok && mounted) {
      setState(() {
        _redoStack.removeLast();
        _undoStack.add(entry);
        _selectedId = entry.objectId;
      });
    }
  }

  DesignObjectModel? get _selected {
    final plan = _current;
    if (plan == null || _selectedId == null) return null;
    for (final o in plan.objects) {
      if (o.id == _selectedId) return o;
    }
    return null;
  }

  Future<void> _toggleLock() async {
    final obj = _selected;
    if (obj == null) return;
    final ok = await _applyOperations([
      {'op': 'lock', 'objectId': obj.id, 'locked': !obj.locked},
    ]);
    if (ok)
      _showMessage(
        obj.locked
            ? 'Object unlocked.'
            : 'Object locked. Unlock to move or edit it.',
      );
  }

  Future<void> _rotateSelected() async {
    final obj = _selected;
    if (obj == null) return;
    if (obj.locked) {
      _showMessage('Unlock this object before rotating it.');
      return;
    }
    final nextRot = ((obj.rotation + 15) % 360);
    await _applyOperations([
      {
        'op': 'update',
        'objectId': obj.id,
        'patch': {'rotation': nextRot},
      },
    ]);
  }

  Future<void> _editSelected() async {
    final obj = _selected;
    if (obj == null) return;
    if (obj.locked) {
      _showMessage('Unlock this object before resizing or renaming it.');
      return;
    }
    final patch = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (_) => _EditObjectDialog(object: obj),
    );
    if (patch == null || patch.isEmpty) return;
    await _applyOperations([
      {'op': 'update', 'objectId': obj.id, 'patch': patch},
    ]);
  }

  Future<void> _deleteSelected() async {
    final obj = _selected;
    if (obj == null) return;
    if (obj.locked) {
      _showMessage('Unlock this object before deleting it.');
      return;
    }
    final confirmed = await _confirm(
      'Remove this object?',
      '"${obj.label}" will be removed from the layout. Capacity and BOM are recalculated on the server.',
      confirmLabel: 'Remove object',
      destructive: true,
    );
    if (!confirmed) return;
    await _applyOperations([
      {'op': 'remove', 'objectId': obj.id},
    ]);
  }

  bool _overlaps(double x, double y, double w, double d, DesignPlanModel plan) {
    final left = x - w / 2;
    final right = x + w / 2;
    final top = y - d / 2;
    final bottom = y + d / 2;
    const eps = 0.001;
    bool hit(double ox, double oy, double ow, double od) =>
        left < ox + ow - eps &&
        right > ox + eps &&
        top < oy + od - eps &&
        bottom > oy + eps;

    for (final o in plan.objects) {
      if (hit(o.x - o.width / 2, o.y - o.depth / 2, o.width, o.depth))
        return true;
    }
    for (final a in plan.aisles) {
      if (hit(a.x, a.y, a.width, a.depth)) return true;
    }
    for (final e in plan.exits) {
      if (hit(
        e.clearance.x,
        e.clearance.y,
        e.clearance.width,
        e.clearance.depth,
      ))
        return true;
    }
    return false;
  }

  Offset _findFreeSpot(double w, double d, DesignPlanModel plan) {
    final minX = w / 2 + 0.25;
    final maxX = plan.widthM - w / 2 - 0.25;
    final minY = d / 2 + 0.25;
    final maxY = plan.lengthM - d / 2 - 0.25;
    if (minX <= maxX && minY <= maxY) {
      for (double y = minY; y <= maxY + 0.001; y += 0.25) {
        for (double x = minX; x <= maxX + 0.001; x += 0.25) {
          if (!_overlaps(x, y, w, d, plan)) return Offset(x, y);
        }
      }
    }
    return Offset(plan.widthM / 2, plan.lengthM / 2);
  }

  Future<void> _addEquipment(EquipmentItemModel item) async {
    final plan = _current;
    if (plan == null || _saving) {
      _showMessage('Generate or open a plan first.');
      return;
    }
    final spot = _findFreeSpot(
      item.footprintWidthM,
      item.footprintDepthM,
      plan,
    );
    final ok = await _applyOperations([
      {
        'op': 'add',
        'object': {
          'type': item.category,
          'label': item.name,
          'x': spot.dx,
          'y': spot.dy,
          'width': item.footprintWidthM,
          'depth': item.footprintDepthM,
          'heightM': item.heightM,
          'equipmentId': item.equipmentId,
        },
      },
    ], backup: plan);
    if (ok && mounted && _current != null && _current!.objects.isNotEmpty) {
      setState(() => _selectedId = _current!.objects.last.id);
      _showMessage(
        'Added "${item.name}" using verified catalog dimensions and price.',
      );
    }
  }

  Future<void> _deleteCurrentPlan() async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty || _saving) return;
    final confirmed = await _confirm(
      'Delete this saved plan?',
      'This removes "${plan.eventTitle ?? '${plan.eventTypeLabel} plan'}" and its revision history from your account. This cannot be undone.',
      confirmLabel: 'Delete plan',
      destructive: true,
    );
    if (!confirmed) return;
    try {
      await _api.delete(plan.designId);
      if (!mounted) return;
      setState(() {
        _designs = _designs.where((d) => d.designId != plan.designId).toList();
        _current = _designs.isNotEmpty ? _designs.first : null;
        _selectedId = null;
        _undoStack.clear();
        _redoStack.clear();
      });
      _showMessage('Plan deleted.');
    } catch (e) {
      _showMessage(e.toString());
    }
  }

  Future<void> _download(String format) async {
    final plan = _current;
    if (plan == null || plan.designId.isEmpty || _saving) return;
    try {
      final file = await _api.export(plan.designId, format);
      if (!mounted) return;
      final isText = format == 'svg' || format == 'json';
      await ArtifactActionService.downloadTextOrBytes(
        context,
        bytes: file.bytes,
        fileName: file.fileName,
        mimeType: file.mimeType,
        clipboardFallbackText: isText ? file.text : null,
        label: format == 'svg'
            ? '2D plan SVG'
            : format == 'svg3d'
            ? '3D snapshot SVG'
            : '3D scene JSON',
      );
    } catch (e) {
      _showMessage(e.toString());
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
              context.go('/home');
            }
          },
        ),
        title: const Row(
          children: [
            Icon(
              Icons.architecture_rounded,
              size: 19,
              color: AppColors.primary,
            ),
            SizedBox(width: 9),
            Flexible(
              child: Text(
                '2D Space Planner',
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 15.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
        actions: [
          if (_current != null) ...[
            IconButton(
              tooltip: 'Undo move',
              onPressed: _undoStack.isEmpty || _saving ? null : _undo,
              icon: Icon(
                Icons.undo_rounded,
                size: 20,
                color: _undoStack.isEmpty || _saving
                    ? AppColors.textSecondary.withValues(alpha: 0.4)
                    : AppColors.textPrimary,
              ),
            ),
            IconButton(
              tooltip: 'Redo move',
              onPressed: _redoStack.isEmpty || _saving ? null : _redo,
              icon: Icon(
                Icons.redo_rounded,
                size: 20,
                color: _redoStack.isEmpty || _saving
                    ? AppColors.textSecondary.withValues(alpha: 0.4)
                    : AppColors.textPrimary,
              ),
            ),
            PopupMenuButton<String>(
              tooltip: 'Export exact render',
              color: AppColors.surfaceLighter,
              icon: const Icon(
                Icons.download_rounded,
                color: AppColors.textPrimary,
                size: 21,
              ),
              onSelected: _download,
              itemBuilder: (_) => const [
                PopupMenuItem(
                  value: 'svg',
                  child: Text(
                    'Download 2D plan (SVG)',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                    ),
                  ),
                ),
                PopupMenuItem(
                  value: 'svg3d',
                  child: Text(
                    'Download 3D snapshot (SVG)',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                    ),
                  ),
                ),
                PopupMenuItem(
                  value: 'scene3d',
                  child: Text(
                    'Download 3D scene (JSON)',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                    ),
                  ),
                ),
              ],
            ),
            IconButton(
              tooltip: 'Delete saved plan',
              onPressed: _saving ? null : _deleteCurrentPlan,
              icon: const Icon(
                Icons.delete_outline_rounded,
                color: AppColors.error,
                size: 20,
              ),
            ),
          ],
          IconButton(
            tooltip: 'New plan',
            onPressed: _saving ? null : _newPlan,
            icon: const Icon(
              Icons.add_circle_outline_rounded,
              color: AppColors.primary,
              size: 21,
            ),
          ),
          const SizedBox(width: 6),
        ],
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_loadError != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.cloud_off_rounded,
                size: 36,
                color: AppColors.textSecondary,
              ),
              const SizedBox(height: 12),
              Text(
                _loadError!,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 13.5,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 14),
              OutlinedButton.icon(
                onPressed: _bootstrap,
                icon: const Icon(Icons.refresh_rounded, size: 17),
                label: const Text('Try again'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.textPrimary,
                  side: const BorderSide(color: AppColors.glassBorder),
                  minimumSize: const Size(0, 44),
                ),
              ),
            ],
          ),
        ),
      );
    }
    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= 1120;
        if (wide) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(
                width: 318,
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(16, 14, 8, 22),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _buildSetupPanel(),
                      const SizedBox(height: 12),
                      _buildSavedPanel(),
                      const SizedBox(height: 12),
                      _buildEquipmentPanel(),
                    ],
                  ),
                ),
              ),
              Expanded(child: _buildCenter()),
              SizedBox(
                width: 310,
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(8, 10, 16, 22),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _buildSelectedPanel(),
                      const SizedBox(height: 12),
                      _buildValidationPanel(),
                      const SizedBox(height: 12),
                      _buildBomPanel(),
                    ],
                  ),
                ),
              ),
            ],
          );
        }
        return SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(14, 8, 14, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_current != null) ...[
                _buildCurrentToolbar(),
                const SizedBox(height: 8),
                SizedBox(height: 370, child: _buildCanvasCard()),
                const SizedBox(height: 12),
                _buildSelectedPanel(),
                const SizedBox(height: 12),
                _buildValidationPanel(),
                const SizedBox(height: 12),
                _buildBomPanel(),
                const SizedBox(height: 14),
              ] else ...[
                _buildEmptyCanvas(),
                const SizedBox(height: 14),
              ],
              _buildSetupPanel(),
              const SizedBox(height: 12),
              _buildSavedPanel(),
              const SizedBox(height: 12),
              _buildEquipmentPanel(),
            ],
          ),
        );
      },
    );
  }

  Widget _panel({required Widget child, EdgeInsetsGeometry? padding}) {
    return Container(
      padding: padding ?? const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: child,
    );
  }

  InputDecoration _fieldDec(String label, {String? hint}) {
    return InputDecoration(
      labelText: label,
      hintText: hint,
      labelStyle: const TextStyle(
        color: AppColors.textSecondary,
        fontSize: 12.5,
      ),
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
  }

  Widget _spaceModeOption({
    required IconData icon,
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(9),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 9),
        decoration: BoxDecoration(
          color: selected
              ? AppColors.primary.withValues(alpha: 0.12)
              : AppColors.surfaceLighter.withValues(alpha: 0.35),
          borderRadius: BorderRadius.circular(9),
          border: Border.all(
            color: selected
                ? AppColors.primary.withValues(alpha: 0.65)
                : AppColors.glassBorder,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 15,
              color: selected ? AppColors.primary : AppColors.textSecondary,
            ),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: selected
                      ? AppColors.textPrimary
                      : AppColors.textSecondary,
                  fontSize: 12,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSetupPanel() {
    return _panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Icon(Icons.tune_rounded, size: 17, color: AppColors.primary),
              SizedBox(width: 7),
              Text(
                'Set up a space plan',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 14.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 5),
          const Text(
            'Only real room dimensions and verified equipment are used. Geometry is solved deterministically, then you can drag/edit it.',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11.8,
              height: 1.4,
            ),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: _eventType,
            isExpanded: true,
            dropdownColor: AppColors.surface,
            style: const TextStyle(color: AppColors.textPrimary, fontSize: 13),
            decoration: _fieldDec('Event type'),
            items: const [
              DropdownMenuItem(value: 'wedding', child: Text('Wedding')),
              DropdownMenuItem(
                value: 'corporate_conference',
                child: Text('Corporate conference'),
              ),
              DropdownMenuItem(
                value: 'birthday',
                child: Text('Birthday / private party'),
              ),
            ],
            onChanged: (v) => setState(() {
              _eventType = v ?? 'wedding';
              if (_layoutMode != 'auto') {
                _layoutMode = _eventType == 'corporate_conference'
                    ? 'theatre'
                    : 'banquet';
              }
            }),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _titleCtrl,
            style: const TextStyle(color: AppColors.textPrimary, fontSize: 13),
            decoration: _fieldDec(
              'Event title (optional)',
              hint: 'e.g. Riya & Kabir Wedding',
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _guestCtrl,
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: _fieldDec('Guests'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: DropdownButtonFormField<String>(
                  value: _layoutMode,
                  isExpanded: true,
                  dropdownColor: AppColors.surface,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12.5,
                  ),
                  decoration: _fieldDec('Layout'),
                  items: const [
                    DropdownMenuItem(value: 'auto', child: Text('Auto')),
                    DropdownMenuItem(value: 'banquet', child: Text('Banquet')),
                    DropdownMenuItem(value: 'theatre', child: Text('Theatre')),
                  ],
                  onChanged: (v) => setState(() => _layoutMode = v ?? 'auto'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _spaceModeOption(
                  icon: Icons.home_work_outlined,
                  label: 'Indoor venue',
                  selected: !_openSky,
                  onTap: () => setState(() => _openSky = false),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _spaceModeOption(
                  icon: Icons.wb_sunny_outlined,
                  label: 'Open ground',
                  selected: _openSky,
                  onTap: () => setState(() => _openSky = true),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _lengthCtrl,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: _fieldDec('Length (m)', hint: 'e.g. 24'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: TextField(
                  controller: _widthCtrl,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: _fieldDec('Width (m)', hint: 'e.g. 20'),
                ),
              ),
              if (!_openSky) ...[
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: _ceilingCtrl,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                    ),
                    decoration: _fieldDec('Ceiling (m)'),
                  ),
                ),
              ],
            ],
          ),
          if (_openSky) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: AppColors.success.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(9),
                border: Border.all(
                  color: AppColors.success.withValues(alpha: 0.3),
                ),
              ),
              child: const Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.wb_sunny_outlined,
                    size: 15,
                    color: AppColors.success,
                  ),
                  SizedBox(width: 7),
                  Expanded(
                    child: Text(
                      'Open ground — no ceiling limit. Height is not roof-constrained; ground support, anchoring and weather safety still need professional verification.',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 11.2,
                        height: 1.4,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 12),
          ElevatedButton.icon(
            onPressed: _generating || _saving ? null : _generate,
            icon: _generating
                ? const SizedBox(
                    width: 15,
                    height: 15,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.black,
                    ),
                  )
                : const Icon(
                    Icons.auto_awesome_rounded,
                    size: 17,
                    color: Colors.black,
                  ),
            label: Text(
              _generating ? 'Generating plan…' : 'Generate new 2D plan',
              style: const TextStyle(
                color: Colors.black,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.black,
              elevation: 0,
              minimumSize: const Size(double.infinity, 44),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          ),
          const SizedBox(height: 8),
          const Text(
            'Stage, seating, aisles, exits, capacity and BOM are calculated from geometry. Output always stays marked preliminary.',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11,
              height: 1.35,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSavedPanel() {
    return _panel(
      padding: const EdgeInsets.fromLTRB(14, 12, 10, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Icon(
                Icons.folder_open_rounded,
                size: 16,
                color: AppColors.info,
              ),
              const SizedBox(width: 7),
              const Expanded(
                child: Text(
                  'Saved space plans',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              Text(
                '${_designs.length}',
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (_designs.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 6),
              child: Text(
                'No saved plans yet. Generate one above.',
                style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
              ),
            )
          else
            ..._designs.take(12).map((d) {
              final selected = d.designId == _current?.designId;
              return Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: InkWell(
                  onTap: _saving ? null : () => _openDesign(d),
                  borderRadius: BorderRadius.circular(9),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: selected
                          ? AppColors.primary.withValues(alpha: 0.10)
                          : AppColors.surfaceLighter.withValues(alpha: 0.35),
                      borderRadius: BorderRadius.circular(9),
                      border: Border.all(
                        color: selected
                            ? AppColors.primary.withValues(alpha: 0.55)
                            : AppColors.glassBorder,
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          d.layoutMode == 'theatre'
                              ? Icons.event_seat_outlined
                              : Icons.table_restaurant_outlined,
                          size: 16,
                          color: selected
                              ? AppColors.primary
                              : AppColors.textSecondary,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                d.eventTitle?.isNotEmpty == true
                                    ? d.eventTitle!
                                    : '${d.eventTypeLabel} plan',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 12.5,
                                  fontWeight: selected
                                      ? FontWeight.w700
                                      : FontWeight.w500,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                'v${d.version} · ${d.layoutMode} · ${d.guestCount} guests · ${d.widthM.toStringAsFixed(0)}×${d.lengthM.toStringAsFixed(0)}m',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: AppColors.textSecondary,
                                  fontSize: 10.8,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildEquipmentPanel() {
    return _panel(
      padding: const EdgeInsets.fromLTRB(14, 12, 10, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Icon(
                Icons.inventory_2_outlined,
                size: 16,
                color: AppColors.success,
              ),
              SizedBox(width: 7),
              Expanded(
                child: Text(
                  'Verified equipment library',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          const Text(
            'Admin-managed tools with real dimensions and prices. Add any item, then drag it into place.',
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11.5,
              height: 1.35,
            ),
          ),
          const SizedBox(height: 9),
          if (_equipment.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 4),
              child: Text(
                'No planner-ready equipment yet. Add and verify items in Admin → Catalog & KYC → Equipment & Kits.',
                style: TextStyle(
                  color: AppColors.warning,
                  fontSize: 12,
                  height: 1.4,
                ),
              ),
            )
          else
            ..._equipment.map((eq) {
              return Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Container(
                  padding: const EdgeInsets.fromLTRB(10, 8, 4, 8),
                  decoration: BoxDecoration(
                    color: AppColors.surfaceLighter.withValues(alpha: 0.35),
                    borderRadius: BorderRadius.circular(9),
                    border: Border.all(color: AppColors.glassBorder),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              eq.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: AppColors.textPrimary,
                                fontSize: 12.2,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              '${_fmt(eq.footprintWidthM)}×${_fmt(eq.footprintDepthM)}×${_fmt(eq.heightM)}m · ${eq.categoryLabel} · ${eq.unitPriceInr == null ? 'not priced' : _inr.format(eq.unitPriceInr)}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 10.7,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: _current == null
                            ? 'Open a plan first'
                            : 'Add to plan',
                        onPressed: _current == null || _saving
                            ? null
                            : () => _addEquipment(eq),
                        icon: Icon(
                          Icons.add_circle_outline_rounded,
                          size: 19,
                          color: _current == null || _saving
                              ? AppColors.textSecondary.withValues(alpha: 0.35)
                              : AppColors.primary,
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _buildEmptyCanvas() {
    return _panel(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 34),
      child: Column(
        children: [
          Container(
            width: 58,
            height: 58,
            decoration: BoxDecoration(
              color: AppColors.primary.withValues(alpha: 0.10),
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Icon(
              Icons.architecture_rounded,
              size: 30,
              color: AppColors.primary,
            ),
          ),
          const SizedBox(height: 14),
          const Text(
            'No space plan open',
            style: TextStyle(
              color: AppColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 6),
          const Text(
            'Enter your event type, guest count and room dimensions to generate an editable 2D floorplan with stage, seating, aisles, exits and BOM.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12.5,
              height: 1.45,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCurrentToolbar() {
    final plan = _current!;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Wrap(
        spacing: 8,
        runSpacing: 6,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Text(
            plan.eventTitle?.isNotEmpty == true
                ? plan.eventTitle!
                : '${plan.eventTypeLabel} plan',
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 14,
              fontWeight: FontWeight.w700,
            ),
          ),
          _tagChip(plan.eventTypeLabel, AppColors.info),
          _tagChip(
            plan.layoutMode == 'theatre' ? 'Theatre' : 'Banquet',
            AppColors.info,
          ),
          _tagChip(
            plan.openSky
                ? 'Open ground · no ceiling limit'
                : 'Ceiling ${_fmt(plan.ceilingHeightM ?? 3.5)}m',
            plan.openSky ? AppColors.success : AppColors.textSecondary,
          ),
          _tagChip(
            'v${plan.version} / r${plan.revision}',
            AppColors.textSecondary,
          ),
          if (_saving) ...[
            const SizedBox(
              width: 13,
              height: 13,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: AppColors.primary,
              ),
            ),
            const Text(
              'Saving…',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 11.5),
            ),
          ] else if (plan.downstreamStale) ...[
            _tagChip('Downstream needs review', AppColors.warning),
          ] else ...[
            _tagChip('Saved', AppColors.success),
          ],
        ],
      ),
    );
  }

  Widget _tagChip(String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 10.5,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }

  Widget _buildCanvasCard() {
    final plan = _current;
    if (plan == null) return _buildEmptyCanvas();
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF0F1014),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.glassBorder),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          Expanded(
            child: DesignCanvas(
              plan: plan,
              selectedObjectId: _selectedId,
              enabled: !_saving,
              onSelect: (id) {
                if (_saving) return;
                setState(() => _selectedId = id);
              },
              onDragPreview: _onDragPreview,
              onDragEnd: _onDragEnd,
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: const BoxDecoration(
              color: AppColors.surface,
              border: Border(top: BorderSide(color: AppColors.glassBorder)),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.open_with_rounded,
                  size: 14,
                  color: AppColors.textSecondary,
                ),
                const SizedBox(width: 6),
                const Expanded(
                  child: Text(
                    'Drag items to move (0.25m snap). Tap to select. Red = collision or blocked exit.',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 11.2,
                      height: 1.3,
                    ),
                  ),
                ),
                if (_saving)
                  const Padding(
                    padding: EdgeInsets.only(left: 8),
                    child: SizedBox(
                      width: 13,
                      height: 13,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCenter() {
    if (_current == null) {
      return Padding(
        padding: const EdgeInsets.fromLTRB(4, 14, 6, 22),
        child: _buildEmptyCanvas(),
      );
    }
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 14, 6, 22),
      child: Column(
        children: [
          _buildCurrentToolbar(),
          const SizedBox(height: 10),
          Expanded(child: _buildCanvasCard()),
        ],
      ),
    );
  }

  Widget _buildSelectedPanel() {
    final obj = _selected;
    return _panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Icon(Icons.touch_app_outlined, size: 16, color: AppColors.info),
              SizedBox(width: 7),
              Text(
                'Selected object',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 9),
          if (obj == null)
            const Text(
              'Tap an item on the floorplan to select it. Drag to move; use the buttons here to lock, resize, rename, rotate or remove it.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12,
                height: 1.4,
              ),
            )
          else ...[
            Text(
              obj.label,
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            Wrap(
              spacing: 6,
              runSpacing: 5,
              children: [
                _tagChip(obj.type, AppColors.info),
                _tagChip(obj.layer, AppColors.textSecondary),
                if (obj.locked) _tagChip('Locked', AppColors.warning),
                if (obj.equipmentId != null)
                  _tagChip('Catalog linked', AppColors.success),
                if (obj.seats != null)
                  _tagChip('${obj.seats} seats', AppColors.info),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              'x ${_fmt(obj.x)}m · y ${_fmt(obj.y)}m · ${_fmt(obj.width)}m × ${_fmt(obj.depth)}m${obj.rotation != 0 ? ' · ${_fmt(obj.rotation)}°' : ''}',
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.8,
                height: 1.35,
              ),
            ),
            if (obj.equipmentId != null) ...[
              const SizedBox(height: 3),
              Text(
                'Equipment: ${obj.equipmentId}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 10.8,
                ),
              ),
            ],
            const SizedBox(height: 10),
            Wrap(
              spacing: 7,
              runSpacing: 7,
              children: [
                _miniAction(
                  icon: obj.locked
                      ? Icons.lock_open_rounded
                      : Icons.lock_outline_rounded,
                  label: obj.locked ? 'Unlock' : 'Lock',
                  onTap: _saving ? null : _toggleLock,
                ),
                _miniAction(
                  icon: Icons.rotate_90_degrees_cw_rounded,
                  label: '+15°',
                  onTap: _saving || obj.locked ? null : _rotateSelected,
                ),
                _miniAction(
                  icon: Icons.edit_outlined,
                  label: 'Size / label',
                  onTap: _saving || obj.locked ? null : _editSelected,
                ),
                _miniAction(
                  icon: Icons.delete_outline_rounded,
                  label: 'Remove',
                  color: AppColors.error,
                  onTap: _saving || obj.locked ? null : _deleteSelected,
                ),
              ],
            ),
            if (obj.locked) ...[
              const SizedBox(height: 7),
              const Text(
                'Locked objects cannot be dragged, resized or deleted. The server enforces the same rule.',
                style: TextStyle(
                  color: AppColors.warning,
                  fontSize: 11.2,
                  height: 1.35,
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }

  Widget _miniAction({
    required IconData icon,
    required String label,
    required VoidCallback? onTap,
    Color color = AppColors.textPrimary,
  }) {
    final disabled = onTap == null;
    final effective = disabled
        ? AppColors.textSecondary.withValues(alpha: 0.4)
        : color;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 7),
        decoration: BoxDecoration(
          color: AppColors.surfaceLighter.withValues(alpha: 0.45),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: AppColors.glassBorder),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 14, color: effective),
            const SizedBox(width: 5),
            Text(
              label,
              style: TextStyle(
                color: effective,
                fontSize: 11.5,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildValidationPanel() {
    final plan = _current;
    if (plan == null) {
      return _panel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: const [
            Text(
              'Checks & safety',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
              ),
            ),
            SizedBox(height: 7),
            Text(
              'Checks run automatically after every edit: bounds, overlaps, aisle blocks, exit clearance and seated capacity.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12,
                height: 1.4,
              ),
            ),
          ],
        ),
      );
    }
    final val = plan.validation;
    return _panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Icon(
                Icons.fact_check_outlined,
                size: 16,
                color: AppColors.info,
              ),
              const SizedBox(width: 7),
              const Expanded(
                child: Text(
                  'Checks & safety',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              _tagChip(
                val.passed
                    ? 'PRELIMINARY PASS'
                    : '${val.errorCount} ERROR${val.errorCount == 1 ? '' : 'S'}',
                val.passed ? AppColors.success : AppColors.error,
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'Required review: ${plan.requiresReview ? 'YES — preliminary plan' : 'No'}',
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 11.8,
            ),
          ),
          if (plan.downstreamStale) ...[
            const SizedBox(height: 4),
            Text(
              'Downstream stale after edit: ${plan.staleArtifacts.join(', ')}',
              style: const TextStyle(
                color: AppColors.warning,
                fontSize: 11.5,
                height: 1.35,
              ),
            ),
          ],
          if (val.issues.isNotEmpty) ...[
            const SizedBox(height: 10),
            ...val.issues.map((issue) {
              final isError = issue.severity == 'error';
              final color = isError ? AppColors.error : AppColors.warning;
              return Padding(
                padding: const EdgeInsets.only(bottom: 7),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      isError
                          ? Icons.error_outline_rounded
                          : Icons.warning_amber_rounded,
                      size: 14,
                      color: color,
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        issue.message,
                        style: TextStyle(
                          color: color,
                          fontSize: 11.5,
                          height: 1.4,
                        ),
                      ),
                    ),
                  ],
                ),
              );
            }),
          ] else ...[
            const SizedBox(height: 8),
            const Text(
              'No geometry conflicts detected in the saved version. Still verify dimensions, exits and local fire norms on site.',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.8,
                height: 1.4,
              ),
            ),
          ],
          if (plan.warnings.isNotEmpty) ...[
            const SizedBox(height: 6),
            ...plan.warnings.map(
              (w) => Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Text(
                  'Note: $w',
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.4,
                    height: 1.35,
                  ),
                ),
              ),
            ),
          ],
          if (plan.assumptions.isNotEmpty) ...[
            const SizedBox(height: 8),
            const Text(
              'Assumptions (not verified)',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontSize: 11.5,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            ...plan.assumptions
                .take(5)
                .map(
                  (a) => Padding(
                    padding: const EdgeInsets.only(bottom: 4),
                    child: Text(
                      '• $a',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 11.2,
                        height: 1.35,
                      ),
                    ),
                  ),
                ),
          ],
          const SizedBox(height: 6),
          Text(
            plan.disclaimer,
            style: TextStyle(
              color: AppColors.warning.withValues(alpha: 0.85),
              fontSize: 10.5,
              height: 1.35,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBomPanel() {
    final plan = _current;
    if (plan == null) return const SizedBox.shrink();
    final priced = plan.bom.fold<int>(
      0,
      (sum, b) => sum + (b.lineTotalPaise ?? 0),
    );
    final unpriced = plan.bom.where((b) => b.unitPricePaise == null).length;
    final shortfall = plan.seatedCapacity < plan.guestCount;
    return _panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Row(
            children: [
              Icon(
                Icons.receipt_long_outlined,
                size: 16,
                color: AppColors.primary,
              ),
              SizedBox(width: 7),
              Text(
                'Capacity & BOM',
                style: TextStyle(
                  color: AppColors.textPrimary,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Text(
                '${plan.seatedCapacity} / ${plan.guestCount}',
                style: TextStyle(
                  color: shortfall ? AppColors.error : AppColors.success,
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(width: 7),
              const Expanded(
                child: Text(
                  'seated guests in placed layout',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.5,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: plan.guestCount <= 0
                  ? 0
                  : math.min(1, plan.seatedCapacity / plan.guestCount),
              minHeight: 6,
              backgroundColor: AppColors.surfaceLighter,
              valueColor: AlwaysStoppedAnimation(
                shortfall ? AppColors.error : AppColors.success,
              ),
            ),
          ),
          if (shortfall) ...[
            const SizedBox(height: 6),
            Text(
              'Short by ${plan.guestCount - plan.seatedCapacity} seats — enlarge the room, lower guests or change layout mode.',
              style: const TextStyle(
                color: AppColors.error,
                fontSize: 11.4,
                height: 1.35,
              ),
            ),
          ],
          const SizedBox(height: 12),
          if (plan.bom.isEmpty)
            const Text(
              'No billable items yet.',
              style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
            )
          else ...[
            ...plan.bom.map(
              (line) => Padding(
                padding: const EdgeInsets.only(bottom: 7),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${_fmt(line.quantity)} ${line.unit} × ${line.label}',
                            style: const TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 11.8,
                              fontWeight: FontWeight.w600,
                              height: 1.3,
                            ),
                          ),
                          Text(
                            line.unitPricePaise == null
                                ? (line.equipmentId == null
                                      ? 'preliminary estimate — not priced'
                                      : 'catalog price missing')
                                : '${_inr.format(line.unitPricePaise! / 100)} each',
                            style: TextStyle(
                              color: line.unitPricePaise == null
                                  ? AppColors.warning
                                  : AppColors.textSecondary,
                              fontSize: 10.7,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      line.lineTotalPaise == null
                          ? '—'
                          : _inr.format(line.lineTotalPaise! / 100),
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 11.8,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const Divider(color: AppColors.glassBorder, height: 14),
            Text(
              'Priced total: ${_inr.format(priced / 100)}',
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
              ),
            ),
            if (unpriced > 0) ...[
              const SizedBox(height: 3),
              Text(
                '$unpriced line${unpriced == 1 ? '' : 's'} not priced (excluded from total). Add verified prices in Admin → Equipment & Kits.',
                style: const TextStyle(
                  color: AppColors.warning,
                  fontSize: 11,
                  height: 1.35,
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }
}

class _EditObjectDialog extends StatefulWidget {
  final DesignObjectModel object;

  const _EditObjectDialog({required this.object});

  @override
  State<_EditObjectDialog> createState() => _EditObjectDialogState();
}

class _EditObjectDialogState extends State<_EditObjectDialog> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _label;
  late final TextEditingController _width;
  late final TextEditingController _depth;
  late final TextEditingController _height;
  late final TextEditingController _rotation;

  @override
  void initState() {
    super.initState();
    String fmt(double v) => v == v.roundToDouble()
        ? v.toStringAsFixed(0)
        : v
              .toStringAsFixed(2)
              .replaceFirst(RegExp(r'0+$'), '')
              .replaceFirst(RegExp(r'\.$'), '');
    _label = TextEditingController(text: widget.object.label);
    _width = TextEditingController(text: fmt(widget.object.width));
    _depth = TextEditingController(text: fmt(widget.object.depth));
    _height = TextEditingController(
      text: widget.object.heightM == null ? '' : fmt(widget.object.heightM!),
    );
    _rotation = TextEditingController(text: fmt(widget.object.rotation));
  }

  @override
  void dispose() {
    _label.dispose();
    _width.dispose();
    _depth.dispose();
    _height.dispose();
    _rotation.dispose();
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

  void _save() {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final patch = <String, dynamic>{
      'label': _label.text.trim(),
      'width': double.parse(_width.text.trim()),
      'depth': double.parse(_depth.text.trim()),
      'rotation': double.parse(_rotation.text.trim()),
    };
    if (_height.text.trim().isNotEmpty) {
      patch['heightM'] = double.parse(_height.text.trim());
    }
    Navigator.of(context).pop(patch);
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      title: const Text(
        'Edit object geometry',
        style: TextStyle(
          color: AppColors.textPrimary,
          fontSize: 16.5,
          fontWeight: FontWeight.w700,
        ),
      ),
      content: SizedBox(
        width: 420,
        child: Form(
          key: _formKey,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextFormField(
                  controller: _label,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: _dec('Label'),
                  validator: (v) =>
                      (v ?? '').trim().isEmpty ? 'Label cannot be empty' : null,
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
                        decoration: _dec('Width (m)'),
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
                        decoration: _dec('Depth (m)'),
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
                        validator: (v) {
                          final text = (v ?? '').trim();
                          if (text.isEmpty) return null;
                          final n = double.tryParse(text);
                          return n == null || n <= 0 ? 'Positive number' : null;
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextFormField(
                        controller: _rotation,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                          signed: true,
                        ),
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 13,
                        ),
                        decoration: _dec('Rotation (°)'),
                        validator: (v) {
                          final n = double.tryParse((v ?? '').trim());
                          return n == null ? 'Enter degrees' : null;
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                const Text(
                  'Changes are validated on the server. Moving or resizing into another object is saved with a visible conflict warning; locked objects must be unlocked first.',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 11.3,
                    height: 1.4,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text(
            'Cancel',
            style: TextStyle(color: AppColors.textSecondary),
          ),
        ),
        ElevatedButton(
          onPressed: _save,
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.primary,
            foregroundColor: Colors.black,
            elevation: 0,
            minimumSize: const Size(0, 42),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(9),
            ),
          ),
          child: const Text(
            'Save changes',
            style: TextStyle(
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
