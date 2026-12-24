// Models for the deterministic 2D Space Plan API (`/api/design`).
// Units are metres; room origin is top-left (0,0), x right, y down.

class DesignPlanModel {
  final String designId;
  final String? workflowId;
  final String? eventId;
  final String? eventTitle;
  final String? venueId;
  final String? venueName;
  final String eventType;
  final String eventTypeLabel;
  final String layoutMode;
  final int guestCount;
  final int seatedCapacity;
  final double lengthM;
  final double widthM;
  final double? ceilingHeightM;
  final bool openSky;
  final double areaM2;
  final String roomSource;
  final String roomShape;
  final double? notchWidthM;
  final double? notchDepthM;
  final int roomPhotoCount;
  final List<DesignObjectModel> objects;
  final List<DesignExitModel> exits;
  final List<DesignAisleModel> aisles;
  final DesignValidationModel validation;
  final List<DesignBomLineModel> bom;
  final List<String> assumptions;
  final List<String> warnings;
  final int version;
  final int revision;
  final bool requiresReview;
  final bool downstreamStale;
  final List<String> staleArtifacts;
  final String updatedAt;
  final String disclaimer;

  const DesignPlanModel({
    required this.designId,
    required this.workflowId,
    required this.eventId,
    required this.eventTitle,
    required this.venueId,
    required this.venueName,
    required this.eventType,
    required this.eventTypeLabel,
    required this.layoutMode,
    required this.guestCount,
    required this.seatedCapacity,
    required this.lengthM,
    required this.widthM,
    required this.ceilingHeightM,
    required this.openSky,
    required this.areaM2,
    required this.roomSource,
    this.roomShape = 'rect',
    this.notchWidthM,
    this.notchDepthM,
    this.roomPhotoCount = 0,
    required this.objects,
    required this.exits,
    required this.aisles,
    required this.validation,
    required this.bom,
    required this.assumptions,
    required this.warnings,
    required this.version,
    required this.revision,
    required this.requiresReview,
    required this.downstreamStale,
    required this.staleArtifacts,
    required this.updatedAt,
    required this.disclaimer,
  });

  static double _d(dynamic v, [double fallback = 0]) {
    if (v is num) return v.toDouble();
    return double.tryParse(v?.toString() ?? '') ?? fallback;
  }

  static int _i(dynamic v, [int fallback = 0]) {
    if (v is int) return v;
    if (v is num) return v.round();
    return int.tryParse(v?.toString() ?? '') ?? fallback;
  }

  static String? _str(dynamic v) {
    if (v == null) return null;
    final s = v.toString().trim();
    return s.isEmpty ? null : s;
  }

  static List<String> _strings(dynamic v) =>
      v is List ? v.map((e) => e.toString()).toList() : const [];

