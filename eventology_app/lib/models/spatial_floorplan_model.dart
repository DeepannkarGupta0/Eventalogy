import 'dart:convert';
import 'dart:math' as math;

import 'production_artifact_model.dart';

/// Represents a 2D point in room meters anchored at Top-Left (0,0).
class FloorplanPoint {
  final double x;
  final double y;

  const FloorplanPoint(this.x, this.y);

  Map<String, dynamic> toJson() => {'x': x, 'y': y};

  factory FloorplanPoint.fromJson(Map<String, dynamic> json) {
    return FloorplanPoint(
      _numVal(json['x'] ?? json['xM']) ?? 0.0,
      _numVal(json['y'] ?? json['yM']) ?? 0.0,
    );
  }
}

/// Represents a 2D rectangular entity in room meters.
class FloorplanRect {
  final double x;
  final double y;
  final double width;
  final double height;
  final String? label;

  const FloorplanRect({
    required this.x,
    required this.y,
    required this.width,
    required this.height,
    this.label,
  });

  bool contains(double px, double py) {
    return px >= x && px <= x + width && py >= y && py <= y + height;
  }

  Map<String, dynamic> toJson() => {
        'x': x,
        'y': y,
        'width': width,
        'height': height,
        if (label != null) 'label': label,
      };

  factory FloorplanRect.fromJson(Map<String, dynamic> json) {
    return FloorplanRect(
      x: _numVal(json['x'] ?? json['xM']) ?? 0.0,
      y: _numVal(json['y'] ?? json['yM']) ?? 0.0,
      width: _numVal(json['width'] ?? json['widthM']) ?? 0.0,
      height: _numVal(json['height'] ?? json['depthM'] ?? json['heightM']) ?? 0.0,
      label: (json['label'] ?? json['name'])?.toString(),
    );
  }
}

/// NBC 2016 Compliant or Substandard Exit Doorway representation.
class FloorplanExit {
  final String doorId;
  final String label;
  final String wall; // north, south, east, west
  final FloorplanPoint startPoint;
  final FloorplanPoint endPoint;
  final double clearWidthM;
  final bool isSubstandard; // clearWidthM < 2.0m for assembly occupancy
  final String swingDirection;

  const FloorplanExit({
    required this.doorId,
    required this.label,
    required this.wall,
    required this.startPoint,
    required this.endPoint,
    required this.clearWidthM,
    required this.isSubstandard,
    this.swingDirection = 'outward',
  });

  Map<String, dynamic> toJson() => {
        'doorId': doorId,
        'label': label,
        'wall': wall,
        'startPointM': startPoint.toJson(),
        'endPointM': endPoint.toJson(),
        'clearWidthM': clearWidthM,
        'isSubstandardAssemblyDoor': isSubstandard,
        'swingDirection': swingDirection,
      };

  factory FloorplanExit.fromJson(Map<String, dynamic> json) {
    final clearW = _numVal(
          json['clearWidthM'] ??
              json['clear_width_m'] ??
              json['widthM'] ??
              json['width'],
        ) ??
        1.5;
    final wall = (json['wall']?.toString().toLowerCase() ?? 'south');
    final rawStart = _asMap(
      json['startPointM'] ??
          json['startPoint'] ??
          json['start_point'] ??
          json['start'],
    );
    final rawEnd = _asMap(
      json['endPointM'] ??
          json['endPoint'] ??
          json['end_point'] ??
          json['end'],
    );

    FloorplanPoint startPt;
    FloorplanPoint endPt;
    if (rawStart != null && rawEnd != null) {
      startPt = FloorplanPoint.fromJson(rawStart);
      endPt = FloorplanPoint.fromJson(rawEnd);
    } else {
      final baseX = _numVal(json['x'] ?? json['xM']) ?? 0.0;
      final baseY = _numVal(json['y'] ?? json['yM']) ?? 0.0;
      startPt = FloorplanPoint(baseX, baseY);
      endPt = (wall == 'north' || wall == 'south')
          ? FloorplanPoint(baseX + clearW, baseY)
          : FloorplanPoint(baseX, baseY + clearW);
    }

    final rawSub = json['isSubstandardAssemblyDoor'] ??
        json['isSubstandard'] ??
        json['is_substandard'];

    return FloorplanExit(
      doorId: (json['doorId'] ?? json['id'] ?? 'door-unknown').toString(),
      label: (json['label'] ?? json['name'] ?? 'Exit Door').toString(),
      wall: wall,
      startPoint: startPt,
      endPoint: endPt,
      clearWidthM: clearW,
      isSubstandard: rawSub is bool ? rawSub : clearW < 2.0,
      swingDirection:
          (json['swingDirection'] ?? json['swing_direction'] ?? 'outward')
              .toString(),
    );
  }
}

/// Stage platform and ADA / NBC 2016 wheelchair access ramp footprint.
class FloorplanStage {
  final FloorplanRect boundary;
  final FloorplanRect clearanceBuffer;
  final double heightM;
  final double rampLengthM;
  final double rampSlopeRatio; // 1:12 = 0.0833
  final int rampLandingsCount;
  final FloorplanRect? rampBoundary;

  const FloorplanStage({
    required this.boundary,
    required this.clearanceBuffer,
    this.heightM = 0.8,
    this.rampLengthM = 9.6,
    this.rampSlopeRatio = 12.0, // 1:12
    this.rampLandingsCount = 2,
    this.rampBoundary,
  });

  Map<String, dynamic> toJson() => {
        'boundary': boundary.toJson(),
        'clearanceZone': clearanceBuffer.toJson(),
        'heightM': heightM,
        'label': boundary.label ?? 'Main Production Stage',
      };

  factory FloorplanStage.fromJson(Map<String, dynamic> json) {
    final boundaryMap = _asMap(json['boundary']);
    final boundary = boundaryMap != null
        ? FloorplanRect.fromJson({
            ...boundaryMap,
            if (boundaryMap['label'] == null && json['label'] != null)
              'label': json['label'],
          })
        : FloorplanRect.fromJson(json);

    final heightM = _numVal(json['heightM'] ?? json['height_m']) ?? 0.8;
    final clearanceMap = _asMap(json['clearanceZone'] ?? json['clearanceBuffer']);
    final clearance = clearanceMap != null
        ? FloorplanRect.fromJson(clearanceMap)
        : FloorplanRect(
            x: boundary.x,
            y: boundary.y + boundary.height,
            width: boundary.width,
            height: _numVal(json['clearanceBufferM']) ?? 1.5,
            label: 'Front Stage Clearance Buffer',
          );

    final rampMap = _asMap(json['rampBoundary'] ?? json['ramp']);
    final rampBoundary =
        rampMap != null ? FloorplanRect.fromJson(rampMap) : null;
    final rampLength =
        _numVal(json['rampLengthM']) ?? (heightM > 0 ? heightM * 12.0 : 9.6);

    return FloorplanStage(
      boundary: boundary,
      clearanceBuffer: clearance,
      heightM: heightM,
      rampLengthM: rampLength,
      rampSlopeRatio: _numVal(json['rampSlopeRatio']) ?? 12.0,
      rampLandingsCount: (json['rampLandingsCount'] as num?)?.toInt() ?? 2,
      rampBoundary: rampBoundary,
    );
  }
}

