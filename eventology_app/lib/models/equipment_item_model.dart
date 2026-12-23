/// Equipment & Kits Library item managed from Admin → Equipment & Kits.
class EquipmentKitItemModel {
  final String equipmentId;
  final int quantity;

  const EquipmentKitItemModel({
    required this.equipmentId,
    required this.quantity,
  });

  factory EquipmentKitItemModel.fromJson(Map<String, dynamic> json) {
    final qty = json['quantity'];
    return EquipmentKitItemModel(
      equipmentId: (json['equipmentId'] ?? '').toString(),
      quantity: qty is num ? qty.toInt() : int.tryParse('$qty') ?? 1,
    );
  }

  Map<String, dynamic> toJson() => {
    'equipmentId': equipmentId,
    'quantity': quantity,
  };
}

class EquipmentKitModel {
  final String kitId;
  final String name;
  final String? description;
  final List<EquipmentKitItemModel> items;
  final bool verified;
  final bool active;

  const EquipmentKitModel({
    required this.kitId,
    required this.name,
    required this.description,
    required this.items,
    required this.verified,
    required this.active,
  });

  factory EquipmentKitModel.fromJson(Map<String, dynamic> json) {
    return EquipmentKitModel(
      kitId: (json['kitId'] ?? '').toString(),
      name: (json['name'] ?? 'Kit').toString(),
      description: json['description']?.toString(),
      items: (json['items'] is List)
          ? (json['items'] as List)
                .whereType<Map>()
                .map(
                  (e) => EquipmentKitItemModel.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : const [],
      verified: json['verified'] == true,
      active: json['active'] != false,
    );
  }
}

class EquipmentItemModel {
  final String equipmentId;
  final String name;
  final String category;
  final String categoryLabel;
  final String layer;
  final double footprintWidthM;
  final double footprintDepthM;
  final double heightM;
  final double clearanceM;
  final double? weightKg;
  final double? powerDrawW;
  final double? voltageV;
  final String? phase;
  final bool riggingRequired;
  final String indoorOutdoor;
  final int? unitPricePaise;
  final String? vendorId;
  final bool verified;
  final bool active;
  final String source;
  final String? notes;
  final List<String> tags;

  const EquipmentItemModel({
    required this.equipmentId,
    required this.name,
    required this.category,
    required this.categoryLabel,
    required this.layer,
    required this.footprintWidthM,
    required this.footprintDepthM,
    required this.heightM,
    required this.clearanceM,
    required this.weightKg,
    required this.powerDrawW,
    required this.voltageV,
    required this.phase,
    required this.riggingRequired,
    required this.indoorOutdoor,
    required this.unitPricePaise,
    required this.vendorId,
    required this.verified,
    required this.active,
    required this.source,
    required this.notes,
    required this.tags,
  });

  static double? _double(dynamic v) {
    if (v == null) return null;
    if (v is num) return v.toDouble();
    return double.tryParse(v.toString());
  }

  static int? _int(dynamic v) {
    if (v == null) return null;
    if (v is int) return v;
    if (v is num) return v.round();
    return int.tryParse(v.toString());
  }

  factory EquipmentItemModel.fromJson(Map<String, dynamic> json) {
    return EquipmentItemModel(
      equipmentId: (json['equipmentId'] ?? '').toString(),
      name: (json['name'] ?? 'Unnamed equipment').toString(),
      category: (json['category'] ?? 'equipment').toString(),
      categoryLabel: (json['categoryLabel'] ?? json['category'] ?? 'Equipment')
          .toString(),
      layer: (json['layer'] ?? 'equipment').toString(),
      footprintWidthM: _double(json['footprintWidthM']) ?? 0,
      footprintDepthM: _double(json['footprintDepthM']) ?? 0,
      heightM: _double(json['heightM']) ?? 0,
      clearanceM: _double(json['clearanceM']) ?? 0,
      weightKg: _double(json['weightKg']),
      powerDrawW: _double(json['powerDrawW']),
      voltageV: _double(json['voltageV']),
      phase: json['phase']?.toString(),
      riggingRequired: json['riggingRequired'] == true,
      indoorOutdoor: (json['indoorOutdoor'] ?? 'both').toString(),
      unitPricePaise: _int(json['unitPricePaise']),
      vendorId: json['vendorId']?.toString(),
      verified: json['verified'] == true,
      active: json['active'] != false,
      source: (json['source'] ?? 'admin').toString(),
      notes: json['notes']?.toString(),
      tags: (json['tags'] is List)
          ? (json['tags'] as List).map((e) => e.toString()).toList()
          : const [],
    );
  }

  double? get unitPriceInr =>
      unitPricePaise == null ? null : unitPricePaise! / 100.0;
}