  factory DesignPlanModel.fromJson(Map<String, dynamic> json) {
    final room = (json['room'] is Map)
        ? Map<String, dynamic>.from(json['room'] as Map)
        : const <String, dynamic>{};
    final validation = (json['validation'] is Map)
        ? Map<String, dynamic>.from(json['validation'] as Map)
        : const <String, dynamic>{};
    final openSky = room['openSky'] == true;
    return DesignPlanModel(
      designId: (json['designId'] ?? '').toString(),
      workflowId: _str(json['workflowId']),
      eventId: _str(json['eventId']),
      eventTitle: _str(json['eventTitle']),
      venueId: _str(json['venueId']),
      venueName: _str(json['venueName']),
      eventType: (json['eventType'] ?? 'wedding').toString(),
      eventTypeLabel: (json['eventTypeLabel'] ?? 'Event').toString(),
      layoutMode: (json['layoutMode'] ?? 'banquet').toString(),
      guestCount: _i(json['guestCount']),
      seatedCapacity: _i(json['seatedCapacity']),
      lengthM: _d(room['lengthM']),
      widthM: _d(room['widthM']),
      ceilingHeightM: openSky
          ? null
          : room['ceilingHeightM'] == null
          ? 3.5
          : _d(room['ceilingHeightM'], 3.5),
      openSky: openSky,
      areaM2: _d(room['areaM2']),
      roomSource: (room['source'] ?? 'client_supplied').toString(),
      roomShape: (room['shape'] ?? 'rect').toString(),
      notchWidthM: room['notch'] is Map
          ? _d((room['notch'] as Map)['widthM'], 0)
          : null,
      notchDepthM: room['notch'] is Map
          ? _d((room['notch'] as Map)['depthM'], 0)
          : null,
      roomPhotoCount: _i(room['photoCount']),
      objects: (json['objects'] is List)
          ? (json['objects'] as List)
                .whereType<Map>()
                .map(
                  (e) =>
                      DesignObjectModel.fromJson(Map<String, dynamic>.from(e)),
                )
                .toList()
          : const [],
      exits: (json['exits'] is List)
          ? (json['exits'] as List)
                .whereType<Map>()
                .map(
                  (e) => DesignExitModel.fromJson(Map<String, dynamic>.from(e)),
                )
                .toList()
          : const [],
      aisles: (json['aisles'] is List)
          ? (json['aisles'] as List)
                .whereType<Map>()
                .map(
                  (e) =>
                      DesignAisleModel.fromJson(Map<String, dynamic>.from(e)),
                )
                .toList()
          : const [],
      validation: DesignValidationModel.fromJson(validation),
      bom: (json['bom'] is List)
          ? (json['bom'] as List)
                .whereType<Map>()
                .map(
                  (e) =>
                      DesignBomLineModel.fromJson(Map<String, dynamic>.from(e)),
                )
                .toList()
          : const [],
      assumptions: _strings(json['assumptions']),
      warnings: _strings(json['warnings']),
      version: _i(json['version'], 1),
      revision: _i(json['revision'], 1),
      requiresReview: json['requiresReview'] != false,
      downstreamStale: json['downstreamStale'] == true,
      staleArtifacts: _strings(json['staleArtifacts']),
      updatedAt: (json['updatedAt'] ?? '').toString(),
      disclaimer: (json['disclaimer'] ?? '').toString(),
    );
  }

  DesignPlanModel copyWith({List<DesignObjectModel>? objects}) {
    return DesignPlanModel(
      designId: designId,
      workflowId: workflowId,
      eventId: eventId,
      eventTitle: eventTitle,
      venueId: venueId,
      venueName: venueName,
      eventType: eventType,
      eventTypeLabel: eventTypeLabel,
      layoutMode: layoutMode,
      guestCount: guestCount,
      seatedCapacity: seatedCapacity,
      lengthM: lengthM,
      widthM: widthM,
      ceilingHeightM: ceilingHeightM,
      openSky: openSky,
      areaM2: areaM2,
      roomSource: roomSource,
      roomShape: roomShape,
      notchWidthM: notchWidthM,
      notchDepthM: notchDepthM,
      roomPhotoCount: roomPhotoCount,
      objects: objects ?? this.objects,
      exits: exits,
      aisles: aisles,
      validation: validation,
      bom: bom,
      assumptions: assumptions,
      warnings: warnings,
      version: version,
      revision: revision,
      requiresReview: requiresReview,
      downstreamStale: downstreamStale,
      staleArtifacts: staleArtifacts,
      updatedAt: updatedAt,
      disclaimer: disclaimer,
    );
  }
}

class DesignObjectModel {
  final String id;
  final String type;
  final String label;
  final String layer;
  final String shape;
  final double x;
  final double y;
  final double width;
  final double depth;
  final double rotation;
  final double? heightM;
  final bool locked;
  final String? equipmentId;
  final String source;
  final Map<String, dynamic> metadata;

  const DesignObjectModel({
    required this.id,
    required this.type,
    required this.label,
    required this.layer,
    required this.shape,
    required this.x,
    required this.y,
    required this.width,
    required this.depth,
    required this.rotation,
    required this.heightM,
    required this.locked,
    required this.equipmentId,
    required this.source,
    required this.metadata,
  });