/// Designated Wheelchair Bay & Companion Seat (Universal ADA / NBC Compliance).
class FloorplanWheelchairBay {
  final String bayId;
  final FloorplanRect rect;
  final bool hasCompanionSeat;
  final String label;

  const FloorplanWheelchairBay({
    required this.bayId,
    required this.rect,
    this.hasCompanionSeat = true,
    required this.label,
  });

  Map<String, dynamic> toJson() => {
        'bayId': bayId,
        'rect': rect.toJson(),
        'hasCompanionSeat': hasCompanionSeat,
        'label': label,
      };

  factory FloorplanWheelchairBay.fromJson(Map<String, dynamic> json) {
    final rectMap = _asMap(json['rect'] ?? json['boundary']);
    final rect = rectMap != null
        ? FloorplanRect.fromJson(rectMap)
        : FloorplanRect.fromJson({
            ...json,
            'width': json['width'] ?? json['widthM'] ?? 1.5,
            'height': json['height'] ?? json['depthM'] ?? 1.5,
          });
    return FloorplanWheelchairBay(
      bayId: (json['bayId'] ?? json['id'] ?? 'wb-1').toString(),
      rect: rect,
      hasCompanionSeat: json['hasCompanionSeat'] as bool? ?? true,
      label: (json['label'] ?? rect.label ?? 'Wheelchair Bay').toString(),
    );
  }
}

/// Equipment, FOH console, Audio/PA position, or Rigging zone.
class FloorplanEquipmentZone {
  final String id;
  final String name;
  final String type; // foh_console, rigging_truss, power_distribution, audio_pa, video_wall
  final FloorplanRect boundary;
  final String? notes;

  const FloorplanEquipmentZone({
    required this.id,
    required this.name,
    required this.type,
    required this.boundary,
    this.notes,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'type': type,
        'boundary': boundary.toJson(),
        if (notes != null) 'notes': notes,
      };

  factory FloorplanEquipmentZone.fromJson(
    Map<String, dynamic> json, {
    String defaultType = 'foh_console',
    int index = 0,
  }) {
    final boundaryMap = _asMap(json['boundary'] ?? json['rect']);
    final rawX = _numVal(json['x'] ?? json['xM']) ?? 0.0;
    final rawY = _numVal(json['y'] ?? json['yM']) ?? 0.0;
    final rawW = _numVal(json['width'] ?? json['widthM']) ?? 1.5;
    final rawH = _numVal(json['height'] ?? json['depthM'] ?? json['heightM']) ?? 1.5;

    final name = (json['name'] ?? json['label'] ?? 'Equipment ${index + 1}')
        .toString();
    final boundary = boundaryMap != null
        ? FloorplanRect.fromJson({
            ...boundaryMap,
            if (boundaryMap['label'] == null) 'label': name,
          })
        : FloorplanRect(
            x: rawX,
            y: rawY,
            width: rawW,
            height: rawH,
            label: name,
          );

    return FloorplanEquipmentZone(
      id: (json['id'] ?? 'eq-${index + 1}').toString(),
      name: name,
      type: (json['type'] ?? defaultType).toString(),
      boundary: boundary,
      notes: json['notes']?.toString(),
    );
  }
}

/// Structural column, pillar, or physical obstruction in room meters.
class FloorplanObstacle {
  final String id;
  final String label;
  final String shape; // 'rectangular' | 'circular'
  final FloorplanRect boundary;
  final double? confidence;

  const FloorplanObstacle({
    required this.id,
    required this.label,
    this.shape = 'rectangular',
    required this.boundary,
    this.confidence,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'label': label,
        'shape': shape,
        'xM': boundary.x,
        'yM': boundary.y,
        'widthM': boundary.width,
        'depthM': boundary.height,
        if (confidence != null) 'confidence': confidence,
      };

  factory FloorplanObstacle.fromJson(Map<String, dynamic> json, {int index = 0}) {
    final boundaryMap = _asMap(json['boundary'] ?? json['rect']);
    final id = (json['id'] ?? 'col-${index + 1}').toString();
    final label = (json['label'] ?? json['name'] ?? 'Column $id').toString();
    final boundary = boundaryMap != null
        ? FloorplanRect.fromJson({...boundaryMap, 'label': label})
        : FloorplanRect(
            x: _numVal(json['xM'] ?? json['x_m'] ?? json['x']) ?? 0.0,
            y: _numVal(json['yM'] ?? json['y_m'] ?? json['y']) ?? 0.0,
            width: _numVal(json['widthM'] ?? json['width_m'] ?? json['width']) ?? 0.6,
            height: _numVal(
                  json['depthM'] ??
                      json['depth_m'] ??
                      json['height'] ??
                      json['heightM'],
                ) ??
                0.6,
            label: label,
          );

    return FloorplanObstacle(
      id: id,
      label: label,
      shape: (json['shape'] ?? 'rectangular').toString(),
      boundary: boundary,
      confidence: _numVal(json['confidence']),
    );
  }
}

/// Functional zone, circulation aisle, or clearance area in room meters.
class FloorplanZone {
  final String id;
  final String name;
  final String zoneType; // center_aisle, perimeter_aisle, cross_aisle, stage_buffer, etc.
  final FloorplanRect boundary;
  final double? clearWidthM;

  const FloorplanZone({
    required this.id,
    required this.name,
    required this.zoneType,
    required this.boundary,
    this.clearWidthM,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'label': name,
        'aisleType': zoneType,
        'boundary': boundary.toJson(),
        if (clearWidthM != null) 'clearWidthM': clearWidthM,
      };

  factory FloorplanZone.fromJson(Map<String, dynamic> json, {int index = 0}) {
    final name = (json['label'] ?? json['name'] ?? 'Zone ${index + 1}').toString();
    final boundaryMap = _asMap(json['boundary'] ?? json['rect']);
    final boundary = boundaryMap != null
        ? FloorplanRect.fromJson({...boundaryMap, 'label': name})
        : FloorplanRect.fromJson({...json, 'label': name});

    return FloorplanZone(
      id: (json['id'] ?? 'zone-${index + 1}').toString(),
      name: name,
      zoneType: (json['aisleType'] ?? json['zoneType'] ?? json['type'] ?? 'zone')
          .toString(),
      boundary: boundary,
      clearWidthM: _numVal(json['clearWidthM'] ?? json['requiredClearanceM']),
    );
  }
}

/// Candidate egress travel route vector with NBC travel distance evaluation.
class FloorplanEgressRoute {
  final String routeId;
  final String label;
  final String fromZone;
  final String toDoorId;
  final List<FloorplanPoint> waypoints;
  final double totalTravelDistanceM;
  final double maxPermissibleTravelDistanceM;
  final bool exceedsTravelDistanceLimit;

  const FloorplanEgressRoute({
    required this.routeId,
    required this.label,
    required this.fromZone,
    required this.toDoorId,
    required this.waypoints,
    required this.totalTravelDistanceM,
    this.maxPermissibleTravelDistanceM = 30.0,
    required this.exceedsTravelDistanceLimit,
  });

