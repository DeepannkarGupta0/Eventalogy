import 'dart:math' as math;

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../models/design_plan_model.dart';

/// Interactive 3D preview of the saved plan geometry.
/// Drag to orbit, scroll/pinch to zoom, switch preset camera angles.
class Design3DViewer extends StatefulWidget {
  final DesignPlanModel plan;

  const Design3DViewer({super.key, required this.plan});

  @override
  State<Design3DViewer> createState() => _Design3DViewerState();
}

class _Design3DViewerState extends State<Design3DViewer> {
  double _yaw = -0.65;
  double _pitch = -0.45;
  double _zoom = 1.0;
  double _scaleStart = 1.0;

  void _setPreset(String id) {
    setState(() {
      switch (id) {
        case 'overview':
          _yaw = -0.65;
          _pitch = -0.5;
          _zoom = 1.0;
        case 'front':
          _yaw = 0;
          _pitch = -0.15;
          _zoom = 1.05;
        case 'audience':
          _yaw = 0.55;
          _pitch = -0.35;
          _zoom = 1.05;
        case 'top':
          _yaw = 0;
          _pitch = -1.35;
          _zoom = 0.95;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Listener(
      onPointerSignal: (event) {
        if (event is PointerScrollEvent) {
          setState(() {
            _zoom = (_zoom * (event.scrollDelta.dy > 0 ? 0.9 : 1.1)).clamp(
              0.35,
              4.0,
            );
          });
        }
      },
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onScaleStart: (_) => _scaleStart = _zoom,
        onScaleUpdate: (details) {
          setState(() {
            _yaw += details.focalPointDelta.dx * 0.01;
            _pitch = (_pitch + details.focalPointDelta.dy * 0.01).clamp(
              -1.45,
              0.05,
            );
            if (details.scale != 1.0) {
              _zoom = (_scaleStart * details.scale).clamp(0.35, 4.0);
            }
          });
        },
        child: Stack(
          children: [
            Positioned.fill(
              child: CustomPaint(
                painter: _Viewer3dPainter(
                  plan: widget.plan,
                  yaw: _yaw,
                  pitch: _pitch,
                  zoom: _zoom,
                ),
              ),
            ),
            Positioned(
              left: 10,
              top: 10,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                decoration: BoxDecoration(
                  color: const Color(0xFF0F1014).withValues(alpha: 0.82),
                  borderRadius: BorderRadius.circular(7),
                  border: Border.all(color: AppColors.glassBorder),
                ),
                child: const Text(
                  '3D PREVIEW · drag to orbit · scroll/pinch to zoom',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
            Positioned(
              right: 8,
              top: 8,
              child: Wrap(
                spacing: 6,
                children: [
                  _presetButton('Overview', 'overview'),
                  _presetButton('Stage', 'front'),
                  _presetButton('Audience', 'audience'),
                  _presetButton('Top', 'top'),
                ],
              ),
            ),
            Positioned(
              right: 10,
              bottom: 10,
              child: Row(
                children: [
                  _zoomButton(Icons.remove_rounded, () {
                    setState(() => _zoom = (_zoom * 0.85).clamp(0.35, 4.0));
                  }),
                  const SizedBox(width: 6),
                  _zoomButton(Icons.add_rounded, () {
                    setState(() => _zoom = (_zoom * 1.15).clamp(0.35, 4.0));
                  }),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _presetButton(String label, String id) {
    return InkWell(
      onTap: () => _setPreset(id),
      borderRadius: BorderRadius.circular(7),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
        decoration: BoxDecoration(
          color: const Color(0xFF0F1014).withValues(alpha: 0.85),
          borderRadius: BorderRadius.circular(7),
          border: Border.all(color: AppColors.glassBorder),
        ),
        child: Text(
          label,
          style: const TextStyle(
            color: AppColors.textPrimary,
            fontSize: 10.5,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }

  Widget _zoomButton(IconData icon, VoidCallback onTap) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(7),
      child: Container(
        width: 30,
        height: 30,
        decoration: BoxDecoration(
          color: const Color(0xFF0F1014).withValues(alpha: 0.85),
          borderRadius: BorderRadius.circular(7),
          border: Border.all(color: AppColors.glassBorder),
        ),
        child: Icon(icon, size: 17, color: AppColors.textPrimary),
      ),
    );
  }
}

class _Viewer3dPainter extends CustomPainter {
  final DesignPlanModel plan;
  final double yaw;
  final double pitch;
  final double zoom;

  _Viewer3dPainter({
    required this.plan,
    required this.yaw,
    required this.pitch,
    required this.zoom,
  });

  static const Map<String, Color> _layerColors = {
    'stage': Color(0xFF7E57C2),
    'seating': Color(0xFFFB8C00),
    'foh': Color(0xFF26C6DA),
    'circulation': Color(0xFF90CAF9),
    'decor': Color(0xFFEC407A),
    'catering': Color(0xFFFDD835),
    'equipment': Color(0xFF66BB6A),
    'power': Color(0xFFEF5350),
    'rigging': Color(0xFF8D6E63),
    'annotation': Color(0xFFB0BEC5),
  };

  Color _shade(Color c, double f) {
    return Color.fromARGB(
      255,
      (c.r * 255 * f).round().clamp(0, 255),
      (c.g * 255 * f).round().clamp(0, 255),
      (c.b * 255 * f).round().clamp(0, 255),
    );
  }

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(
      Offset.zero & size,
      Paint()..color = const Color(0xFF0F1014),
    );
    final cx = plan.widthM / 2;
    final cz = plan.lengthM / 2;
    final maxDim = math.max(
      math.max(plan.widthM, plan.lengthM),
      math.max(plan.ceilingHeightM ?? 4.5, 3.5) * 2,
    );
    final baseScale = math.min(size.width, size.height) / math.max(maxDim, 1);
    final scale = baseScale * zoom * 1.35;
    final center = Offset(size.width / 2, size.height / 2 + size.height * 0.08);

    Offset project(double x, double yUp, double z) {
      final dx = x - cx;
      final dz = z - cz;
      final cy = math.cos(yaw);
      final sy = math.sin(yaw);
      final x1 = dx * cy - dz * sy;
      final z1 = dx * sy + dz * cy;
      final cp = math.cos(pitch);
      final sp = math.sin(pitch);
      final y2 = yUp * cp - z1 * sp;
      final sx = center.dx + x1 * scale;
      final sy2 = center.dy - y2 * scale;
      return Offset(sx, sy2);
    }

    // Floor plane + grid
    final floorPath = Path()
      ..moveTo(project(0, 0, 0).dx, project(0, 0, 0).dy)
      ..lineTo(project(plan.widthM, 0, 0).dx, project(plan.widthM, 0, 0).dy)
      ..lineTo(
        project(plan.widthM, 0, plan.lengthM).dx,
        project(plan.widthM, 0, plan.lengthM).dy,
      )
      ..lineTo(project(0, 0, plan.lengthM).dx, project(0, 0, plan.lengthM).dy)
      ..close();
    canvas.drawPath(floorPath, Paint()..color = const Color(0xFF1B2029));
    final gridPaint = Paint()
      ..color = const Color(0xFF2B3340)
      ..strokeWidth = 1;
    final step = math.max(
      1.0,
      (math.max(plan.widthM, plan.lengthM) / 12).roundToDouble(),
    );
    for (double x = 0; x <= plan.widthM + 0.001; x += step) {
      canvas.drawLine(project(x, 0, 0), project(x, 0, plan.lengthM), gridPaint);
    }
    for (double z = 0; z <= plan.lengthM + 0.001; z += step) {
      canvas.drawLine(project(0, 0, z), project(plan.widthM, 0, z), gridPaint);
    }
    canvas.drawPath(
      floorPath,
      Paint()
        ..color = const Color(0xFF6B7280)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5,
    );

    // Build faces from all boxes
    final faces = <_Face>[];
    for (final obj in plan.objects) {
      final color = _layerColors[obj.layer] ?? _layerColors['equipment']!;
      final x0 = obj.x - obj.width / 2;
      final x1 = obj.x + obj.width / 2;
      final z0 = obj.y - obj.depth / 2;
      final z1 = obj.y + obj.depth / 2;
      final y0 = 0.0;
      final y1 =
          obj.heightM ??
          (obj.layer == 'stage'
              ? 0.6
              : obj.layer == 'seating'
              ? 0.85
              : 1.0);
      final corners = <List<double>>[];
      // Each face is 4 points in 3D (x, height, z)
      // top
      corners.add([x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1]);
      // front (z1)
      corners.add([x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1]);
      // back (z0)
      corners.add([x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0]);
      // right (x1)
      corners.add([x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1]);
      // left (x0)
      corners.add([x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0]);
      // bottom (skip for performance/obscured)
      const shades = [1.05, 0.86, 0.7, 0.62, 0.74];
      for (var i = 0; i < corners.length; i++) {
        final c = corners[i];
        final pts = <Offset>[];
        var depthSum = 0.0;
        for (var p = 0; p < 4; p++) {
          final px = c[p * 3];
          final py = c[p * 3 + 1];
          final pz = c[p * 3 + 2];
          // compute camera depth same as project's z2
          final dx = px - cx;
          final dz = pz - cz;
          final cy = math.cos(yaw);
          final sy = math.sin(yaw);
          final z1r = dx * sy + dz * cy;
          final cp = math.cos(pitch);
          final sp = math.sin(pitch);
          final depth = py * sp + z1r * cp;
          depthSum += depth;
          pts.add(project(px, py, pz));
        }
        faces.add(
          _Face(
            points: pts,
            depth: depthSum / 4,
            color: _shade(color, shades[i]),
            stroke: _shade(color, 0.45),
          ),
        );
      }
    }

    faces.sort((a, b) => b.depth.compareTo(a.depth));
    for (final face in faces) {
      final path = Path()
        ..moveTo(face.points[0].dx, face.points[0].dy)
        ..lineTo(face.points[1].dx, face.points[1].dy)
        ..lineTo(face.points[2].dx, face.points[2].dy)
        ..lineTo(face.points[3].dx, face.points[3].dy)
        ..close();
      canvas.drawPath(path, Paint()..color = face.color);
      canvas.drawPath(
        path,
        Paint()
          ..color = face.stroke.withValues(alpha: 0.75)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 0.8,
      );
    }

    // Title / legend
    final tp = TextPainter(
      text: TextSpan(
        text:
            '${plan.eventTitle?.isNotEmpty == true ? plan.eventTitle! : '${plan.eventTypeLabel} plan'} · ${plan.objects.length} objects${plan.openSky ? ' · open ground (no ceiling limit)' : ' · ceiling ${plan.ceilingHeightM?.toStringAsFixed(1) ?? '-'}m'}',
        style: const TextStyle(
          color: Color(0xFFD1D5DB),
          fontSize: 10.5,
          fontWeight: FontWeight.w600,
        ),
      ),
      textDirection: TextDirection.ltr,
      maxLines: 1,
      ellipsis: '…',
    )..layout(maxWidth: size.width - 20);
    tp.paint(canvas, Offset(10, size.height - 22));
  }

  @override
  bool shouldRepaint(covariant _Viewer3dPainter oldDelegate) {
    return oldDelegate.plan != plan ||
        oldDelegate.yaw != yaw ||
        oldDelegate.pitch != pitch ||
        oldDelegate.zoom != zoom;
  }
}

class _Face {
  final List<Offset> points;
  final double depth;
  final Color color;
  final Color stroke;

  const _Face({
    required this.points,
    required this.depth,
    required this.color,
    required this.stroke,
  });
}