  factory DesignObjectModel.fromJson(Map<String, dynamic> json) {
    return DesignObjectModel(
      id: (json['id'] ?? '').toString(),
      type: (json['type'] ?? 'object').toString(),
      label: (json['label'] ?? 'Object').toString(),
      layer: (json['layer'] ?? 'equipment').toString(),
      shape: (json['shape'] ?? 'rect').toString(),
      x: DesignPlanModel._d(json['x']),
      y: DesignPlanModel._d(json['y']),
      width: DesignPlanModel._d(json['width']),
      depth: DesignPlanModel._d(json['depth']),
      rotation: DesignPlanModel._d(json['rotation']),
      heightM: json['heightM'] == null
          ? null
          : DesignPlanModel._d(json['heightM']),
      locked: json['locked'] == true,
      equipmentId: DesignPlanModel._str(json['equipmentId']),
      source: (json['source'] ?? 'solver').toString(),
      metadata: json['metadata'] is Map
          ? Map<String, dynamic>.from(json['metadata'] as Map)
          : const {},
    );
  }

  DesignObjectModel copyWith({
    double? x,
    double? y,
    double? width,
    double? depth,
    double? rotation,
    bool? locked,
  }) {
    return DesignObjectModel(
      id: id,
      type: type,
      label: label,
      layer: layer,
      shape: shape,
      x: x ?? this.x,
      y: y ?? this.y,
      width: width ?? this.width,
      depth: depth ?? this.depth,
      rotation: rotation ?? this.rotation,
      heightM: heightM,
      locked: locked ?? this.locked,
      equipmentId: equipmentId,
      source: source,
      metadata: metadata,
    );
  }

  int? get seats {
    final s = metadata['seats'];
    if (s is num) return s.round();
    return int.tryParse(s?.toString() ?? '');
  }
}

class DesignExitModel {
  final String id;
  final String label;
  final String wall;
  final double positionM;
  final double widthM;
  final String source;
  final DesignRectModel clearance;

  const DesignExitModel({
    required this.id,
    required this.label,
    required this.wall,
    required this.positionM,
    required this.widthM,
    required this.source,
    required this.clearance,
  });

  factory DesignExitModel.fromJson(Map<String, dynamic> json) {
    final cz = json['clearanceZone'] is Map
        ? Map<String, dynamic>.from(json['clearanceZone'] as Map)
        : const <String, dynamic>{};
    return DesignExitModel(
      id: (json['id'] ?? '').toString(),
      label: (json['label'] ?? 'Exit').toString(),
      wall: (json['wall'] ?? 'south').toString(),
      positionM: DesignPlanModel._d(json['positionM']),
      widthM: DesignPlanModel._d(json['widthM']),
      source: (json['source'] ?? 'assumed').toString(),
      clearance: DesignRectModel.fromJson(cz),
    );
  }
}

class DesignRectModel {
  final double x;
  final double y;
  final double width;
  final double depth;

  const DesignRectModel({
    required this.x,
    required this.y,
    required this.width,
    required this.depth,
  });

  factory DesignRectModel.fromJson(Map<String, dynamic> json) {
    return DesignRectModel(
      x: DesignPlanModel._d(json['x']),
      y: DesignPlanModel._d(json['y']),
      width: DesignPlanModel._d(json['width']),
      depth: DesignPlanModel._d(json['depth']),
    );
  }
}

class DesignAisleModel {
  final String id;
  final String label;
  final String type;
  final double x;
  final double y;
  final double width;
  final double depth;
  final double widthM;

  const DesignAisleModel({
    required this.id,
    required this.label,
    required this.type,
    required this.x,
    required this.y,
    required this.width,
    required this.depth,
    required this.widthM,
  });

  factory DesignAisleModel.fromJson(Map<String, dynamic> json) {
    return DesignAisleModel(
      id: (json['id'] ?? '').toString(),
      label: (json['label'] ?? 'Aisle').toString(),
      type: (json['type'] ?? 'side_aisle').toString(),
      x: DesignPlanModel._d(json['x']),
      y: DesignPlanModel._d(json['y']),
      width: DesignPlanModel._d(json['width']),
      depth: DesignPlanModel._d(json['depth']),
      widthM: DesignPlanModel._d(json['widthM']),
    );
  }
}

class DesignIssueModel {
  final String code;
  final String severity;
  final String message;
  final List<String> objectIds;

  const DesignIssueModel({
    required this.code,
    required this.severity,
    required this.message,
    required this.objectIds,
  });

