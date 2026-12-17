import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

/// Firestore model for: eventTypes/{eventTypeId}
/// Database: user-data
///
/// Relationships:
/// - suggestedServiceIds -> services/{serviceId}
class EventTypeModel {
  final String eventTypeId;
  final String name;
  final String? description;
  final Map<String, dynamic>? defaultGuestRange;
  final List<String> suggestedServiceIds;
  final bool active;
  final Timestamp createdAt;

  const EventTypeModel({
    required this.eventTypeId,
    required this.name,
    this.description,
    this.defaultGuestRange,
    this.suggestedServiceIds = const [],
    required this.active,
    required this.createdAt,
  });

  factory EventTypeModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    return EventTypeModel(
      eventTypeId: doc.id,
      name: data['name']?.toString() ?? '',
      description: data['description']?.toString(),
      defaultGuestRange: FirestoreParsers.parseMap(data['defaultGuestRange']),
      suggestedServiceIds: FirestoreParsers.parseStringList(data['suggestedServiceIds']),
      active: data['active'] as bool? ?? true,
      createdAt: FirestoreParsers.parseTimestampOrNow(data['createdAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'name': name,
      if (description != null) 'description': description,
      if (defaultGuestRange != null) 'defaultGuestRange': defaultGuestRange,
      'suggestedServiceIds': suggestedServiceIds,
      'active': active,
      'createdAt': createdAt,
    };
  }
}
