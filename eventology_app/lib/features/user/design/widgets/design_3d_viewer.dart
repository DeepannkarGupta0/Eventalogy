import 'dart:math' as math;

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../models/design_plan_model.dart';

/// Interactive 3D preview of the saved plan geometry.
/// Drag to orbit, scroll/pinch to zoom, switch preset camera angles, or enter
/// first-person Walk mode to move around the event floor at eye height.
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

  bool _walkMode = false;
  double _walkX = 0;
  double _walkZ = 0;
  double _walkYaw = 0;

  void _setPreset(String id) {
    setState(() {
      _walkMode = false;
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

  void _toggleWalk() {
    setState(() {
      _walkMode = !_walkMode;
      if (_walkMode) {
        _walkX = widget.plan.widthM / 2;
        _walkZ = math.max(1.0, widget.plan.lengthM * 0.85);
        _walkYaw = 0;
        _zoom = 1.0;
      }
    });
  }

  void _moveWalk(double forward, double strafe) {
    const step = 0.6;
    final sinY = math.sin(_walkYaw);
    final cosY = math.cos(_walkYaw);
    final dx = sinY * forward + cosY * strafe;
    final dz = -cosY * forward + sinY * strafe;
    setState(() {
      _walkX = (_walkX + dx * step).clamp(
        0.35,
        math.max(0.35, widget.plan.widthM - 0.35),
      );
      _walkZ = (_walkZ + dz * step).clamp(
        0.35,
        math.max(0.35, widget.plan.lengthM - 0.35),
      );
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
            if (_walkMode) {
              _walkYaw -= details.focalPointDelta.dx * 0.007;
              _pitch = (_pitch + details.focalPointDelta.dy * 0.004).clamp(
                -0.8,
                0.4,
              );
            } else {
              _yaw += details.focalPointDelta.dx * 0.01;
              _pitch = (_pitch + details.focalPointDelta.dy * 0.01).clamp(
                -1.45,
                0.05,
              );
            }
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
                  walkMode: _walkMode,
                  walkX: _walkX,
                  walkZ: _walkZ,
                  walkYaw: _walkYaw,
                  walkPitch: _pitch,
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
                child: Text(
                  _walkMode
                      ? 'WALKTHROUGH · eye height 1.65 m · drag to look · use arrows'
                      : '3D PREVIEW · drag to orbit · scroll/pinch to zoom',
                  style: const TextStyle(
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
                  _presetButton(_walkMode ? 'Exit Walk' : 'Walk', 'walk'),
                ],
              ),
            ),
            if (!_walkMode)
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
            if (_walkMode)
              Positioned(
                left: 12,
                bottom: 12,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _walkButton(Icons.keyboard_arrow_up_rounded, 'forward', () {
                      _moveWalk(1, 0);
                    }),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _walkButton(
                          Icons.keyboard_arrow_left_rounded,
                          'left',
                          () => _moveWalk(0, -1),
                        ),
                        const SizedBox(width: 32),
                        _walkButton(
                          Icons.keyboard_arrow_right_rounded,
                          'right',
                          () => _moveWalk(0, 1),
                        ),
                      ],
                    ),
                    _walkButton(
                      Icons.keyboard_arrow_down_rounded,
                      'back',
                      () => _moveWalk(-1, 0),
                    ),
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
      onTap: id == 'walk' ? _toggleWalk : () => _setPreset(id),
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

  Widget _walkButton(IconData icon, String tooltip, VoidCallback onTap) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(8),
        child: Container(
          width: 38,
          height: 34,
          decoration: BoxDecoration(
            color: const Color(0xFF0F1014).withValues(alpha: 0.88),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Icon(icon, size: 21, color: AppColors.textPrimary),
        ),
      ),
    );
  }
}

class _Viewer3dPainter extends CustomPainter {
  final DesignPlanModel plan;
  final double yaw;
  final double pitch;
  final double zoom;
  final bool walkMode;
  final double walkX;
  final double walkZ;
  final double walkYaw;
  final double walkPitch;

  _Viewer3dPainter({
    required this.plan,
    required this.yaw,
    required this.pitch,
    required this.zoom,
    required this.walkMode,
    required this.walkX,
    required this.walkZ,
    required this.walkYaw,
    required this.walkPitch,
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

  bool _containsAny(String value, List<String> keys) {
    final v = value.toLowerCase();
    return keys.any(v.contains);
  }

  @override
  void paint(Canvas canvas, Size size) {
    // Studio backdrop with subtle floor glow.
    final bgPaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [Color(0xFF121722), Color(0xFF0F1014), Color(0xFF0B0D12)],
      ).createShader(Offset.zero & size);
    canvas.drawRect(Offset.zero & size, bgPaint);

    final cx = plan.widthM / 2;
    final cz = plan.lengthM / 2;
    final maxDim = math.max(
      math.max(plan.widthM, plan.lengthM),
      math.max(plan.ceilingHeightM ?? 4.5, 3.5) * 2,
    );
    final baseScale = math.min(size.width, size.height) / math.max(maxDim, 1);
    final scale = baseScale * zoom * 1.35;
    final center = Offset(size.width / 2, size.height / 2 + size.height * 0.08);
    final horizon = size.height * 0.47 + walkPitch * size.height * 0.25;
    final focal = math.min(size.width, size.height) * 0.95 * zoom;

    Offset projectOrbit(double x, double yUp, double z) {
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

    double walkDepth(double x, double z) {
      final dx = x - walkX;
      final dz = z - walkZ;
      return (dx * math.sin(walkYaw) - dz * math.cos(walkYaw));
    }

    Offset? projectWalk(double x, double yUp, double z) {
      final depth = walkDepth(x, z);
      if (depth <= 0.18) return null;
      final dx = x - walkX;
      final dz = z - walkZ;
      final right = dx * math.cos(walkYaw) + dz * math.sin(walkYaw);
      final dy = yUp - 1.65;
      return Offset(
        center.dx + (right / depth) * focal,
        horizon - (dy / depth) * focal,
      );
    }

    Offset? projectSafe(double x, double yUp, double z) {
      if (walkMode) return projectWalk(x, yUp, z);
      return projectOrbit(x, yUp, z);
    }

    Offset project(double x, double yUp, double z) {
      return walkMode
          ? (projectWalk(x, yUp, z) ?? Offset(center.dx, horizon))
          : projectOrbit(x, yUp, z);
    }

    // Floor plane.
    final floorPaint = Paint()..color = const Color(0xFF1B2029);
    if (!walkMode) {
      final floorPath = Path()
        ..moveTo(project(0, 0, 0).dx, project(0, 0, 0).dy)
        ..lineTo(project(plan.widthM, 0, 0).dx, project(plan.widthM, 0, 0).dy)
        ..lineTo(
          project(plan.widthM, 0, plan.lengthM).dx,
          project(plan.widthM, 0, plan.lengthM).dy,
        )
        ..lineTo(project(0, 0, plan.lengthM).dx, project(0, 0, plan.lengthM).dy)
        ..close();
      canvas.drawPath(floorPath, floorPaint);
      final gridPaint = Paint()
        ..color = const Color(0xFF2B3340)
        ..strokeWidth = 1;
      final step = math.max(
        1.0,
        (math.max(plan.widthM, plan.lengthM) / 12).roundToDouble(),
      );
      for (double x = 0; x <= plan.widthM + 0.001; x += step) {
        canvas.drawLine(
          project(x, 0, 0),
          project(x, 0, plan.lengthM),
          gridPaint,
        );
      }
      for (double z = 0; z <= plan.lengthM + 0.001; z += step) {
        canvas.drawLine(
          project(0, 0, z),
          project(plan.widthM, 0, z),
          gridPaint,
        );
      }
      canvas.drawPath(
        floorPath,
        Paint()
          ..color = const Color(0xFF6B7280)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.5,
      );
    } else {
      // Walk mode: draw visible floor grid cells in front of the camera.
      final gridPaint = Paint()
        ..color = const Color(0xFF2B3340)
        ..strokeWidth = 1;
      final step = 1.0;
      for (double x = 0; x <= plan.widthM + 0.001; x += step) {
        Offset? prev;
        for (double z = 0; z <= plan.lengthM + 0.001; z += step) {
          final p = projectWalk(x, 0, z);
          if (prev != null && p != null) canvas.drawLine(prev, p, gridPaint);
          prev = p;
        }
      }
      for (double z = 0; z <= plan.lengthM + 0.001; z += step) {
        Offset? prev;
        for (double x = 0; x <= plan.widthM + 0.001; x += step) {
          final p = projectWalk(x, 0, z);
          if (prev != null && p != null) canvas.drawLine(prev, p, gridPaint);
          prev = p;
        }
      }
    }

    final faces = <_Face>[];

    void addFace(
      List<List<double>> pts,
      Color color,
      double shade, {
      Color? strokeColor,
      bool doubleSided = false,
    }) {
      final out = <Offset>[];
      var depthSum = 0.0;
      for (final p in pts) {
        final px = p[0], py = p[1], pz = p[2];
        if (walkMode) {
          final d = walkDepth(px, pz);
          if (d <= 0.18) return;
          depthSum += d;
        } else {
          final dx = px - cx;
          final dz = pz - cz;
          final cy = math.cos(yaw);
          final sy = math.sin(yaw);
          final z1r = dx * sy + dz * cy;
          final cp = math.cos(pitch);
          final sp = math.sin(pitch);
          depthSum += py * sp + z1r * cp;
        }
        final off = projectSafe(px, py, pz);
        if (off == null) return;
        out.add(off);
      }
      faces.add(
        _Face(
          points: out,
          depth: depthSum / pts.length,
          color: _shade(color, shade),
          stroke: strokeColor ?? _shade(color, 0.45),
        ),
      );
    }

    void addBox(
      List<List<double>> corners,
      Color color, {
      Color? frontColor,
      Color? topColor,
    }) {
      // corners order: bottom-back-left, bottom-front-left, bottom-front-right,
      // bottom-back-right, top-back-left, top-front-left, top-front-right, top-back-right
      final b0 = corners[0], b1 = corners[1], b2 = corners[2], b3 = corners[3];
      final t0 = corners[4], t1 = corners[5], t2 = corners[6], t3 = corners[7];
      addFace([t0, t1, t2, t3], topColor ?? color, 1.1);
      addFace([b1, b2, t2, t1], frontColor ?? color, 0.9);
      addFace([b3, b0, t0, t3], color, 0.72);
      addFace([b2, b3, t3, t2], color, 0.62);
      addFace([b0, b1, t1, t0], color, 0.76);
    }

    List<List<double>> rotatedBox(
      DesignObjectModel obj,
      double x0,
      double x1,
      double z0,
      double z1,
      double y0,
      double y1,
    ) {
      final r = obj.rotation * math.pi / 180;
      final cosR = math.cos(r);
      final sinR = math.sin(r);
      List<List<double>> corners = [
        [x0, y0, z0],
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y0, z0],
        [x0, y1, z0],
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y1, z0],
      ];
      if (obj.rotation.abs() < 0.01) return corners;
      return corners.map((p) {
        final dx = p[0] - obj.x;
        final dz = p[2] - obj.y;
        final rx = obj.x + dx * cosR - dz * sinR;
        final rz = obj.y + dx * sinR + dz * cosR;
        return [rx, p[1], rz];
      }).toList();
    }

    void addCylinder(
      double x,
      double z,
      double rx,
      double rz,
      double y0,
      double y1,
      Color color, {
      int segments = 18,
      Color? topColor,
    }) {
      final top = <List<double>>[];
      final bottom = <List<double>>[];
      for (var i = 0; i < segments; i++) {
        final a = 2 * math.pi * i / segments;
        final px = x + math.cos(a) * rx;
        final pz = z + math.sin(a) * rz;
        top.add([px, y1, pz]);
        bottom.add([px, y0, pz]);
      }
      addFace(top, topColor ?? color, 1.15);
      for (var i = 0; i < segments; i++) {
        final j = (i + 1) % segments;
        final shade =
            0.62 + 0.25 * math.sin(2 * math.pi * (i + 0.5) / segments);
        addFace([bottom[i], bottom[j], top[j], top[i]], color, shade);
      }
    }

    // Soft floor shadows first.
    if (!walkMode) {
      for (final obj in plan.objects) {
        final p = project(obj.x, 0, obj.y);
        final rx = math.max(0.08, obj.width / 2 * scale * 0.95);
        canvas.drawOval(
          Rect.fromCenter(center: p, width: rx * 2, height: rx * 0.9),
          Paint()..color = const Color(0x33000000),
        );
      }
    }

    // Equipment-aware geometry.
    for (final obj in plan.objects) {
      final baseColor = _layerColors[obj.layer] ?? _layerColors['equipment']!;
      final typeText = '${obj.type} ${obj.label}'.toLowerCase();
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

      final isRoundTable =
          obj.shape == 'circle' ||
          _containsAny(typeText, [
            'round_table',
            'cocktail_table',
            'round table',
          ]);
      final isChair = _containsAny(typeText, ['chair', 'stool']);
      final isStage =
          obj.layer == 'stage' ||
          _containsAny(typeText, ['stage', 'riser', 'platform']);
      final isTruss =
          _containsAny(typeText, ['truss', 'rigging']) ||
          obj.layer == 'rigging';
      final isLedWall = _containsAny(typeText, [
        'led_wall',
        'video_wall',
        'led wall',
        'screen',
        'led_panel',
        'projector',
      ]);
      final isSpeaker = _containsAny(typeText, [
        'speaker',
        'subwoofer',
        'audio',
        'amplifier',
      ]);
      final isLight = _containsAny(typeText, [
        'moving_head',
        'lighting',
        'light ',
        'spot',
        'fixture',
        'par ',
      ]);
      final isFoh =
          obj.layer == 'foh' ||
          _containsAny(typeText, ['foh_desk', 'console', 'mixer']);

      if (isRoundTable) {
        // Round tabletop + pedestal.
        addCylinder(
          obj.x,
          obj.y,
          obj.width / 2,
          obj.depth / 2,
          math.max(0.68, y1 * 0.86),
          y1,
          const Color(0xFFE0A45C),
          topColor: const Color(0xFFF7D9B0),
        );
        addCylinder(
          obj.x,
          obj.y,
          obj.width * 0.12,
          obj.depth * 0.12,
          0,
          math.max(0.68, y1 * 0.86),
          const Color(0xFF6B7280),
          segments: 10,
        );
        continue;
      }

      if (isChair) {
        // Seat + backrest facing the table (rotation applied to backrest offset).
        final seatH = math.min(0.48, y1);
        addBox(
          rotatedBox(obj, x0, x1, z0, z1, 0, seatH),
          const Color(0xFF6D8FAE),
        );
        final backDepth = math.max(0.05, obj.depth * 0.16);
        addBox(
          rotatedBox(
            obj,
            x0,
            x1,
            z0,
            z0 + backDepth,
            seatH,
            math.max(0.85, y1),
          ),
          const Color(0xFF4F6F8F),
          frontColor: const Color(0xFF5D7FA0),
        );
        continue;
      }

      if (isLedWall) {
        addBox(
          rotatedBox(obj, x0, x1, z0, z1, 0, math.max(1.8, y1)),
          const Color(0xFF263238),
          frontColor: const Color(0xFF64B5F6),
          topColor: const Color(0xFF37474F),
        );
        continue;
      }

      if (isSpeaker) {
        addBox(
          rotatedBox(obj, x0, x1, z0, z1, y0, y1),
          const Color(0xFF212121),
          frontColor: const Color(0xFF424242),
          topColor: const Color(0xFF303030),
        );
        // Speaker grille accent face.
        final zf = (obj.rotation.abs() < 0.01) ? z1 + 0.012 : (z0 + z1) / 2;
        addFace(
          [
            [x0 + obj.width * 0.12, y0 + (y1 - y0) * 0.15, zf],
            [x1 - obj.width * 0.12, y0 + (y1 - y0) * 0.15, zf],
            [x1 - obj.width * 0.12, y1 - (y1 - y0) * 0.15, zf],
            [x0 + obj.width * 0.12, y1 - (y1 - y0) * 0.15, zf],
          ],
          const Color(0xFF78909C),
          0.95,
        );
        continue;
      }

      if (isLight) {
        addBox(
          rotatedBox(obj, x0, x1, z0, z1, math.max(2.4, y1 - 0.22), y1),
          const Color(0xFF263238),
          frontColor: const Color(0xFFFFE082),
          topColor: const Color(0xFF37474F),
        );
        continue;
      }

      if (isFoh) {
        addBox(
          rotatedBox(obj, x0, x1, z0, z1, 0, math.min(y1, 0.95)),
          const Color(0xFF37474F),
          frontColor: const Color(0xFF4DD0E1),
          topColor: const Color(0xFF607D8B),
        );
        continue;
      }

      if (isTruss) {
        // Box body plus contrasting end frames to suggest lattice truss.
        addBox(
          rotatedBox(obj, x0, x1, z0, z1, y0, y1),
          const Color(0xFF8D6E63),
          frontColor: const Color(0xFFA1887F),
          topColor: const Color(0xFFBCAAA4),
        );
        final end = math.min(0.12, math.max(0.04, obj.depth * 0.12));
        addBox(
          rotatedBox(obj, x0, x0 + end, z0, z1, y0 + 0.05, y1 - 0.05),
          const Color(0xFF4E342E),
        );
        addBox(
          rotatedBox(obj, x1 - end, x1, z0, z1, y0 + 0.05, y1 - 0.05),
          const Color(0xFF4E342E),
        );
        continue;
      }

      if (isStage) {
        final stageH = math.max(0.3, y1);
        addBox(
          rotatedBox(obj, x0, x1, z0, z1, y0, stageH),
          baseColor,
          frontColor: const Color(0xFF9575CD),
          topColor: const Color(0xFFB39DDB),
        );
        // Trim lip along front edge.
        addBox(
          rotatedBox(
            obj,
            x0,
            x1,
            z1 - math.min(0.08, obj.depth * 0.1),
            z1 + 0.03,
            stageH - 0.06,
            stageH + 0.02,
          ),
          const Color(0xFFFFD54F),
        );
        continue;
      }

      final height = (obj.layer == 'seating' && !isChair)
          ? math.min(y1, 0.9)
          : y1;
      addBox(
        rotatedBox(obj, x0, x1, z0, z1, y0, height),
        baseColor,
        topColor: _shade(baseColor, 1.12),
      );
    }

    if (walkMode) {
      // Aiming reticle for first-person walkthrough.
      final cross = Paint()
        ..color = const Color(0xAAFFFFFF)
        ..strokeWidth = 1.3;
      canvas.drawLine(
        Offset(center.dx - 6, horizon),
        Offset(center.dx + 6, horizon),
        cross,
      );
      canvas.drawLine(
        Offset(center.dx, horizon - 6),
        Offset(center.dx, horizon + 6),
        cross,
      );
    }

    faces.sort((a, b) => b.depth.compareTo(a.depth));
    for (final face in faces) {
      if (face.points.length < 3) continue;
      final path = Path()..moveTo(face.points[0].dx, face.points[0].dy);
      for (var i = 1; i < face.points.length; i++) {
        path.lineTo(face.points[i].dx, face.points[i].dy);
      }
      path.close();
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
        oldDelegate.zoom != zoom ||
        oldDelegate.walkMode != walkMode ||
        oldDelegate.walkX != walkX ||
        oldDelegate.walkZ != walkZ ||
        oldDelegate.walkYaw != walkYaw ||
        oldDelegate.walkPitch != walkPitch;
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