  factory DesignIssueModel.fromJson(Map<String, dynamic> json) {
    return DesignIssueModel(
      code: (json['code'] ?? '').toString(),
      severity: (json['severity'] ?? 'warning').toString(),
      message: (json['message'] ?? '').toString(),
      objectIds: DesignPlanModel._strings(json['objectIds']),
    );
  }
}

class DesignValidationModel {
  final bool passed;
  final List<DesignIssueModel> issues;
  final int errorCount;
  final int warningCount;

  const DesignValidationModel({
    required this.passed,
    required this.issues,
    required this.errorCount,
    required this.warningCount,
  });

  factory DesignValidationModel.fromJson(Map<String, dynamic> json) {
    return DesignValidationModel(
      passed: json['passed'] == true,
      issues: (json['issues'] is List)
          ? (json['issues'] as List)
                .whereType<Map>()
                .map(
                  (e) =>
                      DesignIssueModel.fromJson(Map<String, dynamic>.from(e)),
                )
                .toList()
          : const [],
      errorCount: DesignPlanModel._i(json['errorCount']),
      warningCount: DesignPlanModel._i(json['warningCount']),
    );
  }
}

class DesignVenueOptionModel {
  final String venueId;
  final String name;
  final double lengthM;
  final double widthM;
  final double? ceilingHeightM;
  final bool openSky;
  final String? source;

  const DesignVenueOptionModel({
    required this.venueId,
    required this.name,
    required this.lengthM,
    required this.widthM,
    required this.ceilingHeightM,
    required this.openSky,
    required this.source,
  });

  factory DesignVenueOptionModel.fromJson(Map<String, dynamic> json) {
    return DesignVenueOptionModel(
      venueId: (json['venueId'] ?? '').toString(),
      name: (json['name'] ?? 'Venue').toString(),
      lengthM: DesignPlanModel._d(json['lengthM']),
      widthM: DesignPlanModel._d(json['widthM']),
      ceilingHeightM: json['ceilingHeightM'] == null
          ? null
          : DesignPlanModel._d(json['ceilingHeightM']),
      openSky: json['openSky'] == true,
      source: DesignPlanModel._str(json['source']),
    );
  }
}

class DesignEventOptionModel {
  final String eventId;
  final String title;
  final String? status;
  final int? guestCount;
  final String? eventType;
  final String? eventDate;
  final String? venueId;
  final String? workflowId;

  const DesignEventOptionModel({
    required this.eventId,
    required this.title,
    required this.status,
    required this.guestCount,
    required this.eventType,
    required this.eventDate,
    required this.venueId,
    required this.workflowId,
  });

  factory DesignEventOptionModel.fromJson(Map<String, dynamic> json) {
    final rawGuest = json['guestCount'];
    return DesignEventOptionModel(
      eventId: (json['eventId'] ?? '').toString(),
      title: (json['title'] ?? 'Untitled event').toString(),
      status: DesignPlanModel._str(json['status']),
      guestCount: rawGuest is num
          ? rawGuest.toInt()
          : int.tryParse(rawGuest?.toString() ?? ''),
      eventType: DesignPlanModel._str(json['eventType']),
      eventDate: DesignPlanModel._str(json['eventDate']),
      venueId: DesignPlanModel._str(json['venueId']),
      workflowId: DesignPlanModel._str(json['workflowId']),
    );
  }
}

class DesignKitItemModel {
  final String equipmentId;
  final int quantity;
  final String? name;
  final String? category;
  final double? footprintWidthM;
  final double? footprintDepthM;
  final double? heightM;
  final int? unitPricePaise;

  const DesignKitItemModel({
    required this.equipmentId,
    required this.quantity,
    required this.name,
    required this.category,
    required this.footprintWidthM,
    required this.footprintDepthM,
    required this.heightM,
    required this.unitPricePaise,
  });

