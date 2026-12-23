import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../models/design_plan_model.dart';

/// Interactive 2D floorplan canvas.
///
/// Dragging only updates a preview; the parent saves a revision on drag end
/// through the deterministic server validator.
class DesignCanvas extends StatefulWidget {
  final DesignPlanModel plan;
  final String? selectedObjectId;
  final ValueChanged<String?> onSelect;
  final void Function(String objectId, double x, double y) onDragPreview;
  final void Function(String objectId, double x, double y) onDragEnd;
  final bool enabled;

  const DesignCanvas({
    super.key,
    required this.plan,
    required this.selectedObjectId,
    required this.onSelect,
    required this.onDragPreview,
    required this.onDragEnd,
    this.enabled = true,
  });

  @override
  State<DesignCanvas> createState() => _DesignCanvasState();
}

class _DesignCanvasState extends State<DesignCanvas> {
  String? _draggingId;
  double _grabOffsetX = 0;
  double _grabOffsetY = 0;
  double _lastX = 0;
  double _lastY = 0;

  static const double _gridSnapM = 0.25;

  double _snap(double value) => (value / _gridSnapM).round() * _gridSnapM;

  DesignObjectModel? _hitTest(double metreX, double metreY) {
    for (final obj in widget.plan.objects.reversed) {
      if (obj.shape == 'circle') {
        final r = math.max(obj.width, obj.depth) / 2;
        final dx = metreX - obj.x;
        final dy = metreY - obj.y;
        if (dx * dx + dy * dy <= (r + 0.15) * (r + 0.15)) return obj;
      } else {
        if (metreX >= obj.x - obj.width / 2 - 0.12 &&
            metreX <= obj.x + obj.width / 2 + 0.12 &&
            metreY >= obj.y - obj.depth / 2 - 0.12 &&
            metreY <= obj.y + obj.depth / 2 + 0.12) {
          return obj;
        }
      }
    }
    return null;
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
        final padB = 42.0;
        final availW = math.max(10.0, constraints.maxWidth - padL - padR);
        final availH = math.max(10.0, constraints.maxHeight - padT - padB);
        final scale = math.min(
          availW / math.max(widget.plan.widthM, 0.1),
          availH / math.max(widget.plan.lengthM, 0.1),
        );
        final offsetX = padL + (availW - widget.plan.widthM * scale) / 2;
        final offsetY = padT + (availH - widget.plan.lengthM * scale) / 2;

        Offset toMetres(Offset local) =>
            Offset((local.dx - offsetX) / scale, (local.dy - offsetY) / scale);

        return ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapUp: (details) {
              final m = toMetres(details.localPosition);
              final hit = _hitTest(m.dx, m.dy);
              widget.onSelect(hit?.id);
            },
            onPanStart: (details) {
              if (!widget.enabled) return;
              final m = toMetres(details.localPosition);
              final hit = _hitTest(m.dx, m.dy);
              widget.onSelect(hit?.id);
              if (hit == null || hit.locked) {
                _draggingId = null;
                return;
              }
              _draggingId = hit.id;
              _grabOffsetX = hit.x - m.dx;
              _grabOffsetY = hit.y - m.dy;
              _lastX = hit.x;
              _lastY = hit.y;
            },
            onPanUpdate: (details) {
              if (!widget.enabled || _draggingId == null) return;
              final m = toMetres(details.localPosition);
              final nx = _snap(m.dx + _grabOffsetX);
              final ny = _snap(m.dy + _grabOffsetY);
              if (nx == _lastX && ny == _lastY) return;
              _lastX = nx;
              _lastY = ny;
              widget.onDragPreview(_draggingId!, nx, ny);
            },
            onPanEnd: (_) {
              final id = _draggingId;
              if (id == null) return;
              _draggingId = null;
              widget.onDragEnd(id, _lastX, _lastY);
            },
            onPanCancel: () {
              final id = _draggingId;
              _draggingId = null;
              if (id != null) {
                widget.onDragEnd(id, _lastX, _lastY);
              }
            },
            child: CustomPaint(
              painter: _DesignPainter(
                plan: widget.plan,
                selectedId: widget.selectedObjectId,
                scale: scale,
                offset: Offset(offsetX, offsetY),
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
  final String? selectedId;
  final double scale;
  final Offset offset;

  _DesignPainter({
    required this.plan,
    required this.selectedId,
    required this.scale,
    required this.offset,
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

    // Floor
    canvas.drawRect(roomRect, Paint()..color = const Color(0xFF17191F));

    // Grid (1m when zoomed enough, else 2m)
    final step = scale >= 26 ? 1.0 : 2.0;
    final gridPaint = Paint()
      ..color = const Color(0xFF252932)
      ..strokeWidth = 1;
    for (double x = step; x < plan.widthM; x += step) {
      canvas.drawLine(_p(x, 0), _p(x, plan.lengthM), gridPaint);
    }
    for (double y = step; y < plan.lengthM; y += step) {
      canvas.drawLine(_p(0, y), _p(plan.widthM, y), gridPaint);
    }

    // Room border
    canvas.drawRect(
      roomRect,
      Paint()
        ..color = const Color(0xFFE5E7EB)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5,
    );

    // Aisles
    for (final aisle in plan.aisles) {
      final rect = _r(aisle.x, aisle.y, aisle.width, aisle.depth);
      if (rect.width <= 0 || rect.height <= 0) continue;
      canvas.drawRect(
        rect,
        Paint()..color = const Color(0xFF1E3A5F).withValues(alpha: 0.55),
      );
      final dash = Paint()
        ..color = const Color(0xFF60A5FA).withValues(alpha: 0.75)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2;
      _drawDashedRect(canvas, rect, dash);
      if (aisle.type != 'perimeter_aisle' &&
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

    // Exit clearance zones and door markers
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

    // Objects
    for (final obj in plan.objects) {
      final fill = _layerFill[obj.layer] ?? _layerFill['equipment']!;
      final stroke = _layerStroke[obj.layer] ?? _layerStroke['equipment']!;
      final selected = obj.id == selectedId;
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
        if (rect.width >= 28) {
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
      canvas.restore();

      if (selected) {
        _drawSelectionHandles(canvas, rect);
      }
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

    // Dimensions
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
    badgeTp.paint(canvas, Offset(20, 15));
  }

  void _drawSelectionHandles(Canvas canvas, Rect rect) {
    final p = Paint()..color = AppColors.primary;
    for (final corner in [
      rect.topLeft,
      rect.topRight,
      rect.bottomLeft,
      rect.bottomRight,
    ]) {
      canvas.drawRect(Rect.fromCenter(center: corner, width: 7, height: 7), p);
    }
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
        oldDelegate.selectedId != selectedId ||
        oldDelegate.scale != scale ||
        oldDelegate.offset != offset;
  }
}