  Map<String, dynamic> toJson() => {
        'routeId': routeId,
        'label': label,
        'fromZone': fromZone,
        'toDoorId': toDoorId,
        'waypointsM': waypoints.map((w) => w.toJson()).toList(),
        'totalTravelDistanceM': totalTravelDistanceM,
        'maxPermissibleTravelDistanceM': maxPermissibleTravelDistanceM,
        'exceedsTravelDistanceLimit': exceedsTravelDistanceLimit,
        'isPreliminaryUncertified': true,
      };

  factory FloorplanEgressRoute.fromJson(Map<String, dynamic> json, {int index = 0}) {
    final rawPoints = (json['waypointsM'] ?? json['waypoints']) as List?;
    final waypoints = rawPoints == null
        ? <FloorplanPoint>[]
        : rawPoints
            .map(_asMap)
            .whereType<Map<String, dynamic>>()
            .map(FloorplanPoint.fromJson)
            .toList();

    return FloorplanEgressRoute(
      routeId: (json['routeId'] ?? json['id'] ?? 'route-${index + 1}').toString(),
      label: (json['label'] ?? 'Candidate Egress Route').toString(),
      fromZone: (json['fromZone'] ?? 'Seating Zone').toString(),
      toDoorId: (json['toDoorId'] ?? '').toString(),
      waypoints: waypoints,
      totalTravelDistanceM: _numVal(json['totalTravelDistanceM']) ?? 0.0,
      maxPermissibleTravelDistanceM:
          _numVal(json['maxPermissibleTravelDistanceM']) ?? 30.0,
      exceedsTravelDistanceLimit:
          json['exceedsTravelDistanceLimit'] as bool? ?? false,
    );
  }
}

/// Complete parsed 2D technical floorplan model for interactive rendering.
class TechnicalFloorplanModel {
  final String venueName;
  final String? venueId;
  final String workflowId;
  final double roomLengthM; // X axis
  final double roomWidthM; // Y axis
  final double calculatedAreaM2;
  final int doorsCount;
  final int substandardDoorsCount;
  final String lifeSafetyStatus;
  final bool preliminaryScreeningPassed;
  final List<String> screeningFlags;

  final FloorplanStage? stage;
  final List<FloorplanWheelchairBay> wheelchairBays;
  final List<FloorplanExit> exits;
  final List<FloorplanEquipmentZone> equipmentZones;
  final List<FloorplanEgressRoute> egressRoutes;
  final FloorplanRect? seatingBlock;
  final List<FloorplanRect> seatingUnits;
  final List<FloorplanObstacle> obstacles;
  final List<FloorplanZone> zones;
  final bool isMockFallback;

  const TechnicalFloorplanModel({
    required this.venueName,
    this.venueId,
    required this.workflowId,
    required this.roomLengthM,
    required this.roomWidthM,
    required this.calculatedAreaM2,
    required this.doorsCount,
    required this.substandardDoorsCount,
    required this.lifeSafetyStatus,
    required this.preliminaryScreeningPassed,
    this.screeningFlags = const [],
    this.stage,
    this.wheelchairBays = const [],
    this.exits = const [],
    this.equipmentZones = const [],
    this.egressRoutes = const [],
    this.seatingBlock,
    this.seatingUnits = const [],
    this.obstacles = const [],
    this.zones = const [],
    this.isMockFallback = false,
  });

  /// Serializes into backend `SpatialLayoutModel` JSON for Draw.io / CAD APIs.
  Map<String, dynamic> toSpatialLayoutJson() {
    final lenM = roomLengthM > 0.5 ? roomLengthM : 30.0;
    final widM = roomWidthM > 0.5 ? roomWidthM : 20.0;

    return {
      'venueId': venueId ?? 'venue-preview',
      'venueName': venueName,
      'workflowId': workflowId,
      'units': 'meters',
      'coordinateOrigin': 'top_left',
      'scale': 25,
      'boundary': {
        'lengthM': lenM,
        'widthM': widM,
        'calculatedAreaM2': calculatedAreaM2 > 0 ? calculatedAreaM2 : lenM * widM,
        'perimeterM': 2 * (lenM + widM),
        'diagonalDistanceM': math.sqrt(lenM * lenM + widM * widM),
        'sourceDocCitation': 'Eventalogy Interactive Floorplan Model',
      },
      if (stage != null) 'stage': stage!.toJson(),
      'equipmentZones': equipmentZones.map((e) => e.toJson()).toList(),
      if (seatingBlock != null || seatingUnits.isNotEmpty)
        'seatingBlock': {
          'boundary': (seatingBlock ??
                  FloorplanRect(
                    x: 2.0,
                    y: 8.0,
                    width: math.max(2.0, lenM - 4.0),
                    height: math.max(2.0, widM - 10.0),
                    label: 'Seating Block',
                  ))
              .toJson(),
          'arrangement': 'theatre_chairs_only',
          'occupantCount': 0,
          'rows': seatingUnits.length,
          'columns': 1,
          'unitFootprints': seatingUnits.map((u) => u.toJson()).toList(),
        },
      'circulationAisles': zones.map((z) => z.toJson()).toList(),
      'exits': exits.map((e) => e.toJson()).toList(),
      'candidateEgressRoutes': egressRoutes.map((r) => r.toJson()).toList(),
      'dimensionAnnotations': const [],
      'clearanceZones': const [],
      'lifeSafetyStatus': lifeSafetyStatus,
      'preliminaryScreeningPassed': preliminaryScreeningPassed,
      'ruleCategory': 'source_verified',
      'screeningFlags': screeningFlags,
      'unresolvedInterpretations': const [],
      'missingEvidence': const [],
      'preliminaryDisclaimer':
          'PRELIMINARY SPATIAL DRAFT ONLY — NOT CERTIFIED FOR CONSTRUCTION OR LIFE-SAFETY.',
      'generatedAt': DateTime.now().toIso8601String(),
    };
  }

  /// Parses a backend `SpatialLayoutModel` JSON map (or generic spatial JSON).
  factory TechnicalFloorplanModel.fromJson(
    Map<String, dynamic> json, {
    Map<String, dynamic>? fallbackMeta,
  }) {
    return tryParseSpatialLayoutJson(json, fallbackMeta: fallbackMeta) ??
        _synthesizeFallback({...fallbackMeta ?? {}, ...json});
  }

