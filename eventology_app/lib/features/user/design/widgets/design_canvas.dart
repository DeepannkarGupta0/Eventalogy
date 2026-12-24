import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../models/design_plan_model.dart';

/// Interactive 2D floorplan canvas.
///
/// Supports:
/// - drag to move (single or multi-selection)
/// - corner resize handles and a rotation handle on the selected object
/// - shift/ctrl tap to add/remove from selection
/// - marquee selection by dragging on empty floor
/// - layer visibility, grid/label/dimension toggles and snap toggle
///
/// All edits are only previews; the parent commits operations to the
/// deterministic server validator on gesture end.
class DesignCanvas extends StatefulWidget {
  final DesignPlanModel plan;
  final Set<String> selectedIds;
  final ValueChanged<Set<String>> onSelectionChanged;
  final void Function(Map<String, DesignObjectModel> updated) onObjectsPreview;
  final void Function(Map<String, DesignObjectModel> updated, String label)
  onObjectsCommit;
  final bool enabled;
  final bool showGrid;
  final bool showLabels;
  final bool showDimensions;
  final bool snapToGrid;
  final Set<String> hiddenLayers;

  const DesignCanvas({
    super.key,
    required this.plan,
    required this.selectedIds,
    required this.onSelectionChanged,
    required this.onObjectsPreview,
    required this.onObjectsCommit,
    this.enabled = true,
    this.showGrid = true,
    this.showLabels = true,
    this.showDimensions = true,
    this.snapToGrid = true,
    this.hiddenLayers = const {},
  });

  @override
  State<DesignCanvas> createState() => _DesignCanvasState();
}

class _DesignCanvasState extends State<DesignCanvas> {
  String? _mode; // move | resize | rotate | marquee
  String? _handle;
  String _primaryId = '';
  Map<String, DesignObjectModel> _originals = {};
  Map<String, DesignObjectModel> _latestUpdated = {};
  Offset _startM = Offset.zero;
  Offset _marqueeCurrent = Offset.zero;
  Offset? _marqueeStart;
  bool _marqueeAdd = false;
  double _startAngle = 0;
  double _lastDx = 0;
  double _lastDy = 0;
  double _lastRotation = 0;

  static const double _gridSnapM = 0.25;
  static const double _handleHitPx = 11;
  static const double _rotateHandleOffsetPx = 26;

  double _snap(double value) {
    if (!widget.snapToGrid) return (value * 1000).round() / 1000;
    return (value / _gridSnapM).round() * _gridSnapM;
  }

  double _r3(double v) => (v * 1000).round() / 1000;

  bool _visible(DesignObjectModel obj) =>
      !widget.hiddenLayers.contains(obj.layer);

  bool _modifierPressed() {
    final kb = HardwareKeyboard.instance;
    return kb.isShiftPressed || kb.isControlPressed || kb.isMetaPressed;
  }

  Offset _localMeters(
    DesignObjectModel obj,
    Offset screen,
    double scale,
    Offset offset,
  ) {
    final mx = (screen.dx - offset.dx) / scale - obj.x;
    final my = (screen.dy - offset.dy) / scale - obj.y;
    final r = -obj.rotation * math.pi / 180;
    return Offset(
      mx * math.cos(r) - my * math.sin(r),
      mx * math.sin(r) + my * math.cos(r),
    );
  }

  Offset _handleScreen(
    DesignObjectModel obj,
    Offset localM,
    double scale,
    Offset offset,
  ) {
    final r = obj.rotation * math.pi / 180;
    final rx = localM.dx * math.cos(r) - localM.dy * math.sin(r);
    final ry = localM.dx * math.sin(r) + localM.dy * math.cos(r);
    return Offset(
      offset.dx + (obj.x + rx) * scale,
      offset.dy + (obj.y + ry) * scale,
    );
  }

  String? _hitHandle(
    Offset local,
    DesignObjectModel obj,
    double scale,
    Offset offset,
  ) {
    final corners = <String, Offset>{
      'nw': Offset(-obj.width / 2, -obj.depth / 2),
      'ne': Offset(obj.width / 2, -obj.depth / 2),
      'se': Offset(obj.width / 2, obj.depth / 2),
      'sw': Offset(-obj.width / 2, obj.depth / 2),
    };
    final rotatePoint = _handleScreen(
      obj,
      Offset(0, -obj.depth / 2 - _rotateHandleOffsetPx / scale),
      scale,
      offset,
    );
    if ((local - rotatePoint).distance <= _handleHitPx) return 'rotate';
    for (final entry in corners.entries) {
      final p = _handleScreen(obj, entry.value, scale, offset);
      if ((local - p).distance <= _handleHitPx) return entry.key;
    }
    return null;
  }

