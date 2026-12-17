import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

/// Firestore model for: services/{serviceId}
/// Database: user-data
///
/// Relationships:
/// - categoryId -> categories/{categoryId}
class ServiceModel {
  final String serviceId;
  final String name;
  final String categoryId;
  final String? subcategoryId;
  final String? description;
  final String pricingModel;
  final double? basePrice;
  final List<String> images;
  final bool active;
  final Timestamp createdAt;
  final Timestamp? updatedAt;

  const ServiceModel({
    required this.serviceId,
    required this.name,
    required this.categoryId,
    this.subcategoryId,
    this.description,
    required this.pricingModel,
    this.basePrice,
    this.images = const [],
    required this.active,
    required this.createdAt,
    this.updatedAt,
  });

  factory ServiceModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    return ServiceModel(
      serviceId: data['serviceId']?.toString() ?? doc.id,
      name: data['name']?.toString() ?? '',
      categoryId: data['categoryId']?.toString() ?? '',
      subcategoryId: data['subcategoryId']?.toString(),
      description: data['description']?.toString(),
      pricingModel: data['pricingModel']?.toString() ?? 'fixed',
      basePrice: (data['basePrice'] as num?)?.toDouble(),
      images: FirestoreParsers.parseStringList(data['images']),
      active: data['active'] as bool? ?? true,
      createdAt: FirestoreParsers.parseTimestampOrNow(data['createdAt']),
      updatedAt: FirestoreParsers.parseTimestamp(data['updatedAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'serviceId': serviceId,
      'name': name,
      'categoryId': categoryId,
      if (subcategoryId != null) 'subcategoryId': subcategoryId,
      if (description != null) 'description': description,
      'pricingModel': pricingModel,
      if (basePrice != null) 'basePrice': basePrice,
      'images': images,
      'active': active,
      'createdAt': createdAt,
      if (updatedAt != null) 'updatedAt': updatedAt,
    };
  }
}