  factory DesignKitItemModel.fromJson(Map<String, dynamic> json) {
    final qty = json['quantity'];
    final price = json['unitPricePaise'];
    return DesignKitItemModel(
      equipmentId: (json['equipmentId'] ?? '').toString(),
      quantity: qty is num ? qty.toInt() : int.tryParse('$qty') ?? 1,
      name: json['name']?.toString(),
      category: json['category']?.toString(),
      footprintWidthM: json['footprintWidthM'] == null
          ? null
          : DesignPlanModel._d(json['footprintWidthM']),
      footprintDepthM: json['footprintDepthM'] == null
          ? null
          : DesignPlanModel._d(json['footprintDepthM']),
      heightM: json['heightM'] == null
          ? null
          : DesignPlanModel._d(json['heightM']),
      unitPricePaise: price is num
          ? price.round()
          : int.tryParse(price?.toString() ?? ''),
    );
  }
}

class DesignKitModel {
  final String kitId;
  final String name;
  final String? description;
  final List<DesignKitItemModel> items;
  final int? totalPricePaise;
  final bool hasUnpricedItems;

  const DesignKitModel({
    required this.kitId,
    required this.name,
    required this.description,
    required this.items,
    required this.totalPricePaise,
    required this.hasUnpricedItems,
  });

  factory DesignKitModel.fromJson(Map<String, dynamic> json) {
    final rawTotal = json['totalPricePaise'];
    return DesignKitModel(
      kitId: (json['kitId'] ?? '').toString(),
      name: (json['name'] ?? 'Kit').toString(),
      description: json['description']?.toString(),
      items: (json['items'] is List)
          ? (json['items'] as List)
                .whereType<Map>()
                .map(
                  (e) =>
                      DesignKitItemModel.fromJson(Map<String, dynamic>.from(e)),
                )
                .toList()
          : const [],
      totalPricePaise: rawTotal is num
          ? rawTotal.round()
          : int.tryParse(rawTotal?.toString() ?? ''),
      hasUnpricedItems: json['hasUnpricedItems'] == true,
    );
  }

  int get totalUnits => items.fold<int>(0, (sum, i) => sum + i.quantity);
}

class DesignHistoryEntryModel {
  final String entryId;
  final String designId;
  final int version;
  final int revision;
  final String label;
  final int operationCount;
  final String? restoredFrom;
  final String createdAt;

  const DesignHistoryEntryModel({
    required this.entryId,
    required this.designId,
    required this.version,
    required this.revision,
    required this.label,
    required this.operationCount,
    required this.restoredFrom,
    required this.createdAt,
  });

  factory DesignHistoryEntryModel.fromJson(Map<String, dynamic> json) {
    return DesignHistoryEntryModel(
      entryId: (json['entryId'] ?? '').toString(),
      designId: (json['designId'] ?? '').toString(),
      version: DesignPlanModel._i(json['version']),
      revision: DesignPlanModel._i(json['revision']),
      label: (json['label'] ?? 'Revision').toString(),
      operationCount: DesignPlanModel._i(json['operationCount']),
      restoredFrom: json['restoredFrom']?.toString(),
      createdAt: (json['createdAt'] ?? '').toString(),
    );
  }
}

class DesignBomLineModel {
  final String itemType;
  final String label;
  final double quantity;
  final String unit;
  final int? unitPricePaise;
  final int? lineTotalPaise;
  final String pricingStatus;
  final String? equipmentId;
  final String? vendorId;

  const DesignBomLineModel({
    required this.itemType,
    required this.label,
    required this.quantity,
    required this.unit,
    required this.unitPricePaise,
    required this.lineTotalPaise,
    required this.pricingStatus,
    required this.equipmentId,
    required this.vendorId,
  });

  static int? _intOrNull(dynamic v) {
    if (v == null) return null;
    if (v is int) return v;
    if (v is num) return v.round();
    return int.tryParse(v.toString());
  }

  factory DesignBomLineModel.fromJson(Map<String, dynamic> json) {
    return DesignBomLineModel(
      itemType: (json['itemType'] ?? 'item').toString(),
      label: (json['label'] ?? 'Item').toString(),
      quantity: DesignPlanModel._d(json['quantity']),
      unit: (json['unit'] ?? 'unit').toString(),
      unitPricePaise: _intOrNull(json['unitPricePaise']),
      lineTotalPaise: _intOrNull(json['lineTotalPaise']),
      pricingStatus: (json['pricingStatus'] ?? 'solver_estimate_not_priced')
          .toString(),
      equipmentId: json['equipmentId']?.toString(),
      vendorId: json['vendorId']?.toString(),
    );
  }
}
