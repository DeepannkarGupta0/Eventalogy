import 'package:cloud_firestore/cloud_firestore.dart';

import '../core/database/firestore_parsers.dart';

class PackageModel {
  final String packageId;
  final String name;
  final String? description;
  final String? eventTypeId;
  final List<String> serviceIds;
  final double price;
  final double? discount;
  final bool active;
  final Timestamp createdAt;
  final Timestamp? updatedAt;

  const PackageModel({
    required this.packageId,
    required this.name,
    this.description,
    this.eventTypeId,
    required this.serviceIds,
    required this.price,
    this.discount,
    required this.active,
    required this.createdAt,
    this.updatedAt,
  });

  factory PackageModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    return PackageModel(
      packageId: data['packageId']?.toString() ?? doc.id,
      name: data['name']?.toString() ?? '',
      description: data['description']?.toString(),
      eventTypeId: data['eventTypeId']?.toString(),
      serviceIds: FirestoreParsers.parseStringList(data['serviceIds']),
      price: (data['price'] as num?)?.toDouble() ?? 0.0,
      discount: (data['discount'] as num?)?.toDouble(),
      active: data['active'] as bool? ?? false,
      createdAt: FirestoreParsers.parseTimestampOrNow(data['createdAt']),
      updatedAt: FirestoreParsers.parseTimestamp(data['updatedAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'packageId': packageId,
      'name': name,
      if (description != null) 'description': description,
      if (eventTypeId != null) 'eventTypeId': eventTypeId,
      'serviceIds': serviceIds,
      'price': price,
      if (discount != null) 'discount': discount,
      'active': active,
      'createdAt': createdAt,
      if (updatedAt != null) 'updatedAt': updatedAt,
    };
  }

  PackageModel copyWith({
    String? packageId,
    String? name,
    String? description,
    String? eventTypeId,
    List<String>? serviceIds,
    double? price,
    double? discount,
    bool? active,
    Timestamp? createdAt,
    Timestamp? updatedAt,
  }) {
    return PackageModel(
      packageId: packageId ?? this.packageId,
      name: name ?? this.name,
      description: description ?? this.description,
      eventTypeId: eventTypeId ?? this.eventTypeId,
      serviceIds: serviceIds ?? this.serviceIds,
      price: price ?? this.price,
      discount: discount ?? this.discount,
      active: active ?? this.active,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}
