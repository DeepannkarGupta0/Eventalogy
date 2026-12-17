import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

class NotificationModel {
  final String notificationId;
  final String userId;
  final String type;
  final String title;
  final String message;
  final String? eventId;
  final bool read;
  final Timestamp createdAt;

  const NotificationModel({
    required this.notificationId,
    required this.userId,
    required this.type,
    required this.title,
    required this.message,
    this.eventId,
    required this.read,
    required this.createdAt,
  });

  factory NotificationModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    return NotificationModel(
      notificationId: data['notificationId']?.toString() ?? doc.id,
      userId: (data['userId'] ?? data['recipientId'])?.toString() ?? '',
      type: (data['type'] ?? data['eventType'])?.toString() ?? '',
      title: data['title']?.toString() ?? '',
      message: (data['message'] ?? data['body'])?.toString() ?? '',
      eventId: data['eventId']?.toString(),
      read: data['read'] as bool? ?? false,
      createdAt: FirestoreParsers.parseTimestampOrNow(data['createdAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'notificationId': notificationId,
      'userId': userId,
      'type': type,
      'title': title,
      'message': message,
      if (eventId != null) 'eventId': eventId,
      'read': read,
      'createdAt': createdAt,
    };
  }

  NotificationModel copyWith({
    String? notificationId,
    String? userId,
    String? type,
    String? title,
    String? message,
    String? eventId,
    bool? read,
    Timestamp? createdAt,
  }) {
    return NotificationModel(
      notificationId: notificationId ?? this.notificationId,
      userId: userId ?? this.userId,
      type: type ?? this.type,
      title: title ?? this.title,
      message: message ?? this.message,
      eventId: eventId ?? this.eventId,
      read: read ?? this.read,
      createdAt: createdAt ?? this.createdAt,
    );
  }
}