  DesignObjectModel? _hitObject(double mx, double my) {
    for (final obj in widget.plan.objects.reversed) {
      if (!_visible(obj)) continue;
      final dx = mx - obj.x;
      final dy = my - obj.y;
      final r = -obj.rotation * math.pi / 180;
      final lx = dx * math.cos(r) - dy * math.sin(r);
      final ly = dx * math.sin(r) + dy * math.cos(r);
      final pad = 0.12;
      if (obj.shape == 'circle') {
        final rx = obj.width / 2 + pad;
        final ry = obj.depth / 2 + pad;
        if ((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1) return obj;
      } else if (lx.abs() <= obj.width / 2 + pad &&
          ly.abs() <= obj.depth / 2 + pad) {
        return obj;
      }
    }
    return null;
  }

  DesignObjectModel? _selectedSingle() {
    if (widget.selectedIds.length != 1) return null;
    final id = widget.selectedIds.first;
    for (final o in widget.plan.objects) {
      if (o.id == id) return o;
    }
    return null;
  }

  void _beginResizeOrRotate(
    String handle,
    DesignObjectModel obj,
    Offset startM,
  ) {
    _mode = handle == 'rotate' ? 'rotate' : 'resize';
    _handle = handle;
    _primaryId = obj.id;
    _originals = {obj.id: obj};
    _latestUpdated = {};
    _startM = startM;
    if (handle == 'rotate') {
      _startAngle = math.atan2(startM.dy - obj.y, startM.dx - obj.x);
      _lastRotation = obj.rotation;
    }
  }

  Map<String, DesignObjectModel> _computePreview(
    Offset pointerM,
    double scale,
    Offset offset,
  ) {
    final originals = _originals;
    if (originals.isEmpty) return const {};
    if (_mode == 'move') {
      final primary = originals[_primaryId] ?? originals.values.first;
      final rawDx = pointerM.dx - _startM.dx;
      final rawDy = pointerM.dy - _startM.dy;
      final snappedPrimaryX = _snap(primary.x + rawDx);
      final snappedPrimaryY = _snap(primary.y + rawDy);
      final dx = snappedPrimaryX - primary.x;
      final dy = snappedPrimaryY - primary.y;
      if ((dx - _lastDx).abs() < 0.0001 && (dy - _lastDy).abs() < 0.0001) {
        return _latestUpdated;
      }
      _lastDx = dx;
      _lastDy = dy;
      final updated = <String, DesignObjectModel>{};
      for (final entry in originals.entries) {
        updated[entry.key] = entry.value.copyWith(
          x: _r3(entry.value.x + dx),
          y: _r3(entry.value.y + dy),
        );
      }
      return updated;
    }

    final obj = originals[_primaryId];
    if (obj == null) return const {};
    if (_mode == 'resize') {
      final local = _localMeters(obj, pointerM, scale, offset);
      final lx = _snap(local.dx);
      final ly = _snap(local.dy);
      var left = -obj.width / 2;
      var right = obj.width / 2;
      var top = -obj.depth / 2;
      var bottom = obj.depth / 2;
      switch (_handle) {
        case 'nw':
          left = math.min(lx, right - 0.2);
          top = math.min(ly, bottom - 0.2);
        case 'ne':
          right = math.max(lx, left + 0.2);
          top = math.min(ly, bottom - 0.2);
        case 'se':
          right = math.max(lx, left + 0.2);
          bottom = math.max(ly, top + 0.2);
        case 'sw':
          left = math.min(lx, right - 0.2);
          bottom = math.max(ly, top + 0.2);
      }
      final newW = math.max(0.2, right - left);
      final newD = math.max(0.2, bottom - top);
      final lcx = (left + right) / 2;
      final lcy = (top + bottom) / 2;
      final r = obj.rotation * math.pi / 180;
      final wx = obj.x + lcx * math.cos(r) - lcy * math.sin(r);
      final wy = obj.y + lcx * math.sin(r) + lcy * math.cos(r);
      return {
        obj.id: obj.copyWith(
          x: _r3(wx),
          y: _r3(wy),
          width: _r3(newW),
          depth: _r3(newD),
        ),
      };
    }
    if (_mode == 'rotate') {
      final angle = math.atan2(pointerM.dy - obj.y, pointerM.dx - obj.x);
      var deltaDeg = (angle - _startAngle) * 180 / math.pi;
      while (deltaDeg > 180) {
        deltaDeg -= 360;
      }
      while (deltaDeg < -180) {
        deltaDeg += 360;
      }
      var rotation = ((obj.rotation + deltaDeg) / 5).round() * 5.0;
      rotation = ((rotation % 360) + 360) % 360;
      if ((rotation - _lastRotation).abs() < 0.001) return _latestUpdated;
      _lastRotation = rotation;
      return {obj.id: obj.copyWith(rotation: rotation)};
    }
    return const {};
  }

  void _finishDrag() {
    final mode = _mode;
    final updated = _latestUpdated;
    _mode = null;
    _handle = null;
    _primaryId = '';
    _originals = {};
    _latestUpdated = {};
    _lastDx = 0;
    _lastDy = 0;
    if (mode == 'move' || mode == 'resize' || mode == 'rotate') {
      if (updated.isNotEmpty) {
        final label = mode == 'move'
            ? 'Moved ${updated.length} object${updated.length == 1 ? '' : 's'}'
            : mode == 'resize'
            ? 'Resized object'
            : 'Rotated object';
        widget.onObjectsCommit(updated, label);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        if (!constraints.hasBoundedWidth || !constraints.hasBoundedHeight) {
          return const SizedBox.expand();
        }
        final padL = 34.0;
        final padT = 28.0;
        final padR = 26.0;
        final padB = 44.0;
        final availW = math.max(10.0, constraints.maxWidth - padL - padR);
        final availH = math.max(10.0, constraints.maxHeight - padT - padB);
        final scale = math.min(
          availW / math.max(widget.plan.widthM, 0.1),
          availH / math.max(widget.plan.lengthM, 0.1),
        );
        final offset = Offset(
          padL + (availW - widget.plan.widthM * scale) / 2,
          padT + (availH - widget.plan.lengthM * scale) / 2,
        );

        Offset toMetres(Offset local) => Offset(
          (local.dx - offset.dx) / scale,
          (local.dy - offset.dy) / scale,
        );

        return ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapUp: (details) {
              if (!widget.enabled) return;
              final m = toMetres(details.localPosition);
              final hit = _hitObject(m.dx, m.dy);
              final mod = _modifierPressed();
              if (hit == null) {
                if (!mod) widget.onSelectionChanged({});
                return;
              }
              if (mod) {
                final next = {...widget.selectedIds};
                if (!next.add(hit.id)) next.remove(hit.id);
                widget.onSelectionChanged(next);
              } else {
                widget.onSelectionChanged({hit.id});
              }
            },
            onPanStart: (details) {
              if (!widget.enabled) return;
              final m = toMetres(details.localPosition);
              final single = _selectedSingle();
              if (single != null && !single.locked && _visible(single)) {
                final handle = _hitHandle(
                  details.localPosition,
                  single,
                  scale,
                  offset,
                );
                if (handle != null) {
                  _beginResizeOrRotate(handle, single, m);
                  return;
                }
              }

              final hit = _hitObject(m.dx, m.dy);
              final mod = _modifierPressed();
              if (hit == null) {
                _mode = 'marquee';
                _marqueeStart = m;
                _marqueeCurrent = m;
                _marqueeAdd = mod;
                _latestUpdated = {};
                if (!mod && widget.selectedIds.isNotEmpty) {
                  widget.onSelectionChanged({});
                }
                setState(() {});
                return;
              }

              late Set<String> next;
              if (mod) {
                next = {...widget.selectedIds};
                if (!next.add(hit.id)) next.remove(hit.id);
              } else if (widget.selectedIds.contains(hit.id)) {
                next = {...widget.selectedIds};
              } else {
                next = {hit.id};
              }
              widget.onSelectionChanged(next);

              if (hit.locked) return;
              final originals = <String, DesignObjectModel>{};
              for (final obj in widget.plan.objects) {
                if (next.contains(obj.id) && !obj.locked && _visible(obj)) {
                  originals[obj.id] = obj;
                }
              }
              if (originals.isEmpty) return;
              _mode = 'move';
              _primaryId = originals.containsKey(hit.id)
                  ? hit.id
                  : originals.keys.first;
              _originals = originals;
              _latestUpdated = {};
              _startM = m;
              _lastDx = 0;
              _lastDy = 0;
            },
            onPanUpdate: (details) {
              if (!widget.enabled || _mode == null) return;
              if (_mode == 'marquee') {
                setState(() {
                  _marqueeCurrent = toMetres(details.localPosition);
                });
                return;
              }
              final pointerM = toMetres(details.localPosition);
              final updated = _computePreview(pointerM, scale, offset);
              if (updated.isEmpty) return;
              _latestUpdated = updated;
              widget.onObjectsPreview(updated);
            },
            onPanEnd: (_) {
              if (_mode == 'marquee') {
                final start = _marqueeStart;
                final end = _marqueeCurrent;
                final mode = _mode;
                final add = _marqueeAdd;
                _mode = null;
                _marqueeStart = null;
                _marqueeAdd = false;
                setState(() {});
                if (mode != 'marquee' || start == null) return;
                final sel = add ? {...widget.selectedIds} : <String>{};
                if ((end - start).distance < 0.2) {
                  if (!add) widget.onSelectionChanged({});
                  return;
                }
                final rect = Rect.fromPoints(start, end);
                for (final obj in widget.plan.objects) {
                  if (!_visible(obj)) continue;
                  final r = Rect.fromCenter(
                    center: Offset(obj.x, obj.y),
                    width: math.max(obj.width, 0.3),
                    height: math.max(obj.depth, 0.3),
                  );
                  if (rect.overlaps(r)) sel.add(obj.id);
                }
                widget.onSelectionChanged(sel);
                return;
              }
              _finishDrag();
            },
            onPanCancel: () {
              if (_mode == 'marquee') {
                _mode = null;
                _marqueeStart = null;
                setState(() {});
                return;
              }
              _finishDrag();
            },
            child: CustomPaint(
              painter: _DesignPainter(
                plan: widget.plan,
                selectedIds: widget.selectedIds,
                hiddenLayers: widget.hiddenLayers,
                showGrid: widget.showGrid,
                showLabels: widget.showLabels,
                showDimensions: widget.showDimensions,
                scale: scale,
                offset: offset,
                marqueeStart: _marqueeStart,
                marqueeCurrent: _marqueeCurrent,
                handleHit: _selectedSingle() != null
                    ? _selectedSingle()!.rotation
                    : 0,
              ),
              child: const SizedBox.expand(),
            ),
          ),
        );
      },
    );
  }
}