  /// Attempts to parse structured geometry from a `SpatialLayoutModel` JSON map.
  /// Returns null if the map lacks meaningful room dimensions or geometric entities.
  static TechnicalFloorplanModel? tryParseSpatialLayoutJson(
    Map<String, dynamic> rawJson, {
    Map<String, dynamic>? fallbackMeta,
  }) {
    final meta = fallbackMeta ?? const <String, dynamic>{};

    // Unwrap BlueprintVisionParseResult `{ model: SpatialLayoutModel, detectedFeatures: ... }`
    Map<String, dynamic> json = rawJson;
    final detectedFeatures = _asMap(rawJson['detectedFeatures']);
    final wrappedModel = _asMap(
      rawJson['model'] ?? rawJson['spatialLayout'] ?? rawJson['layout'],
    );
    if (wrappedModel != null) {
      json = wrappedModel;
    }

    // Handle 3D SpatialScene3D `{ roomWidthM, roomDepthM, boxes, elevationSpec }`
    if (json['boxes'] is List && json['elevationSpec'] is Map) {
      return _fromSpatialScene3dJson(json, fallbackMeta: meta);
    }

    final boundaryMap = _asMap(json['boundary'] ?? json['room']);
    final roomLen = _numVal(
      boundaryMap?['lengthM'] ??
          boundaryMap?['roomLengthM'] ??
          json['roomLengthM'] ??
          json['lengthM'] ??
          meta['roomLengthM'],
    );
    final roomWid = _numVal(
      boundaryMap?['widthM'] ??
          boundaryMap?['roomWidthM'] ??
          json['roomWidthM'] ??
          json['widthM'] ??
          meta['roomWidthM'],
    );

    final hasExplicitEntities = json['stage'] != null ||
        json['exits'] is List ||
        json['seatingBlock'] != null ||
        json['seatingClusters'] is List ||
        json['equipmentZones'] is List ||
        json['audioPositions'] is List ||
        json['paPositions'] is List ||
        json['zones'] is List ||
        json['circulationAisles'] is List ||
        json['obstacles'] is List ||
        json['columns'] is List ||
        detectedFeatures?['columns'] is List;

    if ((roomLen == null || roomLen <= 0 || roomWid == null || roomWid <= 0) &&
        !hasExplicitEntities) {
      return null;
    }

    final lenM = (roomLen != null && roomLen > 0) ? roomLen : 30.0;
    final widM = (roomWid != null && roomWid > 0) ? roomWid : 20.0;
    final area = _numVal(
          boundaryMap?['calculatedAreaM2'] ??
              boundaryMap?['areaM2'] ??
              json['calculatedAreaM2'] ??
              json['areaM2'] ??
              meta['calculatedAreaM2'],
        ) ??
        (lenM * widM);

    final venueName = (json['venueName'] ??
            meta['venueName'] ??
            'Technical Venue')
        .toString();
    final venueId =
        (json['venueId'] ?? json['evaluatedVenueId'] ?? meta['evaluatedVenueId'])
            ?.toString();
    final workflowId =
        (json['workflowId'] ?? meta['workflowId'] ?? 'wf-preview').toString();

    // 1. Stage
    final stageMap = _asMap(json['stage']);
    final stage = stageMap != null ? FloorplanStage.fromJson(stageMap) : null;

    // 2. Exits
    final rawExits = (json['exits'] as List?) ?? const [];
    final exits = rawExits
        .map(_asMap)
        .whereType<Map<String, dynamic>>()
        .map(FloorplanExit.fromJson)
        .toList();

    // 3. Seating Block & Clusters / Unit Footprints
    FloorplanRect? seatingBlock;
    final seatingUnits = <FloorplanRect>[];
    final seatingMap = _asMap(json['seatingBlock'] ?? json['seating']);
    if (seatingMap != null) {
      final sbBoundary = _asMap(seatingMap['boundary']);
      if (sbBoundary != null) {
        seatingBlock = FloorplanRect.fromJson({
          ...sbBoundary,
          if (sbBoundary['label'] == null && seatingMap['arrangement'] != null)
            'label':
                'Seating (${seatingMap['arrangement']}, ${seatingMap['occupantCount'] ?? ''} guests)',
        });
      } else if (seatingMap['x'] != null || seatingMap['width'] != null) {
        seatingBlock = FloorplanRect.fromJson(seatingMap);
      }

      final rawUnits = (seatingMap['unitFootprints'] ??
          seatingMap['units'] ??
          seatingMap['clusters']) as List?;
      if (rawUnits != null) {
        for (final u in rawUnits) {
          final uMap = _asMap(u);
          if (uMap != null) {
            seatingUnits.add(FloorplanRect.fromJson(uMap));
          }
        }
      }
    }

    final rawClusters =
        (json['seatingClusters'] ?? json['clusters']) as List?;
    if (rawClusters != null) {
      for (final c in rawClusters) {
        final cMap = _asMap(c);
        if (cMap != null) {
          final bMap = _asMap(cMap['boundary'] ?? cMap['rect']) ?? cMap;
          seatingUnits.add(FloorplanRect.fromJson(bMap));
        }
      }
      if (seatingBlock == null && seatingUnits.isNotEmpty) {
        double minX = seatingUnits.first.x;
        double minY = seatingUnits.first.y;
        double maxX = seatingUnits.first.x + seatingUnits.first.width;
        double maxY = seatingUnits.first.y + seatingUnits.first.height;
        for (final u in seatingUnits) {
          minX = math.min(minX, u.x);
          minY = math.min(minY, u.y);
          maxX = math.max(maxX, u.x + u.width);
          maxY = math.max(maxY, u.y + u.height);
        }
        seatingBlock = FloorplanRect(
          x: minX,
          y: minY,
          width: math.max(1.0, maxX - minX),
          height: math.max(1.0, maxY - minY),
          label: 'Seating Clusters (${seatingUnits.length})',
        );
      }
    }

    // 4. Equipment Zones & Audio/PA Positions
    final equipmentZones = <FloorplanEquipmentZone>[];
    final rawEquipment = (json['equipmentZones'] as List?) ?? const [];
    for (int i = 0; i < rawEquipment.length; i++) {
      final eqMap = _asMap(rawEquipment[i]);
      if (eqMap != null) {
        equipmentZones.add(FloorplanEquipmentZone.fromJson(eqMap, index: i));
      }
    }
    final rawAudio = (json['audioPositions'] ??
        json['paPositions'] ??
        json['audio_positions'] ??
        json['speakers']) as List?;
    if (rawAudio != null) {
      for (int i = 0; i < rawAudio.length; i++) {
        final aMap = _asMap(rawAudio[i]);
        if (aMap != null) {
          equipmentZones.add(
            FloorplanEquipmentZone.fromJson(
              {
                ...aMap,
                'name': aMap['name'] ?? aMap['label'] ?? 'PA / Audio #${i + 1}',
              },
              defaultType: 'audio_pa',
              index: equipmentZones.length,
            ),
          );
        }
      }
    }

    // 5. Zones / Circulation Aisles / Clearance Zones
    final zones = <FloorplanZone>[];
    for (final key in ['zones', 'circulationAisles', 'clearanceZones']) {
      final rawZones = json[key] as List?;
      if (rawZones != null) {
        for (int i = 0; i < rawZones.length; i++) {
          final zMap = _asMap(rawZones[i]);
          if (zMap != null) {
            zones.add(FloorplanZone.fromJson(zMap, index: zones.length));
          }
        }
      }
    }

    // 6. Obstacles / Structural Columns
    final obstacles = <FloorplanObstacle>[];
    final rawObstacles = (json['obstacles'] ??
        json['columns'] ??
        detectedFeatures?['columns']) as List?;
    if (rawObstacles != null) {
      for (int i = 0; i < rawObstacles.length; i++) {
        final oMap = _asMap(rawObstacles[i]);
        if (oMap != null) {
          obstacles.add(FloorplanObstacle.fromJson(oMap, index: i));
        }
      }
    }

    // 7. Wheelchair Bays
    final wheelchairBays = <FloorplanWheelchairBay>[];
    final rawBays =
        (json['wheelchairBays'] ?? json['accessibilityBays']) as List?;
    if (rawBays != null) {
      for (final b in rawBays) {
        final bMap = _asMap(b);
        if (bMap != null) {
          wheelchairBays.add(FloorplanWheelchairBay.fromJson(bMap));
        }
      }
    }

    // 8. Candidate Egress Routes
    final egressRoutes = <FloorplanEgressRoute>[];
    final rawRoutes =
        (json['candidateEgressRoutes'] ?? json['egressRoutes']) as List?;
    if (rawRoutes != null) {
      for (int i = 0; i < rawRoutes.length; i++) {
        final rMap = _asMap(rawRoutes[i]);
        if (rMap != null) {
          egressRoutes.add(FloorplanEgressRoute.fromJson(rMap, index: i));
        }
      }
    }

    final dCount = (json['doorsCount'] as num?)?.toInt() ??
        (meta['doorsCount'] as num?)?.toInt() ??
        exits.length;
    final subCount = (json['substandardDoorsCount'] as num?)?.toInt() ??
        (meta['substandardDoorsCount'] as num?)?.toInt() ??
        exits.where((e) => e.isSubstandard).length;

    final lsStatus =
        (json['lifeSafetyStatus'] ?? meta['lifeSafetyStatus'] ?? 'preliminary')
            .toString();
    final passed = (json['preliminaryScreeningPassed'] as bool?) ??
        (meta['preliminaryScreeningPassed'] as bool?) ??
        true;

    final flags = ((json['screeningFlags'] ?? meta['screeningFlags']) as List?)
            ?.map((e) => e.toString())
            .toList() ??
        <String>[];

    return TechnicalFloorplanModel(
      venueName: venueName,
      venueId: venueId,
      workflowId: workflowId,
      roomLengthM: lenM,
      roomWidthM: widM,
      calculatedAreaM2: area,
      doorsCount: dCount,
      substandardDoorsCount: subCount,
      lifeSafetyStatus: lsStatus,
      preliminaryScreeningPassed: passed,
      screeningFlags: flags,
      stage: stage,
      wheelchairBays: wheelchairBays,
      exits: exits,
      equipmentZones: equipmentZones,
      egressRoutes: egressRoutes,
      seatingBlock: seatingBlock,
      seatingUnits: seatingUnits,
      obstacles: obstacles,
      zones: zones,
      isMockFallback: false,
    );
  }

