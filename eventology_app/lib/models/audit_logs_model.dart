import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

class AuditLogModel {
  final String logId;
  final String actorId;
  final String actorRole;
  final String action;
  final String resourceType;
  final String resourceId;
  final Map<String, dynamic>? metadata;
  final Timestamp timestamp;

  const AuditLogModel({
    required this.logId,
    required this.actorId,
    required this.actorRole,
    required this.action,
    required this.resourceType,
    required this.resourceId,
    this.metadata,
    required this.timestamp,
  });

  factory AuditLogModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    final rawDetails = data['metadata'] ?? data['details'];
    return AuditLogModel(
      logId: data['logId']?.toString() ?? doc.id,
      actorId: (data['actorId'] ?? data['adminId'])?.toString() ?? '',
      actorRole: data['actorRole']?.toString() ?? (data.containsKey('adminId') ? 'admin' : ''),
      action: data['action']?.toString() ?? '',
      resourceType: (data['resourceType'] ?? data['targetType'])?.toString() ?? '',
      resourceId: (data['resourceId'] ?? data['targetId'])?.toString() ?? '',
      metadata: FirestoreParsers.parseMap(rawDetails),
      timestamp: FirestoreParsers.parseTimestampOrNow(data['timestamp'] ?? data['createdAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'logId': logId,
      'actorId': actorId,
      'actorRole': actorRole,
      'action': action,
      'resourceType': resourceType,
      'resourceId': resourceId,
      if (metadata != null) 'metadata': metadata,
      'timestamp': timestamp,
    };
  }

  AuditLogModel copyWith({
    String? logId,
    String? actorId,
    String? actorRole,
    String? action,
    String? resourceType,
    String? resourceId,
    Map<String, dynamic>? metadata,
    Timestamp? timestamp,
  }) {
    return AuditLogModel(
      logId: logId ?? this.logId,
      actorId: actorId ?? this.actorId,
      actorRole: actorRole ?? this.actorRole,
      action: action ?? this.action,
      resourceType: resourceType ?? this.resourceType,
      resourceId: resourceId ?? this.resourceId,
      metadata: metadata ?? this.metadata,
      timestamp: timestamp ?? this.timestamp,
    );
  }
}