class _DesignPainter extends CustomPainter {
  final DesignPlanModel plan;
  final Set<String> selectedIds;
  final Set<String> hiddenLayers;
  final bool showGrid;
  final bool showLabels;
  final bool showDimensions;
  final double scale;
  final Offset offset;
  final Offset? marqueeStart;
  final Offset marqueeCurrent;
  final double handleHit;

  _DesignPainter({
    required this.plan,
    required this.selectedIds,
    required this.hiddenLayers,
    required this.showGrid,
    required this.showLabels,
    required this.showDimensions,
    required this.scale,
    required this.offset,
    required this.marqueeStart,
    required this.marqueeCurrent,
    required this.handleHit,
  });

  static const Map<String, Color> _layerFill = {
    'stage': Color(0xFF5B3FB5),
    'seating': Color(0xFF9A5B0D),
    'foh': Color(0xFF0E7490),
    'circulation': Color(0xFF1E3A5F),
    'decor': Color(0xFF9D174D),
    'catering': Color(0xFF8A6D0B),
    'equipment': Color(0xFF166534),
    'power': Color(0xFF991B1B),
    'rigging': Color(0xFF57534E),
    'annotation': Color(0xFF334155),
  };
  static const Map<String, Color> _layerStroke = {
    'stage': Color(0xFFB8A1FF),
    'seating': Color(0xFFFFC46B),
    'foh': Color(0xFF67E8F9),
    'circulation': Color(0xFF93C5FD),
    'decor': Color(0xFFF9A8D4),
    'catering': Color(0xFFFDE68A),
    'equipment': Color(0xFF86EFAC),
    'power': Color(0xFFFCA5A5),
    'rigging': Color(0xFFD6D3D1),
    'annotation': Color(0xFFCBD5E1),
  };