  /// Factory parsing real backend `SpatialLayoutModel` JSON, `BlueprintVisionParseResult`,
  /// `SpatialScene3D`, or `SpatialSvgSerializer` SVG from a `ProductionArtifact`.
  /// Falls back to a safe synthesized layout ONLY when the artifact lacks geometry.
  factory TechnicalFloorplanModel.fromArtifact(ProductionArtifact artifact) {
    final meta = artifact.metadata;

    // 1. Check artifact.content as JSON payload
    final trimmed = artifact.content.trim();
    if (trimmed.startsWith('{')) {
      try {
        final decoded = jsonDecode(trimmed);
        final jsonMap = _asMap(decoded);
        if (jsonMap != null) {
          final parsed = tryParseSpatialLayoutJson(jsonMap, fallbackMeta: meta);
          if (parsed != null) return parsed;
        }
      } catch (_) {
        // Fall through to metadata / SVG parsing
      }
    }

    // 2. Check embedded layout object inside metadata
    for (final key in ['spatialLayout', 'layout', 'spatialModel', 'model']) {
      final metaLayout = _asMap(meta[key]);
      if (metaLayout != null) {
        final parsed =
            tryParseSpatialLayoutJson(metaLayout, fallbackMeta: meta);
        if (parsed != null) return parsed;
      }
    }

    // 3. Check if metadata itself carries structured layout geometry
    final parsedMeta = tryParseSpatialLayoutJson(meta, fallbackMeta: meta);
    if (parsedMeta != null &&
        (parsedMeta.stage != null ||
            parsedMeta.exits.isNotEmpty ||
            parsedMeta.seatingBlock != null ||
            parsedMeta.equipmentZones.isNotEmpty ||
            parsedMeta.obstacles.isNotEmpty ||
            parsedMeta.zones.isNotEmpty)) {
      return parsedMeta;
    }

    // 4. Parse SVG emitted by backend SpatialSvgSerializer
    if (trimmed.contains('<svg') && trimmed.contains('room-boundary')) {
      final parsedSvg = _tryParseSpatialSvg(trimmed, meta);
      if (parsedSvg != null) return parsedSvg;
    }

    // 5. Safe fallback only when payload lacks geometry
    return _synthesizeFallback(meta);
  }

  static TechnicalFloorplanModel _fromSpatialScene3dJson(
    Map<String, dynamic> json, {
    required Map<String, dynamic> fallbackMeta,
  }) {
    final lenM = _numVal(json['roomWidthM']) ?? 30.0;
    final widM = _numVal(json['roomDepthM']) ?? 20.0;
    final boxes = (json['boxes'] as List?) ?? const [];

    FloorplanRect? stageBoundary;
    FloorplanRect? rampBoundary;
    double stageHeightM = 1.0;
    final equipmentZones = <FloorplanEquipmentZone>[];

    final elev = _asMap(json['elevationSpec']);
    if (elev != null) {
      stageHeightM = _numVal(elev['stageRiserHeightM']) ?? 1.0;
    }

    for (int i = 0; i < boxes.length; i++) {
      final b = _asMap(boxes[i]);
      if (b == null) continue;
      final origin = _asMap(b['origin']) ?? const {};
      final layer = (b['layer'] ?? '').toString();
      final label = (b['label'] ?? layer).toString();
      final rect = FloorplanRect(
        x: _numVal(origin['x']) ?? 0.0,
        y: _numVal(origin['y']) ?? 0.0,
        width: _numVal(b['widthX']) ?? 1.0,
        height: _numVal(b['depthY']) ?? 1.0,
        label: label,
      );

      if (layer == 'S-STAG') {
        stageBoundary = rect;
        stageHeightM = _numVal(b['heightZ']) ?? stageHeightM;
      } else if (layer == 'S-RAMP') {
        rampBoundary = rect;
      } else {
        equipmentZones.add(
          FloorplanEquipmentZone(
            id: 'box-$i',
            name: label,
            type: layer == 'R-TRUS'
                ? 'rigging_truss'
                : (layer == 'V-LED' ? 'video_wall' : 'foh_console'),
            boundary: rect,
          ),
        );
      }
    }

    final stage = stageBoundary == null
        ? null
        : FloorplanStage(
            boundary: stageBoundary,
            clearanceBuffer: FloorplanRect(
              x: stageBoundary.x,
              y: stageBoundary.y + stageBoundary.height,
              width: stageBoundary.width,
              height: 1.5,
              label: 'Front Stage Clearance Buffer',
            ),
            heightM: stageHeightM,
            rampLengthM: stageHeightM * 12.0,
            rampBoundary: rampBoundary,
          );

    return TechnicalFloorplanModel(
      venueName:
          (json['venueName'] ?? fallbackMeta['venueName'] ?? '3D Stage Layout')
              .toString(),
      venueId: json['venueId']?.toString(),
      workflowId:
          (json['workflowId'] ?? fallbackMeta['workflowId'] ?? 'wf-3d')
              .toString(),
      roomLengthM: lenM,
      roomWidthM: widM,
      calculatedAreaM2: lenM * widM,
      doorsCount: 0,
      substandardDoorsCount: 0,
      lifeSafetyStatus: 'requires_review',
      preliminaryScreeningPassed: false,
      stage: stage,
      equipmentZones: equipmentZones,
      isMockFallback: false,
    );
  }

