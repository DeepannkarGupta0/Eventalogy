import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/database/firestore_parsers.dart';

class EventModel {
  final String eventId;
  final String customerId;
  final String eventTypeId;
  final String title;
  final Timestamp eventDate;
  final int? guestCount;
  final double? budget;
  final String? locationId;
  final String? venueId;
  final Map<String, dynamic>? requirements;
  final String status;
  final String? paymentStatus;
  final String? conversationId;
  final String? workflowId;
  final Timestamp createdAt;
  final Timestamp? updatedAt;

  const EventModel({
    required this.eventId,
    required this.customerId,
    required this.eventTypeId,
    required this.title,
    required this.eventDate,
    this.guestCount,
    this.budget,
    this.locationId,
    this.venueId,
    this.requirements,
    required this.status,
    this.paymentStatus,
    this.conversationId,
    this.workflowId,
    required this.createdAt,
    this.updatedAt,
  });

  factory EventModel.fromFirestore(DocumentSnapshot doc) {
    final data = FirestoreParsers.parseMapOrEmpty(doc.data());
    final reqs = FirestoreParsers.parseMap(data['requirements']);
    return EventModel(
      eventId: data['eventId']?.toString() ?? doc.id,
      customerId: data['customerId']?.toString() ?? data['userId']?.toString() ?? '',
      eventTypeId: data['eventTypeId']?.toString() ?? '',
      title: data['title']?.toString() ?? '',
      eventDate: FirestoreParsers.parseTimestampOrNow(data['eventDate']),
      guestCount: (data['guestCount'] as num?)?.toInt(),
      budget: (data['budget'] as num?)?.toDouble(),
      locationId: data['locationId']?.toString(),
      venueId: data['venueId']?.toString(),
      requirements: reqs,
      status: data['status']?.toString() ?? '',
      paymentStatus: data['paymentStatus']?.toString(),
      conversationId: data['conversationId']?.toString() ?? reqs?['conversationId']?.toString(),
      workflowId: data['workflowId']?.toString() ?? reqs?['workflowId']?.toString(),
      createdAt: FirestoreParsers.parseTimestampOrNow(data['createdAt']),
      updatedAt: FirestoreParsers.parseTimestamp(data['updatedAt']),
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'eventId': eventId,
      'customerId': customerId,
      'userId': customerId, // maintain dual query compatibility for security & repository filters
      'eventTypeId': eventTypeId,
      'title': title,
      'eventDate': eventDate,
      if (guestCount != null) 'guestCount': guestCount,
      if (budget != null) 'budget': budget,
      if (locationId != null) 'locationId': locationId,
      if (venueId != null) 'venueId': venueId,
      if (requirements != null) 'requirements': requirements,
      'status': status,
      if (paymentStatus != null) 'paymentStatus': paymentStatus,
      if (conversationId != null) 'conversationId': conversationId,
      if (workflowId != null) 'workflowId': workflowId,
      'createdAt': createdAt,
      if (updatedAt != null) 'updatedAt': updatedAt,
    };
  }

  EventModel copyWith({
    String? eventId,
    String? customerId,
    String? eventTypeId,
    String? title,
    Timestamp? eventDate,
    int? guestCount,
    double? budget,
    String? locationId,
    String? venueId,
    Map<String, dynamic>? requirements,
    String? status,
    String? paymentStatus,
    String? conversationId,
    String? workflowId,
    Timestamp? createdAt,
    Timestamp? updatedAt,
  }) {
    return EventModel(
      eventId: eventId ?? this.eventId,
      customerId: customerId ?? this.customerId,
      eventTypeId: eventTypeId ?? this.eventTypeId,
      title: title ?? this.title,
      eventDate: eventDate ?? this.eventDate,
      guestCount: guestCount ?? this.guestCount,
      budget: budget ?? this.budget,
      locationId: locationId ?? this.locationId,
      venueId: venueId ?? this.venueId,
      requirements: requirements ?? this.requirements,
      status: status ?? this.status,
      paymentStatus: paymentStatus ?? this.paymentStatus,
      conversationId: conversationId ?? this.conversationId,
      workflowId: workflowId ?? this.workflowId,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}