  Offset _p(double x, double y) =>
      Offset(offset.dx + x * scale, offset.dy + y * scale);
  Rect _r(double x, double y, double w, double d) => Rect.fromLTWH(
    offset.dx + x * scale,
    offset.dy + y * scale,
    w * scale,
    d * scale,
  );

  bool _visible(String layer) => !hiddenLayers.contains(layer);
  bool get _showAisles =>
      !hiddenLayers.contains('aisles') && !hiddenLayers.contains('circulation');

  Offset _handleScreen(DesignObjectModel obj, Offset localM) {
    final r = obj.rotation * math.pi / 180;
    final rx = localM.dx * math.cos(r) - localM.dy * math.sin(r);
    final ry = localM.dx * math.sin(r) + localM.dy * math.cos(r);
    return Offset(
      offset.dx + (obj.x + rx) * scale,
      offset.dy + (obj.y + ry) * scale,
    );
  }

  void _label(
    Canvas canvas,
    String text,
    Offset center, {
    double maxWidth = 120,
    TextStyle style = const TextStyle(
      color: Color(0xFFF9FAFB),
      fontSize: 10.5,
      fontWeight: FontWeight.w600,
    ),
    bool centerVertically = true,
  }) {
    final tp = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: TextDirection.ltr,
      maxLines: 2,
      ellipsis: '…',
      textAlign: TextAlign.center,
    )..layout(maxWidth: maxWidth);
    tp.paint(
      canvas,
      Offset(
        center.dx - tp.width / 2,
        center.dy - (centerVertically ? tp.height / 2 : 0),
      ),
    );
  }

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(
      Offset.zero & size,
      Paint()..color = const Color(0xFF0F1014),
    );
    final roomRect = _r(0, 0, plan.widthM, plan.lengthM);
    final notchW = plan.roomShape == 'l_shape' ? (plan.notchWidthM ?? 0) : 0.0;
    final notchD = plan.roomShape == 'l_shape' ? (plan.notchDepthM ?? 0) : 0.0;
    final hasNotch = notchW > 0 && notchD > 0 && notchW < plan.widthM && notchD < plan.lengthM;
    final roomPath = Path();
    if (hasNotch) {
      // L-shaped room: rectangular cut-out at the north-east corner.
      roomPath
        ..moveTo(_p(0, 0).dx, _p(0, 0).dy)
        ..lineTo(_p(plan.widthM - notchW, 0).dx, _p(plan.widthM - notchW, 0).dy)
        ..lineTo(_p(plan.widthM - notchW, notchD).dx, _p(plan.widthM - notchW, notchD).dy)
        ..lineTo(_p(plan.widthM, notchD).dx, _p(plan.widthM, notchD).dy)
        ..lineTo(_p(plan.widthM, plan.lengthM).dx, _p(plan.widthM, plan.lengthM).dy)
        ..lineTo(_p(0, plan.lengthM).dx, _p(0, plan.lengthM).dy)
        ..close();
    } else {
      roomPath.addRect(roomRect);
    }

    canvas.drawPath(roomPath, Paint()..color = const Color(0xFF17191F));

    if (showGrid) {
      final step = scale >= 26 ? 1.0 : 2.0;
      final gridPaint = Paint()
        ..color = const Color(0xFF252932)
        ..strokeWidth = 1;
      canvas.save();
      canvas.clipPath(roomPath);
      for (double x = step; x < plan.widthM; x += step) {
        canvas.drawLine(_p(x, 0), _p(x, plan.lengthM), gridPaint);
      }
      for (double y = step; y < plan.lengthM; y += step) {
        canvas.drawLine(_p(0, y), _p(plan.widthM, y), gridPaint);
      }
      canvas.restore();
    }

    if (hasNotch) {
      // Cut-out area marker inside the notch.
      final nr = _r(plan.widthM - notchW, 0, notchW, notchD);
      canvas.drawRect(
        nr,
        Paint()
          ..color = const Color(0xFF0F1014).withValues(alpha: 0.75)
          ..style = PaintingStyle.fill,
      );
      _drawDashedRect(
        canvas,
        nr,
        Paint()
          ..color = const Color(0xFF6B7280)
          ..strokeWidth = 1,
      );
      _label(
        canvas,
        'NOTCH (cut-out)\n${notchW.toStringAsFixed(1)}m × ${notchD.toStringAsFixed(1)}m',
        nr.center,
        maxWidth: 110,
        style: const TextStyle(
          color: Color(0xFF9CA3AF),
          fontSize: 9.5,
          fontWeight: FontWeight.w600,
        ),
      );
    }

    canvas.drawPath(
      roomPath,
      Paint()
        ..color = const Color(0xFFE5E7EB)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5,
    );

    // Aisles
    if (_showAisles) {
      for (final aisle in plan.aisles) {
        final rect = _r(aisle.x, aisle.y, aisle.width, aisle.depth);
        if (rect.width <= 0 || rect.height <= 0) continue;
        canvas.drawRect(
          rect,
          Paint()..color = const Color(0xFF1E3A5F).withValues(alpha: 0.55),
        );
        _drawDashedRect(
          canvas,
          rect,
          Paint()
            ..color = const Color(0xFF60A5FA).withValues(alpha: 0.75)
            ..style = PaintingStyle.stroke
            ..strokeWidth = 1.2,
        );
        if (showLabels &&
            aisle.type != 'perimeter_aisle' &&
            rect.width > 48 &&
            rect.height > 26 &&
            aisle.type != 'cross_aisle') {
          _label(
            canvas,
            aisle.label,
            rect.center,
            maxWidth: rect.width - 8,
            style: TextStyle(
              color: const Color(0xFFBFDBFE).withValues(alpha: 0.9),
              fontSize: 9,
              fontWeight: FontWeight.w500,
            ),
          );
        }
      }
    }

    // Exit clearance zones + doors (always visible for safety)
    for (final exit in plan.exits) {
      final cz = _r(
        exit.clearance.x,
        exit.clearance.y,
        exit.clearance.width,
        exit.clearance.depth,
      );
      canvas.drawRect(
        cz,
        Paint()..color = const Color(0xFFEF4444).withValues(alpha: 0.14),
      );
      _drawDashedRect(
        canvas,
        cz,
        Paint()
          ..color = const Color(0xFFF87171).withValues(alpha: 0.8)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.2,
      );

      Offset a;
      Offset b;
      Offset textAt;
      if (exit.wall == 'north' || exit.wall == 'south') {
        final y = exit.wall == 'north' ? 0.0 : plan.lengthM;
        final half = math.min(exit.widthM, plan.widthM) / 2;
        final start = (exit.positionM - half).clamp(0.0, plan.widthM);
        final end = (exit.positionM + half).clamp(0.0, plan.widthM);
        a = _p(start, y);
        b = _p(end, y);
        textAt = Offset(
          (a.dx + b.dx) / 2,
          a.dy + (exit.wall == 'north' ? -10 : 12),
        );
      } else {
        final x = exit.wall == 'west' ? 0.0 : plan.widthM;
        final half = math.min(exit.widthM, plan.lengthM) / 2;
        final start = (exit.positionM - half).clamp(0.0, plan.lengthM);
        final end = (exit.positionM + half).clamp(0.0, plan.lengthM);
        a = _p(x, start);
        b = _p(x, end);
        textAt = Offset(
          a.dx + (exit.wall == 'west' ? -8 : 8),
          (a.dy + b.dy) / 2,
        );
      }
      canvas.drawLine(
        a,
        b,
        Paint()
          ..color = const Color(0xFF22C55E)
          ..strokeWidth = 6
          ..strokeCap = StrokeCap.butt,
      );
      if (showLabels) {
        final tp = TextPainter(
          text: TextSpan(
            text:
                '${exit.label} · ${exit.widthM.toStringAsFixed(1)}m${exit.source == 'assumed' ? ' (assumed)' : ''}',
            style: const TextStyle(
              color: Color(0xFF86EFAC),
              fontSize: 9.5,
              fontWeight: FontWeight.w600,
            ),
          ),
          textDirection: TextDirection.ltr,
          maxLines: 1,
          ellipsis: '…',
        )..layout(maxWidth: 170);
        tp.paint(
          canvas,
          Offset(textAt.dx - tp.width / 2, textAt.dy - tp.height / 2),
        );
      }
    }

    // Objects
    for (final obj in plan.objects) {
      if (!_visible(obj.layer)) continue;
      final fill = _layerFill[obj.layer] ?? _layerFill['equipment']!;
      final stroke = _layerStroke[obj.layer] ?? _layerStroke['equipment']!;
      final selected = selectedIds.contains(obj.id);
      final rect = _r(
        obj.x - obj.width / 2,
        obj.y - obj.depth / 2,
        obj.width,
        obj.depth,
      );

      canvas.save();
      if (obj.rotation != 0) {
        canvas.translate(rect.center.dx, rect.center.dy);
        canvas.rotate(obj.rotation * math.pi / 180);
        canvas.translate(-rect.center.dx, -rect.center.dy);
      }

      if (obj.shape == 'circle') {
        canvas.drawOval(rect, Paint()..color = fill);
        canvas.drawOval(
          rect,
          Paint()
            ..color = selected ? AppColors.primary : stroke
            ..style = PaintingStyle.stroke
            ..strokeWidth = selected ? 3 : 1.6,
        );
        if (showLabels && rect.width >= 28) {
          final m = RegExp(r'^table-(\d+)$').firstMatch(obj.id);
          final seats = obj.seats;
          final label = m != null
              ? 'T${int.parse(m.group(1)!)}${seats != null ? ' · $seats' : ''}'
              : obj.label;
          _label(canvas, label, rect.center, maxWidth: rect.width + 12);
        }
      } else {
        final rr = RRect.fromRectAndRadius(rect, const Radius.circular(4));
        canvas.drawRRect(rr, Paint()..color = fill);
        canvas.drawRRect(
          rr,
          Paint()
            ..color = selected ? AppColors.primary : stroke
            ..style = PaintingStyle.stroke
            ..strokeWidth = selected ? 3 : 1.6,
        );
        if (showLabels) {
          if (obj.type == 'stage') {
            _label(
              canvas,
              rect.width > 110 ? 'MAIN STAGE' : 'STAGE',
              rect.center.translate(0, rect.height > 36 ? -5 : 0),
              maxWidth: rect.width - 8,
              style: const TextStyle(
                color: Color(0xFFF9FAFB),
                fontSize: 12,
                fontWeight: FontWeight.w700,
                letterSpacing: 1.1,
              ),
            );
            if (rect.height > 36) {
              _label(
                canvas,
                '${obj.width.toStringAsFixed(1)} × ${obj.depth.toStringAsFixed(1)}m · 0.6m deck',
                rect.center.translate(0, 10),
                maxWidth: rect.width - 8,
                style: const TextStyle(color: Color(0xFFDDD6FE), fontSize: 9.2),
              );
            }
          } else if (obj.type == 'chair_row') {
            if (rect.width > 46 && rect.height > 14) {
              final row = obj.metadata['rowLabel'];
              final seats = obj.seats;
              final side = obj.label.contains(' L ')
                  ? 'L'
                  : obj.label.contains(' R ')
                  ? 'R'
                  : '';
              final label = row != null
                  ? 'Row $row$side${seats != null ? ' · $seats' : ''}'
                  : obj.label;
              _label(
                canvas,
                label,
                rect.center,
                maxWidth: rect.width - 4,
                style: const TextStyle(
                  color: Color(0xFFFFEDD5),
                  fontSize: 9.2,
                  fontWeight: FontWeight.w600,
                ),
              );
            }
          } else if (rect.width > 44 && rect.height > 20) {
            _label(canvas, obj.label, rect.center, maxWidth: rect.width - 6);
          }
        }
      }
      canvas.restore();

      if (obj.locked) {
        final badge = Rect.fromLTWH(rect.right - 15, rect.top + 3, 13, 12);
        canvas.drawRRect(
          RRect.fromRectAndRadius(badge, const Radius.circular(3)),
          Paint()..color = const Color(0xFF111827).withValues(alpha: 0.85),
        );
        _label(
          canvas,
          'L',
          badge.center,
          maxWidth: 14,
          style: const TextStyle(
            color: Color(0xFFFDE68A),
            fontSize: 8,
            fontWeight: FontWeight.w800,
          ),
        );
      }
    }

    // Selection handles / bounding boxes
    final selectedObjects = plan.objects
        .where((o) => selectedIds.contains(o.id) && _visible(o.layer))
        .toList();
    if (selectedObjects.length == 1) {
      final obj = selectedObjects.first;
      if (!obj.locked) {
        final rotatePoint = _handleScreen(
          obj,
          Offset(0, -obj.depth / 2 - 26 / scale),
        );
        final topCenter = _handleScreen(obj, Offset(0, -obj.depth / 2));
        canvas.drawLine(
          topCenter,
          rotatePoint,
          Paint()
            ..color = AppColors.primary
            ..strokeWidth = 1.4,
        );
        canvas.drawCircle(rotatePoint, 6, Paint()..color = AppColors.primary);
        _label(
          canvas,
          '↻',
          rotatePoint,
          maxWidth: 16,
          style: const TextStyle(
            color: Colors.black,
            fontSize: 10,
            fontWeight: FontWeight.w800,
          ),
        );
        for (final local in [
          Offset(-obj.width / 2, -obj.depth / 2),
          Offset(obj.width / 2, -obj.depth / 2),
          Offset(obj.width / 2, obj.depth / 2),
          Offset(-obj.width / 2, obj.depth / 2),
        ]) {
          final p = _handleScreen(obj, local);
          canvas.drawRect(
            Rect.fromCenter(center: p, width: 9, height: 9),
            Paint()..color = AppColors.primary,
          );
          canvas.drawRect(
            Rect.fromCenter(center: p, width: 9, height: 9),
            Paint()
              ..color = const Color(0xFF111827)
              ..style = PaintingStyle.stroke
              ..strokeWidth = 1,
          );
        }
      }
    } else if (selectedObjects.length > 1) {
      for (final obj in selectedObjects) {
        final rect = _r(
          obj.x - obj.width / 2,
          obj.y - obj.depth / 2,
          obj.width,
          obj.depth,
        );
        canvas.drawRect(
          rect.inflate(2),
          Paint()
            ..color = AppColors.primary.withValues(alpha: 0.85)
            ..style = PaintingStyle.stroke
            ..strokeWidth = 1.6,
        );
      }
      double minX = double.infinity, minY = double.infinity;
      double maxX = -double.infinity, maxY = -double.infinity;
      for (final obj in selectedObjects) {
        final x0 = obj.x - obj.width / 2;
        final y0 = obj.y - obj.depth / 2;
        final x1 = obj.x + obj.width / 2;
        final y1 = obj.y + obj.depth / 2;
        minX = math.min(minX, x0);
        minY = math.min(minY, y0);
        maxX = math.max(maxX, x1);
        maxY = math.max(maxY, y1);
      }
      final bbox = _r(minX, minY, maxX - minX, maxY - minY);
      _drawDashedRect(
        canvas,
        bbox,
        Paint()
          ..color = AppColors.primary.withValues(alpha: 0.9)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.5,
      );
    }

    // Marquee
    final ms = marqueeStart;
    if (ms != null) {
      final rect = Rect.fromPoints(
        _p(ms.dx, ms.dy),
        _p(marqueeCurrent.dx, marqueeCurrent.dy),
      );
      canvas.drawRect(
        rect,
        Paint()..color = AppColors.primary.withValues(alpha: 0.12),
      );
      _drawDashedRect(
        canvas,
        rect,
        Paint()
          ..color = AppColors.primary
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.5,
      );
    }

    // Dimensions
    if (showDimensions) {
      final dimPaint = Paint()
        ..color = const Color(0xFF9CA3AF)
        ..strokeWidth = 1;
      final bottomY = roomRect.bottom + 18;
      canvas.drawLine(
        Offset(roomRect.left, bottomY),
        Offset(roomRect.right, bottomY),
        dimPaint,
      );
      canvas.drawLine(
        Offset(roomRect.left, bottomY - 4),
        Offset(roomRect.left, bottomY + 4),
        dimPaint,
      );
      canvas.drawLine(
        Offset(roomRect.right, bottomY - 4),
        Offset(roomRect.right, bottomY + 4),
        dimPaint,
      );
      _label(
        canvas,
        '${plan.widthM.toStringAsFixed(1)} m',
        Offset((roomRect.left + roomRect.right) / 2, bottomY + 11),
        style: const TextStyle(color: Color(0xFFD1D5DB), fontSize: 10),
      );

      final leftX = roomRect.left - 18;
      canvas.drawLine(
        Offset(leftX, roomRect.top),
        Offset(leftX, roomRect.bottom),
        dimPaint,
      );
      canvas.drawLine(
        Offset(leftX - 4, roomRect.top),
        Offset(leftX + 4, roomRect.top),
        dimPaint,
      );
      canvas.drawLine(
        Offset(leftX - 4, roomRect.bottom),
        Offset(leftX + 4, roomRect.bottom),
        dimPaint,
      );
      canvas.save();
      canvas.translate(leftX - 9, (roomRect.top + roomRect.bottom) / 2);
      canvas.rotate(-math.pi / 2);
      _label(
        canvas,
        '${plan.lengthM.toStringAsFixed(1)} m',
        Offset.zero,
        style: const TextStyle(color: Color(0xFFD1D5DB), fontSize: 10),
      );
      canvas.restore();
    }

    // Corner badge
    final badgeText = plan.validation.passed
        ? 'PRELIMINARY · CHECKS PASSED'
        : 'PRELIMINARY · ${plan.validation.errorCount} ERROR${plan.validation.errorCount == 1 ? '' : 'S'}${plan.validation.warningCount > 0 ? ' · ${plan.validation.warningCount} WARNING${plan.validation.warningCount == 1 ? '' : 'S'}' : ''}';
    final badgeTp = TextPainter(
      text: TextSpan(
        text: badgeText,
        style: TextStyle(
          color: plan.validation.passed
              ? const Color(0xFF86EFAC)
              : const Color(0xFFFCA5A5),
          fontSize: 10,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.5,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    final badgeRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(12, 10, badgeTp.width + 16, badgeTp.height + 10),
      const Radius.circular(6),
    );
    canvas.drawRRect(
      badgeRect,
      Paint()..color = const Color(0xFF0F1014).withValues(alpha: 0.88),
    );
    canvas.drawRRect(
      badgeRect,
      Paint()
        ..color = plan.validation.passed
            ? const Color(0xFF22C55E).withValues(alpha: 0.5)
            : const Color(0xFFEF4444).withValues(alpha: 0.55)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1,
    );
    badgeTp.paint(canvas, const Offset(20, 15));
  }

  void _drawDashedRect(Canvas canvas, Rect rect, Paint paint) {
    const dash = 5.0;
    const gap = 3.0;
    void line(Offset a, Offset b) {
      final total = (b - a).distance;
      if (total <= 0) return;
      final dir = (b - a) / total;
      double t = 0;
      while (t < total) {
        final end = math.min(t + dash, total);
        canvas.drawLine(a + dir * t, a + dir * end, paint);
        t += dash + gap;
      }
    }

    line(rect.topLeft, rect.topRight);
    line(rect.topRight, rect.bottomRight);
    line(rect.bottomRight, rect.bottomLeft);
    line(rect.bottomLeft, rect.topLeft);
  }

  @override
  bool shouldRepaint(covariant _DesignPainter oldDelegate) {
    return oldDelegate.plan != plan ||
        oldDelegate.selectedIds != selectedIds ||
        oldDelegate.hiddenLayers != hiddenLayers ||
        oldDelegate.showGrid != showGrid ||
        oldDelegate.showLabels != showLabels ||
        oldDelegate.showDimensions != showDimensions ||
        oldDelegate.scale != scale ||
        oldDelegate.offset != offset ||
        oldDelegate.marqueeStart != marqueeStart ||
        oldDelegate.marqueeCurrent != marqueeCurrent;
  }
}
