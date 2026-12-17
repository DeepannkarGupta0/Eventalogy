import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

/// Firestore model for: categories/{categoryId}
/// Database: user-data
class CategoryModel {
  final String categoryId;
  final String name;
  final String? description;
  final String type;
  final bool active;
  final Timestamp createdAt;

  const CategoryModel({
    required this.categoryId,
    required this.name,
    this.description,
    required this.type,
    required this.active,
    required this.createdAt,
  });

  factory CategoryModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    return CategoryModel(
      categoryId: doc.id,
      name: data['name']?.toString() ?? '',
      description: data['description']?.toString(),
      type: data['type']?.toString() ?? 'service',
      active: data['active'] as bool? ?? true,
      createdAt: FirestoreParsers.parseTimestampOrNow(data['createdAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'name': name,
      if (description != null) 'description': description,
      'type': type,
      'active': active,
      'createdAt': createdAt,
    };
  }
}