  /// Extracts real geometry from backend `SpatialSvgSerializer` SVG XML.
  static TechnicalFloorplanModel? _tryParseSpatialSvg(
    String svg,
    Map<String, dynamic> meta,
  ) {
    final scaleMatch = RegExp(r'data-scale="1m=([\d.]+)px"').firstMatch(svg);
    final scale =
        scaleMatch != null ? (double.tryParse(scaleMatch.group(1)!) ?? 25.0) : 25.0;
    if (scale <= 0) return null;

    final roomMatch = RegExp(
      r'<rect[^>]*id="room-boundary"[^>]*>',
      caseSensitive: false,
    ).firstMatch(svg);
    if (roomMatch == null) return null;

    final roomTag = roomMatch.group(0)!;
    final originX = _extractAttrNum(roomTag, 'x') ?? 140.0;
    final originY = _extractAttrNum(roomTag, 'y') ?? 150.0;
    final roomPxW = _extractAttrNum(roomTag, 'width');
    final roomPxH = _extractAttrNum(roomTag, 'height');
    if (roomPxW == null || roomPxH == null || roomPxW <= 0 || roomPxH <= 0) {
      return null;
    }

    double toM(double px, double origin) =>
        ((px - origin) / scale * 100).roundToDouble() / 100;

    final roomLen = _numVal(meta['roomLengthM']) ?? (roomPxW / scale);
    final roomWid = _numVal(meta['roomWidthM']) ?? (roomPxH / scale);
    final area = _numVal(meta['calculatedAreaM2']) ?? (roomLen * roomWid);

    // Stage & buffer
    FloorplanStage? stage;
    final stageGroup = _extractGroup(svg, 'stage');
    if (stageGroup != null) {
      final rects = RegExp(r'<rect[^>]*>').allMatches(stageGroup).toList();
      FloorplanRect? stageRect;
      FloorplanRect? bufferRect;
      for (final m in rects) {
        final tag = m.group(0)!;
        final cls = _extractAttrStr(tag, 'class') ?? '';
        final r = FloorplanRect(
          x: toM(_extractAttrNum(tag, 'x') ?? originX, originX),
          y: toM(_extractAttrNum(tag, 'y') ?? originY, originY),
          width: (_extractAttrNum(tag, 'width') ?? 0) / scale,
          height: (_extractAttrNum(tag, 'height') ?? 0) / scale,
          label: cls.contains('buffer')
              ? 'Front Stage Clearance Buffer'
              : 'Stage Platform',
        );
        if (cls.contains('stage-buffer')) {
          bufferRect = r;
        } else {
          stageRect = r;
        }
      }
      if (stageRect != null) {
        stage = FloorplanStage(
          boundary: stageRect,
          clearanceBuffer: bufferRect ??
              FloorplanRect(
                x: stageRect.x,
                y: stageRect.y + stageRect.height,
                width: stageRect.width,
                height: 1.5,
                label: 'Front Stage Clearance Buffer',
              ),
        );
      }
    }

    // Seating block & units
    FloorplanRect? seatingBlock;
    final seatingUnits = <FloorplanRect>[];
    final seatingGroup = _extractGroup(svg, 'seating-block');
    if (seatingGroup != null) {
      for (final m in RegExp(r'<rect[^>]*>').allMatches(seatingGroup)) {
        final tag = m.group(0)!;
        final cls = _extractAttrStr(tag, 'class') ?? '';
        final r = FloorplanRect(
          x: toM(_extractAttrNum(tag, 'x') ?? originX, originX),
          y: toM(_extractAttrNum(tag, 'y') ?? originY, originY),
          width: (_extractAttrNum(tag, 'width') ?? 0) / scale,
          height: (_extractAttrNum(tag, 'height') ?? 0) / scale,
        );
        if (cls.contains('seating-zone')) {
          seatingBlock = r;
        } else if (cls.contains('seating-unit')) {
          seatingUnits.add(r);
        }
      }
    }

    // Circulation aisles / zones
    final zones = <FloorplanZone>[];
    final aislesGroup = _extractGroup(svg, 'circulation-aisles');
    if (aislesGroup != null) {
      final rects = RegExp(r'<rect[^>]*>').allMatches(aislesGroup).toList();
      final texts = RegExp(r'<text[^>]*>(.*?)</text>').allMatches(aislesGroup).toList();
      for (int i = 0; i < rects.length; i++) {
        final tag = rects[i].group(0)!;
        final label = i < texts.length ? _unescapeXml(texts[i].group(1)!) : 'Aisle ${i + 1}';
        zones.add(
          FloorplanZone(
            id: 'aisle-$i',
            name: label,
            zoneType: 'aisle',
            boundary: FloorplanRect(
              x: toM(_extractAttrNum(tag, 'x') ?? originX, originX),
              y: toM(_extractAttrNum(tag, 'y') ?? originY, originY),
              width: (_extractAttrNum(tag, 'width') ?? 0) / scale,
              height: (_extractAttrNum(tag, 'height') ?? 0) / scale,
              label: label,
            ),
          ),
        );
      }
    }

    // Equipment zones
    final equipmentZones = <FloorplanEquipmentZone>[];
    final eqGroup = _extractGroup(svg, 'equipment-zones');
    if (eqGroup != null) {
      final rects = RegExp(r'<rect[^>]*>').allMatches(eqGroup).toList();
      final texts = RegExp(r'<text[^>]*>(.*?)</text>').allMatches(eqGroup).toList();
      for (int i = 0; i < rects.length; i++) {
        final tag = rects[i].group(0)!;
        final name = i < texts.length
            ? _unescapeXml(texts[i].group(1)!)
            : 'Equipment ${i + 1}';
        final lower = name.toLowerCase();
        final type = lower.contains('power') || lower.contains('electrical')
            ? 'power_distribution'
            : (lower.contains('audio') || lower.contains('pa') || lower.contains('speaker'))
                ? 'audio_pa'
                : 'foh_console';
        equipmentZones.add(
          FloorplanEquipmentZone(
            id: 'eq-$i',
            name: name,
            type: type,
            boundary: FloorplanRect(
              x: toM(_extractAttrNum(tag, 'x') ?? originX, originX),
              y: toM(_extractAttrNum(tag, 'y') ?? originY, originY),
              width: (_extractAttrNum(tag, 'width') ?? 0) / scale,
              height: (_extractAttrNum(tag, 'height') ?? 0) / scale,
              label: name,
            ),
          ),
        );
      }
    }

    // Exits
    final exits = <FloorplanExit>[];
    final exitGroup = _extractGroup(svg, 'exit-doorways');
    if (exitGroup != null) {
      final lines = RegExp(r'<line[^>]*>').allMatches(exitGroup).toList();
      final texts = RegExp(r'<text[^>]*>(.*?)</text>').allMatches(exitGroup).toList();
      for (int i = 0; i < lines.length; i++) {
        final tag = lines[i].group(0)!;
        final x1 = toM(_extractAttrNum(tag, 'x1') ?? originX, originX);
        final y1 = toM(_extractAttrNum(tag, 'y1') ?? originY, originY);
        final x2 = toM(_extractAttrNum(tag, 'x2') ?? originX, originX);
        final y2 = toM(_extractAttrNum(tag, 'y2') ?? originY, originY);
        final clearW = math.sqrt(math.pow(x2 - x1, 2) + math.pow(y2 - y1, 2));
        final cls = _extractAttrStr(tag, 'class') ?? '';
        final isSub = cls.contains('substandard') || clearW < 2.0;

        String wall = 'south';
        if ((y1 - y2).abs() < 0.05) {
          wall = y1 < roomWid / 2 ? 'north' : 'south';
        } else {
          wall = x1 < roomLen / 2 ? 'west' : 'east';
        }

        final label = i < texts.length
            ? _unescapeXml(texts[i].group(1)!)
            : 'Exit ${i + 1}';

        exits.add(
          FloorplanExit(
            doorId: 'EX-${i + 1}',
            label: label,
            wall: wall,
            startPoint: FloorplanPoint(x1, y1),
            endPoint: FloorplanPoint(x2, y2),
            clearWidthM: (clearW * 100).roundToDouble() / 100,
            isSubstandard: isSub,
          ),
        );
      }
    }

    // Candidate egress routes
    final egressRoutes = <FloorplanEgressRoute>[];
    final routesGroup = _extractGroup(svg, 'candidate-egress-routes');
    if (routesGroup != null) {
      final polylines = RegExp(r'<polyline[^>]*>').allMatches(routesGroup).toList();
      final texts = RegExp(r'<text[^>]*>(.*?)</text>').allMatches(routesGroup).toList();
      for (int i = 0; i < polylines.length; i++) {
        final tag = polylines[i].group(0)!;
        final ptsRaw = _extractAttrStr(tag, 'points') ?? '';
        final cls = _extractAttrStr(tag, 'class') ?? '';
        final waypoints = <FloorplanPoint>[];
        for (final pair in ptsRaw.trim().split(RegExp(r'\s+'))) {
          final coords = pair.split(',');
          if (coords.length == 2) {
            final px = double.tryParse(coords[0]);
            final py = double.tryParse(coords[1]);
            if (px != null && py != null) {
              waypoints.add(FloorplanPoint(toM(px, originX), toM(py, originY)));
            }
          }
        }
        double travelM = 0;
        for (int w = 1; w < waypoints.length; w++) {
          final dx = waypoints[w].x - waypoints[w - 1].x;
          final dy = waypoints[w].y - waypoints[w - 1].y;
          travelM += math.sqrt(dx * dx + dy * dy);
        }
        final labelText = i < texts.length ? _unescapeXml(texts[i].group(1)!) : '';
        egressRoutes.add(
          FloorplanEgressRoute(
            routeId: 'route-${i + 1}',
            label: labelText.isNotEmpty ? 'Egress Route ($labelText)' : 'Egress Route #${i + 1}',
            fromZone: 'Seating Zone',
            toDoorId: 'EX-${i + 1}',
            waypoints: waypoints,
            totalTravelDistanceM: (travelM * 100).roundToDouble() / 100,
            exceedsTravelDistanceLimit: cls.contains('exceeded') || travelM > 30.0,
          ),
        );
      }
    }

    final dCount = (meta['doorsCount'] as num?)?.toInt() ?? exits.length;
    final subCount = (meta['substandardDoorsCount'] as num?)?.toInt() ??
        exits.where((e) => e.isSubstandard).length;
    final flags = (meta['screeningFlags'] as List?)
            ?.map((e) => e.toString())
            .toList() ??
        <String>[];

    return TechnicalFloorplanModel(
      venueName: meta['venueName']?.toString() ?? 'Technical Venue',
      venueId: meta['evaluatedVenueId']?.toString(),
      workflowId: meta['workflowId']?.toString() ?? 'wf-preview',
      roomLengthM: roomLen,
      roomWidthM: roomWid,
      calculatedAreaM2: area,
      doorsCount: dCount,
      substandardDoorsCount: subCount,
      lifeSafetyStatus: meta['lifeSafetyStatus']?.toString() ?? 'preliminary',
      preliminaryScreeningPassed:
          meta['preliminaryScreeningPassed'] as bool? ?? true,
      screeningFlags: flags,
      stage: stage,
      exits: exits,
      equipmentZones: equipmentZones,
      egressRoutes: egressRoutes,
      seatingBlock: seatingBlock,
      seatingUnits: seatingUnits,
      zones: zones,
      isMockFallback: false,
    );
  }

