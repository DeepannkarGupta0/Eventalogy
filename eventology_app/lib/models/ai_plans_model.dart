import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

class AiPlanModel {
  final String planId;
  final String eventId;
  final String userId;
  final Map<String, dynamic> eventRequirements;
  final List<dynamic> recommendations;
  final double estimatedBudget;
  final String status;
  final Timestamp createdAt;
  final Timestamp? updatedAt;

  const AiPlanModel({
    required this.planId,
    required this.eventId,
    required this.userId,
    required this.eventRequirements,
    required this.recommendations,
    required this.estimatedBudget,
    required this.status,
    required this.createdAt,
    this.updatedAt,
  });

  factory AiPlanModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    final rawRecs = data['recommendations'];
    return AiPlanModel(
      planId: data['planId']?.toString() ?? doc.id,
      eventId: data['eventId']?.toString() ?? '',
      userId: data['userId']?.toString() ?? '',
      eventRequirements: FirestoreParsers.parseMapOrEmpty(data['eventRequirements']),
      recommendations: rawRecs is List ? List.from(rawRecs) : <dynamic>[],
      estimatedBudget: FirestoreParsers.parseDouble(data['estimatedBudget']),
      status: data['status']?.toString() ?? '',
      createdAt: FirestoreParsers.parseTimestampOrNow(data['createdAt']),
      updatedAt: FirestoreParsers.parseTimestamp(data['updatedAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'planId': planId,
      'eventId': eventId,
      'userId': userId,
      'eventRequirements': eventRequirements,
      'recommendations': recommendations,
      'estimatedBudget': estimatedBudget,
      'status': status,
      'createdAt': createdAt,
      if (updatedAt != null) 'updatedAt': updatedAt,
    };
  }

  AiPlanModel copyWith({
    String? planId,
    String? eventId,
    String? userId,
    Map<String, dynamic>? eventRequirements,
    List<dynamic>? recommendations,
    double? estimatedBudget,
    String? status,
    Timestamp? createdAt,
    Timestamp? updatedAt,
  }) {
    return AiPlanModel(
      planId: planId ?? this.planId,
      eventId: eventId ?? this.eventId,
      userId: userId ?? this.userId,
      eventRequirements: eventRequirements ?? this.eventRequirements,
      recommendations: recommendations ?? this.recommendations,
      estimatedBudget: estimatedBudget ?? this.estimatedBudget,
      status: status ?? this.status,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}