  /// Safe synthesized fallback used ONLY when the artifact/metadata lacks geometry.
  static TechnicalFloorplanModel _synthesizeFallback(Map<String, dynamic> meta) {
    final roomLen = _numVal(meta['roomLengthM']) ?? 30.0;
    final roomWid = _numVal(meta['roomWidthM']) ?? 20.0;
    final area = _numVal(meta['calculatedAreaM2']) ?? (roomLen * roomWid);
    final venueName = meta['venueName']?.toString() ?? 'Technical Venue';
    final venueId = meta['evaluatedVenueId']?.toString();
    final workflowId = meta['workflowId']?.toString() ?? 'wf-preview';
    final dCount = (meta['doorsCount'] as num?)?.toInt() ?? 2;
    final subCount = (meta['substandardDoorsCount'] as num?)?.toInt() ?? 0;
    final lsStatus = meta['lifeSafetyStatus']?.toString() ?? 'preliminary';
    final passed = meta['preliminaryScreeningPassed'] as bool? ?? true;

    final flags = (meta['screeningFlags'] as List?)
            ?.map((e) => e.toString())
            .toList() ??
        <String>[];

    final stageW = math.min(roomLen * 0.5, 14.0);
    final stageD = math.min(roomWid * 0.25, 6.0);
    final stageX = (roomLen - stageW) / 2.0;
    const stageY = 1.5;
    const stageHeight = 0.8;
    const rampLength = stageHeight * 12.0;
    const rampWidth = 1.5;

    final stage = FloorplanStage(
      boundary: FloorplanRect(
        x: stageX,
        y: stageY,
        width: stageW,
        height: stageD,
        label: 'Main Presentation Stage ($stageW m × $stageD m)',
      ),
      clearanceBuffer: FloorplanRect(
        x: stageX,
        y: stageY + stageD,
        width: stageW,
        height: 1.5,
        label: 'Front Stage Clearance Buffer (1.5m)',
      ),
      heightM: stageHeight,
      rampLengthM: rampLength,
      rampSlopeRatio: 12.0,
      rampLandingsCount: 2,
      rampBoundary: FloorplanRect(
        x: math.max(0.5, stageX - rampWidth - 0.5),
        y: stageY,
        width: rampWidth,
        height: math.min(stageD + 2.0, rampLength * 0.6),
        label: 'ADA/NBC 1:12 Accessible Ramp',
      ),
    );

    final wheelchairBays = <FloorplanWheelchairBay>[];
    const bayDim = 1.5;
    final bayStartY = stageY + stageD + 3.0;
    for (int i = 0; i < 4; i++) {
      wheelchairBays.add(
        FloorplanWheelchairBay(
          bayId: 'wb-${i + 1}',
          rect: FloorplanRect(
            x: 2.0 + (i * 2.5),
            y: bayStartY,
            width: bayDim,
            height: bayDim,
            label: 'Wheelchair Bay #${i + 1} ($bayDim m × $bayDim m)',
          ),
          label: 'Wheelchair Space #${i + 1} + Companion',
        ),
      );
    }

    final exits = <FloorplanExit>[];
    if (dCount >= 1) {
      exits.add(
        FloorplanExit(
          doorId: 'exit-south-main',
          label: 'South Main Exit (2.4m NBC Assembly Compliant)',
          wall: 'south',
          startPoint: FloorplanPoint((roomLen / 2) - 1.2, roomWid),
          endPoint: FloorplanPoint((roomLen / 2) + 1.2, roomWid),
          clearWidthM: 2.4,
          isSubstandard: false,
        ),
      );
    }
    if (dCount >= 2) {
      exits.add(
        FloorplanExit(
          doorId: 'exit-east-service',
          label: subCount > 0
              ? 'East Egress Door (1.2m Substandard Assembly Width)'
              : 'East Egress Door (2.0m NBC Compliant)',
          wall: 'east',
          startPoint: FloorplanPoint(roomLen, roomWid * 0.4),
          endPoint: FloorplanPoint(
            roomLen,
            (roomWid * 0.4) + (subCount > 0 ? 1.2 : 2.0),
          ),
          clearWidthM: subCount > 0 ? 1.2 : 2.0,
          isSubstandard: subCount > 0,
        ),
      );
    }
    if (dCount >= 3) {
      exits.add(
        FloorplanExit(
          doorId: 'exit-west-service',
          label: 'West Egress Door (2.0m NBC Compliant)',
          wall: 'west',
          startPoint: FloorplanPoint(0.0, roomWid * 0.4),
          endPoint: FloorplanPoint(0.0, (roomWid * 0.4) + 2.0),
          clearWidthM: 2.0,
          isSubstandard: false,
        ),
      );
    }

    final equipmentZones = <FloorplanEquipmentZone>[
      FloorplanEquipmentZone(
        id: 'eq-foh',
        name: 'FOH Audio/Lighting Console',
        type: 'foh_console',
        boundary: FloorplanRect(
          x: (roomLen / 2) - 2.5,
          y: roomWid - 5.5,
          width: 5.0,
          height: 2.5,
          label: 'FOH Mix & Production Control',
        ),
      ),
      const FloorplanEquipmentZone(
        id: 'eq-power',
        name: 'Main Stage Camlock Power Drop',
        type: 'power_distribution',
        boundary: FloorplanRect(
          x: 1.0,
          y: 1.5,
          width: 2.0,
          height: 2.0,
          label: '125A 3-Phase Camlock Feeder',
        ),
      ),
    ];

    final egressRoutes = <FloorplanEgressRoute>[
      FloorplanEgressRoute(
        routeId: 'route-foh-south',
        label: 'FOH Center to Main South Exit (Direct)',
        fromZone: 'FOH Console',
        toDoorId: 'exit-south-main',
        waypoints: [
          FloorplanPoint(roomLen / 2, roomWid - 3.0),
          FloorplanPoint(roomLen / 2, roomWid),
        ],
        totalTravelDistanceM: 3.0,
        exceedsTravelDistanceLimit: false,
      ),
      FloorplanEgressRoute(
        routeId: 'route-stage-east',
        label: 'Stage Left Perimeter to East Exit',
        fromZone: 'Stage Left',
        toDoorId: 'exit-east-service',
        waypoints: [
          FloorplanPoint(stageX + stageW, stageY + stageD / 2),
          FloorplanPoint(roomLen - 1.5, stageY + stageD / 2),
          FloorplanPoint(roomLen, roomWid * 0.4 + 1.0),
        ],
        totalTravelDistanceM: (roomLen - (stageX + stageW)) + (roomWid * 0.4),
        exceedsTravelDistanceLimit: false,
      ),
    ];

    final seatingBlock = FloorplanRect(
      x: 3.0,
      y: bayStartY + bayDim + 1.5,
      width: math.max(4.0, roomLen - 6.0),
      height: math.max(4.0, (roomWid - 5.5) - (bayStartY + bayDim + 2.5)),
      label: 'Main Audience Seating & Circulation Grid',
    );

    return TechnicalFloorplanModel(
      venueName: venueName,
      venueId: venueId,
      workflowId: workflowId,
      roomLengthM: roomLen,
      roomWidthM: roomWid,
      calculatedAreaM2: area,
      doorsCount: dCount,
      substandardDoorsCount: subCount,
      lifeSafetyStatus: lsStatus,
      preliminaryScreeningPassed: passed,
      screeningFlags: flags,
      stage: stage,
      wheelchairBays: wheelchairBays,
      exits: exits,
      equipmentZones: equipmentZones,
      egressRoutes: egressRoutes,
      seatingBlock: seatingBlock,
      isMockFallback: true,
    );
  }
}

double? _numVal(dynamic v) {
  if (v is num && v.isFinite) return v.toDouble();
  if (v is String) return double.tryParse(v);
  return null;
}

Map<String, dynamic>? _asMap(dynamic v) {
  if (v is Map<String, dynamic>) return v;
  if (v is Map) return Map<String, dynamic>.from(v);
  return null;
}

String? _extractGroup(String svg, String groupId) {
  final match = RegExp(
    '<g[^>]*id="$groupId"[^>]*>([\\s\\S]*?)</g>',
    caseSensitive: false,
  ).firstMatch(svg);
  return match?.group(1);
}

double? _extractAttrNum(String tag, String attr) {
  final str = _extractAttrStr(tag, attr);
  return str == null ? null : double.tryParse(str);
}

String? _extractAttrStr(String tag, String attr) {
  final match = RegExp('$attr="([^"]*)"').firstMatch(tag);
  return match?.group(1);
}

String _unescapeXml(String input) {
  return input
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&apos;', "'");
}
